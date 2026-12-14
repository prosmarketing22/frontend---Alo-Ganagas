import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { appPaymentService } from '../../services/appPaymentService';
import { SocketContext } from '../../features/socket';
import { OrderTopBar } from '../../components/portal/order/OrderChrome';
import { OrderIcon } from '../../components/portal/order/OrderIcons';
import { PaymentBrandIcon } from '../../components/common/PaymentBrandIcon';
import {
  APP_PAY_METHOD_TITLES,
  PaymentDestination,
  PaymentProofFields,
  buildPayPayload,
  emptyPayProof,
  validatePayProof
} from '../../components/portal/payment/AppPayParts';
import { formatMoney } from '../../utils/orderFlow';
import { formatDate, formatTime12 } from '../../utils/formatters';
import './CreateOrderPage.css';
import './PayOrderPage.css';

const dateTime = (value) => (value ? `${formatDate(value)} · ${formatTime12(value)}` : '');

/** Pantalla de estado (enviado / pagado) */
const StatusView = ({ payment, order, onDetail, onHome }) => {
  const paid = payment.status === 'PAGADO';
  return (
    <div className={`pyo-status ${paid ? 'pyo-status--paid' : 'pyo-status--review'}`}>
      <div className="pyo-status__icon" aria-hidden="true">
        <OrderIcon name={paid ? 'check' : 'clock'} size={44} strokeWidth={paid ? 3.2 : 2.4} />
      </div>
      <h2>{paid ? '¡Pago confirmado!' : 'Recibimos tu pago'}</h2>
      <p>
        {paid
          ? 'Verificamos tu pago. Tu pedido ya está pagado: no tienes que pagarle al repartidor.'
          : 'Estamos verificando que el dinero haya ingresado a nuestra cuenta. Te avisaremos apenas lo confirmemos.'}
      </p>
      <div className="pyo-status__card">
        <div><span>Pedido</span><strong>{order.order_number}</strong></div>
        <div><span>Monto</span><strong>{formatMoney(payment.amount)}</strong></div>
        <div><span>Método</span><strong>{payment.method_label}</strong></div>
        {payment.operation_number && <div><span>N° de operación</span><strong>{payment.operation_number}</strong></div>}
        <div><span>Enviado</span><strong>{dateTime(payment.submitted_at)}</strong></div>
        {paid && payment.verified_at && <div><span>Confirmado</span><strong>{dateTime(payment.verified_at)}</strong></div>}
        <div><span>Código</span><strong>{payment.code}</strong></div>
      </div>
      {!paid && (
        <p className="pyo-note">
          <OrderIcon name="info" size={16} /> Si el repartidor llega antes de la confirmación, muéstrale esta pantalla y no vuelvas a pagar.
        </p>
      )}
      <div className="pyo-actions">
        <button type="button" className="of-btn of-btn--grad of-btn--block of-btn--lg" onClick={onDetail}>Ver mi pedido</button>
        <button type="button" className="of-btn of-btn--outline of-btn--block of-btn--lg" onClick={onHome}>Volver al inicio</button>
      </div>
    </div>
  );
};

/** Métodos a mostrar: los habilitados y, si hay un pago observado, también el suyo */
const buildViewMethods = (data) => {
  const list = [...(data?.options?.methods || [])];
  const payment = data?.payment;
  if (payment?.status === 'OBSERVADO' && !list.some(m => m.method_type === payment.payment_method)) {
    const destination = payment.destination || {};
    list.push({
      id: `pago-${payment.id}`,
      method_type: payment.payment_method,
      label: payment.method_label,
      wallet: payment.payment_method === 'TRANSFERENCIA' ? null : destination,
      bank_accounts: destination.bank_accounts || (destination.bank_account ? [destination.bank_account] : [])
    });
  }
  return list;
};

/**
 * "Pagar mi pedido" (App del cliente), por si no pagó al hacer el pedido:
 * al elegir Yape, Plin o transferencia ve en el acto los datos de Aló Ganagas,
 * paga desde su celular y envía el comprobante para verificación.
 * Gerencia confirma el pago solo cuando verifica el ingreso real del dinero.
 */
