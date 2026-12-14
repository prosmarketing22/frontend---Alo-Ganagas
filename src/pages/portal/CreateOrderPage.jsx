import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { useCustomerService } from '../../hooks/useCustomerService';
import { portalService } from '../../services/portalService';
import { appPaymentService } from '../../services/appPaymentService';
import { buildPayPayload, emptyPayProof, validatePayProof } from '../../components/portal/payment/AppPayParts';
import { AttentionStatus } from '../../components/portal/AttentionStatus';
import { BottomSheet } from '../../components/portal/BottomSheet';
import { OrderIcon } from '../../components/portal/order/OrderIcons';
import { CatalogHome } from '../../components/portal/order/CatalogHome';
import { CategoryProducts } from '../../components/portal/order/CategoryProducts';
import { ProductDetailSheet } from '../../components/portal/order/ProductDetailSheet';
import { CartView } from '../../components/portal/order/CartView';
import { DeliveryStep } from '../../components/portal/order/DeliveryStep';
import { ConfirmStep } from '../../components/portal/order/ConfirmStep';
import { OrderSuccess } from '../../components/portal/order/OrderSuccess';
import {
  OrderTopBar,
  OrderBottomNav,
  MobileCartBar,
  OrderFooter,
  OrderAside
} from '../../components/portal/order/OrderChrome';
import { isScheduleStillValid } from '../../utils/businessHours';
import {
  buildCategories,
  computeTotals,
  cartCount,
  loadStoredCart,
  saveStoredCart,
  minQuantity,
  quantityStep,
  round2
} from '../../utils/orderFlow';
import './CreateOrderPage.css';

const STEPS = ['catalogo', 'categoria', 'carrito', 'entrega', 'confirmar', 'listo'];
const CART_STEPS = ['carrito', 'entrega', 'confirmar'];
const PARENT_STEP = { categoria: 'catalogo', carrito: 'catalogo', entrega: 'carrito', confirmar: 'entrega' };
const STEP_KEY = { catalogo: 'productos', categoria: 'productos', carrito: 'carrito', entrega: 'entrega', confirmar: 'confirmar' };

// El portal se desplaza con la ventana (y en algunos tamaños con su contenedor principal)
const scrollPageTop = () => {
  window.scrollTo({ top: 0, behavior: 'auto' });
  document.querySelector('.portal-layout__main')?.scrollTo({ top: 0, behavior: 'auto' });
};

/**
 * HACER PEDIDO (portal cliente): catálogo por categorías → detalle → carrito →
 * datos de entrega y pago (saldo GANAGAS) → confirmación → pedido realizado.
 * Cada paso vive en la URL (?paso=...) para que "atrás" del celular funcione.
 */
export const CreateOrderPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const customerService = useCustomerService();
  const settings = customerService.settings;
  const attention = customerService.status;

  const rawStep = searchParams.get('paso');
  const step = STEPS.includes(rawStep) ? rawStep : 'catalogo';
  const categoryType = searchParams.get('tipo');
  const createdOrderId = searchParams.get('pedido');

  // Viene de "Programar pedido" del inicio
  const [initialMode] = useState(location.state?.schedule ? 'scheduled' : 'asap');

  const [data, setData] = useState({ loading: true, error: null, summary: null, products: [], methods: [], appPayMethods: [] });
  const [cart, setCart] = useState([]);
  const [cartReady, setCartReady] = useState(false);
  const [search, setSearch] = useState('');
  const [detailProduct, setDetailProduct] = useState(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [toast, setToast] = useState(null);
  const [notice, setNotice] = useState(null);
  const [form, setForm] = useState({
    address: '',
    district: '',
    reference: '',
    mode: initialMode,
    schedule: null,
    paymentMethod: '',
    // Pago desde la App al hacer el pedido: 'now' (envía comprobante) o 'later' (al recibir)
    payTiming: 'now',
    payProof: emptyPayProof(),
    useGanagas: false,
    notes: ''
  });
  const [errors, setErrors] = useState({});
  const [scheduleError, setScheduleError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitPhase, setSubmitPhase] = useState('order');
  const [paymentError, setPaymentError] = useState(null);
  const toastTimer = useRef(null);

  // ---------- Carga de datos reales ----------
  const load = useCallback(async () => {
    setData(prev => ({ ...prev, loading: true, error: null }));
    try {
      const [summaryRes, productsRes, methodsRes, appPayRes] = await Promise.all([
        portalService.getSummary(),
        portalService.getAvailableProducts(),
        portalService.getPaymentMethods(),
        // Si falla, el pedido sigue: solo no se ofrece pagar desde la App
        appPaymentService.getClientOptions().catch(() => null)
      ]);
      const summary = summaryRes.data || {};
      const products = productsRes.data || [];
      const methods = methodsRes.data || [];
      const appPayMethods = appPayRes?.data?.methods || [];
      setData({ loading: false, error: null, summary, products, methods, appPayMethods });
      setForm(prev => ({
        ...prev,
        address: prev.address || summary.address || '',
        district: prev.district || summary.district || '',
        reference: prev.reference || summary.reference || '',
        paymentMethod: prev.paymentMethod || methods[0]?.method_type || ''
      }));
    } catch (err) {
      setData(prev => ({ ...prev, loading: false, error: err.message || 'No se pudieron cargar los productos' }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Solo en esta página: el contenido del portal deja de ser contenedor de scroll para
  // que la barra superior y los botones queden fijos mientras se desplaza la pantalla
  useEffect(() => {
    document.body.classList.add('of-flow-active');
    return () => document.body.classList.remove('of-flow-active');
  }, []);

  // Carrito guardado: se rearma con los precios actuales; lo que ya no existe se quita
  useEffect(() => {
    if (data.loading || data.error || cartReady) return;
    const stored = loadStoredCart(user?.id);
    const byId = new Map(data.products.map(p => [p.id, p]));
    const restored = stored
      .filter(entry => byId.has(entry.id))
      .map(entry => {
        const product = byId.get(entry.id);
        return {
          ...product,
          quantity: Math.max(Number(entry.quantity) || minQuantity(product), minQuantity(product)),
          includes_container: Boolean(entry.includes_container) && Number(product.container_price) > 0
        };
      });
    if (restored.length < stored.length) {
      setNotice(`${stored.length - restored.length} producto(s) de tu carrito ya no están disponibles y se quitaron.`);
    }
    setCart(restored);
    setCartReady(true);
  }, [data, cartReady, user?.id]);

  useEffect(() => {
    if (cartReady) saveStoredCart(user?.id, cart);
  }, [cart, cartReady, user?.id]);

  // Fuera de horario solo se puede programar
  const isClosed = Boolean(attention && !attention.isOpen);
  useEffect(() => {
    if (isClosed && form.mode !== 'scheduled') setForm(prev => ({ ...prev, mode: 'scheduled' }));
  }, [isClosed, form.mode]);

  useEffect(() => {
    scrollPageTop();
    setToast(null);
  }, [step, categoryType]);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // ---------- Derivados ----------
  const categories = useMemo(() => buildCategories(data.products, settings?.catalog), [data.products, settings?.catalog]);
  const currentCategory = categories.find(c => c.type === categoryType) || null;
  const nextCategory = currentCategory
    ? categories[(categories.findIndex(c => c.type === currentCategory.type) + 1) % categories.length]
    : null;
  const cartById = useMemo(() => new Map(cart.map(item => [item.id, item])), [cart]);
  const count = cartCount(cart);

  const ganagas = {
    balance: Number(data.summary?.ganagas_balance) || 0,
    minimum: Number(data.summary?.min_balance_to_use) || 0,
    pendingDebt: Number(data.summary?.pending_debt) || 0
  };
  const ganagasEnabled = ganagas.balance > 0 && ganagas.balance >= ganagas.minimum && ganagas.pendingDebt <= 0;
  const totals = computeTotals(cart, { useGanagas: form.useGanagas && ganagasEnabled, ganagasBalance: ganagas.balance });
  const isScheduled = form.mode === 'scheduled';
  // ¿Paga desde la App al confirmar? Solo con un método habilitado por Gerencia y saldo por pagar
  const appPayOption = data.appPayMethods.find(m => m.method_type === form.paymentMethod) || null;
  const payingNow = Boolean(appPayOption) && form.payTiming === 'now' && totals.total > 0;

  // ---------- Navegación entre pasos ----------
  const go = useCallback((paso, extra = {}, { replace = false } = {}) => {
    const params = {};
    if (paso && paso !== 'catalogo') params.paso = paso;
    Object.entries(extra).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params[key] = String(value);
    });
    setSearchParams(params, { replace, state: { orderFlow: true } });
  }, [setSearchParams]);

  const goBack = () => {
    if (step === 'catalogo' && search) {
      setSearch('');
      return;
    }
    if (step === 'listo' || step === 'catalogo') {
      navigate('/portal');
      return;
    }
    if (location.state?.orderFlow) navigate(-1);
    else go(PARENT_STEP[step] || 'catalogo', {}, { replace: true });
  };

  const openCategory = (type, opts = {}) => {
    setSearch('');
    go('categoria', { tipo: type }, opts);
  };
  const openCart = () => go('carrito');
  const goStepKey = (key) => {
    if (key === 'productos') go('catalogo');
    else go(key);
  };

  // ---------- Carrito ----------
  const showToast = (message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  };

  const addToCart = (product, opts = {}) => {
    const exists = cartById.get(product.id);
    setCart(prev => {
      const current = prev.find(item => item.id === product.id);
      if (current) {
        return prev.map(item => (item.id === product.id
          ? {
            ...item,
            quantity: opts.quantity ?? round2(item.quantity + quantityStep(product)),
            includes_container: opts.includes_container ?? item.includes_container
          }
          : item));
      }
      return [...prev, {
        ...product,
        quantity: opts.quantity ?? minQuantity(product),
        includes_container: Boolean(opts.includes_container)
      }];
    });
    showToast(exists ? `Actualizaste ${product.name}` : `Agregaste ${product.name} al carrito`);
  };

  const cartHandlers = {
    onChangeQty: (id, quantity) => setCart(prev => prev.map(item => (item.id === id ? { ...item, quantity } : item))),
    onRemove: (id) => setCart(prev => prev.filter(item => item.id !== id)),
    onToggleContainer: (id, value) => setCart(prev => prev.map(item => (item.id === id ? { ...item, includes_container: value } : item))),
    onDetails: (item) => setDetailProduct(data.products.find(p => p.id === item.id) || item)
  };

  const cardHandlers = {
    onAdd: (product) => addToCart(product),
    onChangeQty: cartHandlers.onChangeQty,
    onRemove: cartHandlers.onRemove,
    onDetails: (product) => setDetailProduct(product)
  };

  // ---------- Entrega ----------
  const updateForm = (patch) => {
    setForm(prev => ({ ...prev, ...patch }));
    if ('address' in patch || 'paymentMethod' in patch) setErrors(prev => ({ ...prev, address: undefined, paymentMethod: undefined }));
    if ('paymentMethod' in patch || 'payTiming' in patch) setErrors(prev => ({ ...prev, payProof: undefined }));
    if (patch.schedule?.time || patch.mode === 'asap') setScheduleError(null);
    setSubmitError(null);
  };

  const updatePayProof = (patch) => {
    setForm(prev => ({ ...prev, payProof: { ...prev.payProof, ...patch } }));
    setErrors(prev => ({ ...prev, payProof: undefined }));
    setSubmitError(null);
  };

  const scheduleIsValid = () => {
    if (!isScheduled) return true;
    if (!form.schedule?.time) {
      setScheduleError('Elige la fecha y la hora de entrega para programar tu pedido.');
      return false;
    }
    if (settings && !isScheduleStillValid(settings.schedule, form.schedule, customerService.getNow(), {
      slotMinutes: settings.scheduling?.slot_minutes ?? 30
    })) {
      setForm(prev => ({ ...prev, schedule: { dateStr: prev.schedule.dateStr, time: null } }));
      setScheduleError('La hora elegida ya no está disponible. Elige otra fecha u hora.');
      return false;
    }
    return true;
  };

  const validateDelivery = () => {
    const nextErrors = {};
    if (!form.address.trim()) nextErrors.address = 'Ingresa la dirección de entrega';
    if (!data.methods.some(m => m.method_type === form.paymentMethod)) nextErrors.paymentMethod = 'Elige cómo pagarás tu pedido';
    if (payingNow) {
      const problem = validatePayProof(form.payProof, form.paymentMethod, appPayOption);
      if (problem) nextErrors.payProof = `${problem} Si aún no pagas, elige «Al recibir».`;
    }
    setErrors(nextErrors);
    const scheduleOk = scheduleIsValid();
    const ok = Object.keys(nextErrors).length === 0 && scheduleOk;
    if (!ok) {
      requestAnimationFrame(() => {
        document.querySelector('.of-input.is-error, .schedule-picker__error, .schedule-picker__times--error, .pyo-paynow.is-error')
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    return ok;
  };

  // ---------- Confirmar ----------
  const submitOrder = async () => {
    if (!cart.length || submitting) return;
    if (!validateDelivery()) {
      go('entrega', {}, { replace: true });
      return;
    }
    setSubmitting(true);
    setSubmitPhase('order');
    setSubmitError(null);
    setPaymentError(null);
    try {
      const address = form.address.trim();
      const district = form.district.trim();
      const payload = {
        products: cart.map(item => ({
          product_id: item.id,
          quantity: item.quantity,
          is_exchange: item.includes_container ? false : Boolean(item.is_exchangeable),
          includes_container: Boolean(item.includes_container),
          notes: null
        })),
        delivery_address: district ? `${address}, ${district}` : address,
        delivery_reference: form.reference.trim() || null,
        payment_method: form.paymentMethod,
        use_ganagas: totals.ganagas > 0,
        ganagas_amount: totals.ganagas,
        notes: form.notes.trim() || null,
        ...(isScheduled ? { scheduled_at: `${form.schedule.dateStr}T${form.schedule.time}` } : {})
      };
      const response = await portalService.createOrder(payload);
      const order = response.data;

      // Pago desde la App junto con el pedido: queda "En verificación" hasta que Gerencia
      // confirme el ingreso. Si falla, el pedido igual queda registrado y puede reintentarlo.
      if (payingNow) {
        setSubmitPhase('payment');
        try {
          await appPaymentService.payOrder(order.id, buildPayPayload(form.paymentMethod, form.payProof, appPayOption));
        } catch (payErr) {
          setPaymentError(payErr.message || 'Intenta nuevamente.');
        }
      }

      setCart([]);
      setForm(prev => ({ ...prev, useGanagas: false, notes: '', schedule: null, payTiming: 'now', payProof: emptyPayProof() }));
      // El saldo GANAGAS cambió: se recarga el resumen para un próximo pedido
      portalService.getSummary().then(res => setData(prev => ({ ...prev, summary: res.data || prev.summary }))).catch(() => {});
      go('listo', { pedido: order.id }, { replace: true });
    } catch (err) {
      setSubmitError(err.message || 'No se pudo registrar tu pedido. Intenta nuevamente.');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------- Render ----------
  const emptyCart = cartReady && cart.length === 0 && CART_STEPS.includes(step);

  const topBarProps = (() => {
    switch (step) {
      case 'categoria':
        return { title: currentCategory?.title || 'Productos', variant: 'light', onCart: openCart };
      case 'carrito':
        return {
          title: `Carrito (${cart.length})`,
          variant: 'light',
          action: cart.length > 0 ? (
            <button type="button" className="of-topbar__icon of-topbar__icon--danger" onClick={() => setConfirmClear(true)} aria-label="Vaciar carrito">
              <OrderIcon name="trash" size={25} />
            </button>
          ) : null
        };
      case 'entrega':
        return { title: 'Datos de Entrega', variant: 'light', onCart: openCart };
      case 'confirmar':
        return { title: 'Confirmar Pedido', variant: 'light' };
      case 'listo':
        return { title: 'Pedido realizado', variant: 'brand', showLogo: true };
      default:
        return { title: 'Hacer Pedido', variant: 'brand', onCart: openCart };
    }
  })();

  const primaryCta = (() => {
    if (emptyCart || data.loading || data.error) return null;
    switch (step) {
      case 'catalogo':
      case 'categoria':
        return { label: 'Continuar con el pedido', onClick: openCart, disabled: cart.length === 0 };
      case 'carrito':
        return { label: 'Continuar con el pedido', onClick: () => go('entrega') };
      case 'entrega':
        return { label: 'Continuar', onClick: () => { if (validateDelivery()) go('confirmar'); } };
      case 'confirmar':
        return {
          label: submitting ? (submitPhase === 'payment' ? 'Enviando tu pago…' : 'Registrando pedido…') : 'Confirmar Pedido',
          icon: 'check',
          onClick: submitOrder,
          loading: submitting
        };
      default:
        return null;
    }
  })();

  const showAside = !['listo'].includes(step) && !data.loading && !data.error;
  const browsing = step === 'catalogo' || step === 'categoria';

  let content;
  if (data.loading) {
    content = (
      <div className="of-skeleton" aria-busy="true" aria-label="Cargando productos">
        <span className="of-skeleton__bar" />
        <span className="of-skeleton__card" />
        <span className="of-skeleton__card" />
        <span className="of-skeleton__card" />
      </div>
    );
  } else if (data.error) {
    content = (
      <div className="of-empty">
        <OrderIcon name="alert" size={40} strokeWidth={1.8} />
        <p>{data.error}</p>
        <button type="button" className="of-btn of-btn--grad" onClick={load}>Reintentar</button>
      </div>
    );
  } else if (step === 'listo' && createdOrderId) {
    content = (
      <OrderSuccess
        orderId={createdOrderId}
        onViewDetail={(id) => navigate(`/portal/orders/${id}`)}
        onHome={() => navigate('/portal')}
        paymentError={paymentError}
      />
    );
  } else if (emptyCart) {
    content = (
      <div className="of-empty of-empty--cart">
        <span className="of-empty__art"><OrderIcon name="cart" size={46} strokeWidth={1.6} /></span>
        <h2>Tu carrito está vacío</h2>
        <p>Agrega gas, agua, accesorios o productos de limpieza para hacer tu pedido.</p>
        <button type="button" className="of-btn of-btn--grad of-btn--lg" onClick={() => go('catalogo', {}, { replace: true })}>Ver productos</button>
      </div>
    );
  } else if (step === 'categoria' && currentCategory) {
    content = (
      <CategoryProducts
        category={currentCategory}
        categories={categories}
        nextCategory={categories.length > 1 ? nextCategory : null}
        onOpenCategory={openCategory}
        cartById={cartById}
        cardHandlers={cardHandlers}
      />
    );
  } else if (step === 'carrito') {
    content = (
      <CartView items={cart} totals={totals} handlers={cartHandlers} onContinueShopping={() => go('catalogo')} />
    );
  } else if (step === 'entrega') {
    content = (
      <DeliveryStep
        form={form}
        onChange={updateForm}
        registered={{ address: data.summary?.address, district: data.summary?.district, reference: data.summary?.reference }}
        attention={attention}
        settings={settings}
        nowMs={customerService.nowMs}
        scheduleError={scheduleError}
        paymentMethods={data.methods}
        appPayMethods={data.appPayMethods}
        onPayProof={updatePayProof}
        ganagas={ganagas}
        totals={totals}
        errors={errors}
      />
    );
  } else if (step === 'confirmar') {
    content = (
      <ConfirmStep
        items={cart}
        totals={totals}
        form={form}
        settings={settings}
        onEditCart={() => go('carrito')}
        onEditDelivery={() => go('entrega')}
        error={submitError}
        payNow={payingNow ? { amount: totals.total, proof: form.payProof } : null}
        payLater={Boolean(appPayOption) && !payingNow && totals.total > 0}
      />
    );
  } else {
    content = (
      <CatalogHome
        categories={categories}
        products={data.products}
        search={search}
        onSearch={setSearch}
        onOpenCategory={openCategory}
        cartById={cartById}
        cardHandlers={cardHandlers}
        notice={(
          <>
            {notice && (
              <div className="of-notice" role="status">
                <OrderIcon name="info" size={18} />
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso"><OrderIcon name="close" size={15} /></button>
              </div>
            )}
            {isClosed && <AttentionStatus status={attention} compact />}
          </>
        )}
      />
    );
  }

  return (
    <div className={`of-page of-page--${step} ${browsing ? 'of-page--browsing' : ''}`}>
      <OrderTopBar
        {...topBarProps}
        onBack={goBack}
        cartCount={count}
        stepKey={STEP_KEY[step] || null}
        onStep={goStepKey}
      />

      <div className={`of-layout ${showAside ? 'of-layout--aside' : ''}`}>
        <main className="of-main" key={`${step}-${categoryType || ''}`}>
          {content}
        </main>

        {showAside && (
          <OrderAside
            items={cart}
            totals={totals}
            editable={browsing}
            showLines={step !== 'carrito'}
            handlers={cartHandlers}
            showGanagas={step === 'entrega' || step === 'confirmar'}
            emptyAction={browsing ? null : (
              <button type="button" className="of-btn of-btn--outline" onClick={() => go('catalogo')}>Ver productos</button>
            )}
            cta={primaryCta && (
              <button
                type="button"
                className="of-btn of-btn--grad of-btn--block of-btn--lg"
                onClick={primaryCta.onClick}
                disabled={primaryCta.disabled || primaryCta.loading}
              >
                {primaryCta.loading && <span className="of-spinner" aria-hidden="true" />}
                {primaryCta.label}
                {!primaryCta.loading && <OrderIcon name={primaryCta.icon || 'forward'} size={20} strokeWidth={2.4} />}
              </button>
            )}
          />
        )}
      </div>

      {/* Celular: barra inferior según el paso */}
      {browsing && !data.loading && (
        <div className="of-mobile-dock">
          <MobileCartBar count={count} total={totals.subtotal} onOpen={openCart} />
          <OrderBottomNav onNavigate={(path) => navigate(path)} />
        </div>
      )}
      {!browsing && primaryCta && (
        <OrderFooter
          label={primaryCta.label}
          icon={primaryCta.icon || 'forward'}
          onClick={primaryCta.onClick}
          disabled={primaryCta.disabled}
          loading={primaryCta.loading}
        />
      )}

      {toast && (
        <div className="of-toast" role="status">
          <OrderIcon name="check" size={18} strokeWidth={2.8} />
          <span>{toast}</span>
          {step !== 'carrito' && (
            <button type="button" onClick={() => { setToast(null); openCart(); }}>Ver carrito</button>
          )}
        </div>
      )}

      <ProductDetailSheet
        product={detailProduct}
        cartItem={detailProduct ? cartById.get(detailProduct.id) : null}
        onClose={() => setDetailProduct(null)}
        onConfirm={(product, opts) => {
          addToCart(product, opts);
          setDetailProduct(null);
        }}
      />

      <BottomSheet
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="¿Vaciar el carrito?"
        subtitle={`Se quitarán los ${cart.length} productos de tu carrito.`}
        labelledBy="of-clear-title"
        footer={(
          <div className="of-sheet-actions">
            <button type="button" className="of-btn of-btn--outline of-btn--lg" onClick={() => setConfirmClear(false)}>Cancelar</button>
            <button
              type="button"
              className="of-btn of-btn--danger of-btn--lg"
              onClick={() => { setCart([]); setConfirmClear(false); }}
            >
              Vaciar carrito
            </button>
          </div>
        )}
      >
        <p className="of-sheet-text">Podrás volver a agregarlos desde el catálogo.</p>
      </BottomSheet>
    </div>
  );
};

export default CreateOrderPage;