export const PayOrderPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const socket = useContext(SocketContext)?.socket;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [method, setMethod] = useState(null);
  const [proof, setProof] = useState(emptyPayProof);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const statusRef = useRef(null);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await appPaymentService.getOrderPayment(orderId);
      const next = response.data;
      const previousStatus = statusRef.current;
      statusRef.current = next.payment?.status || null;
      setData(next);
      setLoadError(null);

      const payment = next.payment;
      const open = payment && ['PENDIENTE', 'OBSERVADO'].includes(payment.status);
      const justObserved = payment?.status === 'OBSERVADO' && previousStatus !== 'OBSERVADO';
      // Método inicial: el del pago en curso o el que eligió al hacer el pedido
      setMethod(prev => {
        if (open) return prev && !justObserved ? prev : payment.payment_method;
        if (prev) return prev;
        const fromOrder = next.order?.payment_method;
        return (next.options?.methods || []).some(m => m.method_type === fromOrder) ? fromOrder : null;
      });
      // Al abrir, o cuando Gerencia observa un pago que estaba en verificación
      if (open && (!silent || previousStatus !== payment.status)) {
        setProof(p => ({
          ...p,
          voucher: null,
          operation: payment.status === 'OBSERVADO' ? '' : (payment.operation_number || ''),
          payer: payment.payer_name || '',
          account: payment.bank_account_id || null
        }));
      }
    } catch (err) {
      setLoadError(err.message || 'No se pudo cargar el pago');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  // Gerencia confirma u observa el pago → se actualiza sin recargar
  useEffect(() => {
    if (!socket) return undefined;
    const refresh = (payload) => {
      if (payload?.order_id && Number(payload.order_id) !== Number(orderId)) return;
      load({ silent: true });
    };
    const onNotification = () => load({ silent: true });
    socket.on('app_payment_update', refresh);
    socket.on('new_notification', onNotification);
    return () => {
      socket.off('app_payment_update', refresh);
      socket.off('new_notification', onNotification);
    };
  }, [socket, load, orderId]);

  const order = data?.order;
  const payment = data?.payment;
  const methods = useMemo(() => buildViewMethods(data), [data]);
  const option = methods.find(m => m.method_type === method) || null;
  const showStatus = payment && ['EN_VERIFICACION', 'PAGADO'].includes(payment.status);
  const amount = order?.total ?? 0;
  const observed = payment?.status === 'OBSERVADO';
  // La captura que envió antes sigue valiendo si corrige con el mismo método
  const previousVoucher = Boolean(observed && payment.voucher_path && payment.payment_method === method);

  const goDetail = () => navigate(`/portal/orders/${orderId}`);

  const updateProof = (patch) => {
    setProof(p => ({ ...p, ...patch }));
    setError(null);
  };

  const selectMethod = (type) => {
    if (type !== method) setProof(p => ({ ...p, account: null }));
    setMethod(type);
    setError(null);
  };

  const submit = async () => {
    const problem = !method
      ? 'Elige cómo quieres pagar.'
      : validatePayProof(proof, method, option, { hasPreviousVoucher: previousVoucher });
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await appPaymentService.payOrder(orderId, buildPayPayload(method, proof, option));
      statusRef.current = response.data.status;
      setData(prev => ({ ...prev, payment: response.data }));
      setProof(emptyPayProof());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  // Un pago iniciado con la versión anterior de la App y sin enviar se anula
  const payLater = async () => {
    if (payment?.status !== 'PENDIENTE') {
      goDetail();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await appPaymentService.cancelPayment(payment.id);
      goDetail();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  let content;
  if (loading) {
    content = (
      <div className="of-skeleton" aria-busy="true" aria-label="Cargando pago">
        <span className="of-skeleton__card" />
        <span className="of-skeleton__card" />
      </div>
    );
  } else if (loadError || !order) {
    content = (
      <div className="of-empty">
        <OrderIcon name="alert" size={40} strokeWidth={1.8} />
        <p>{loadError || 'Pedido no encontrado'}</p>
        <button type="button" className="of-btn of-btn--grad" onClick={() => load()}>Reintentar</button>
      </div>
    );
  } else if (showStatus) {
    content = <StatusView payment={payment} order={order} onDetail={goDetail} onHome={() => navigate('/portal')} />;
  } else if (!data.can_pay || methods.length === 0) {
    content = (
      <div className="of-empty">
        <OrderIcon name="info" size={40} strokeWidth={1.8} />
        <p>{data.block_reason || 'Este pedido no se puede pagar desde la App.'}</p>
        <button type="button" className="of-btn of-btn--grad" onClick={goDetail}>Ver mi pedido</button>
      </div>
    );
  } else {
    content = (
      <div className="pyo-flow">
        {observed && (
          <div className="pyo-observed" role="alert">
            <OrderIcon name="alert" size={20} />
            <div>
              <strong>Revisamos tu pago y necesitamos que lo corrijas</strong>
              {payment.review_note && <p>{payment.review_note}</p>}
              <small>Adjunta la captura correcta o el N° de operación y vuelve a enviarlo.</small>
            </div>
          </div>
        )}

        <section className="pyo-summary">
          <span className="pyo-summary__title">Pago del Pedido {order.order_number}</span>
          <div className="pyo-summary__total">
            <span>Total a pagar:</span>
            <strong>{formatMoney(amount)}</strong>
          </div>
        </section>

        <h2 className="pyo-heading">Elige tu método de pago:</h2>
        <div className="pyo-methods" role="radiogroup" aria-label="Método de pago">
          {methods.map(m => {
            const selected = method === m.method_type;
            return (
              <div key={m.id} className={`pyo-method-item ${selected ? 'is-open' : ''}`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-expanded={selected}
                  className={`pyo-method pyo-method--${m.method_type.toLowerCase()} ${selected ? 'is-selected' : ''}`}
                  onClick={() => selectMethod(m.method_type)}
                  disabled={busy}
                >
                  <PaymentBrandIcon method={m.method_type} size="md" />
                  <span className="pyo-method__label">{APP_PAY_METHOD_TITLES[m.method_type] || m.label}</span>
                  <span className="pyo-method__radio" aria-hidden="true">
                    {selected && <OrderIcon name="check" size={16} strokeWidth={3} />}
                  </span>
                </button>
                {/* El detalle del método elegido se ve en el acto */}
                {selected && (
                  <div className="pyo-method-detail">
                    <PaymentDestination
                      method={m.method_type}
                      option={m}
                      amount={amount}
                      proof={proof}
                      onProofChange={updateProof}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {option ? (
          <section className="pyo-card">
            <header className="pyo-card__head">
              <span className="pyo-card__num"><OrderIcon name="clipboard" size={22} /></span>
              <div>
                <span className="pyo-card__step">Después de pagar</span>
                <h2>Envíanos tu comprobante</h2>
              </div>
            </header>
            <PaymentProofFields proof={proof} onChange={updateProof} disabled={busy} previousVoucher={previousVoucher} />
            <p className="pyo-note">
              <OrderIcon name="info" size={16} /> Tu pedido figurará como pagado cuando confirmemos que el dinero ingresó a nuestra cuenta.
            </p>
          </section>
        ) : (
          <p className="pyo-note">
            <OrderIcon name="info" size={16} /> Toca un método para ver a dónde pagar. También puedes pagar al recibir tu pedido; si pagas aquí, no le pagues al repartidor.
          </p>
        )}

        {error && <p className="of-alert" role="alert"><OrderIcon name="alert" size={18} /> {error}</p>}

        {option && (
          <div className="pyo-actions pyo-actions--sticky">
            <button type="button" className="of-btn pyo-btn-now of-btn--block of-btn--lg" onClick={submit} disabled={busy}>
              {busy && <span className="of-spinner" aria-hidden="true" />}
              {busy ? 'Enviando…' : observed ? 'Reenviar pago' : 'Enviar pago'}
            </button>
          </div>
        )}

        {!observed && (
          <div className="pyo-secondary">
            <button type="button" className="pyo-link pyo-link--muted" onClick={payLater} disabled={busy}>
              Prefiero pagar al recibir mi pedido
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="of-page pyo-page">
      <OrderTopBar title="Pagar mi pedido" onBack={goDetail} />
      <main className="of-main pyo-main">{content}</main>
    </div>
  );
};

export default PayOrderPage;
