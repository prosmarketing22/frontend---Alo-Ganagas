import { useEffect, useRef, useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { CartLine, CartTotals, SavingsBanner } from './CartView';
import { formatMoney, formatQty } from '../../../utils/orderFlow';
import logo from '../../../assets/logo-cliente.png';

export const FLOW_STEPS = [
  { key: 'productos', label: 'Productos' },
  { key: 'carrito', label: 'Carrito' },
  { key: 'entrega', label: 'Entrega y pago' },
  { key: 'confirmar', label: 'Confirmar' }
];

/** Botón del carrito con el contador "(n)"; rebota cuando cambia la cantidad. */
export const CartButton = ({ count, onClick, variant = 'light' }) => {
  const [bump, setBump] = useState(false);
  const previous = useRef(count);
  useEffect(() => {
    if (count > previous.current) {
      setBump(true);
      const id = setTimeout(() => setBump(false), 450);
      previous.current = count;
      return () => clearTimeout(id);
    }
    previous.current = count;
    return undefined;
  }, [count]);

  return (
    <button
      type="button"
      className={`of-cartbtn of-cartbtn--${variant} ${bump ? 'is-bump' : ''} ${count > 0 ? 'has-items' : ''}`}
      onClick={onClick}
      aria-label={`Ver carrito (${formatQty(count)} producto${count === 1 ? '' : 's'})`}
    >
      <OrderIcon name="cart" size={26} strokeWidth={2.1} />
      <span className="of-cartbtn__label" aria-hidden="true">({formatQty(count)})</span>
    </button>
  );
};

/**
 * Barra superior del flujo: volver, título y carrito (arriba a la derecha).
 * variant "brand" = degradado de marca (inicio del catálogo y pedido realizado).
 */
export const OrderTopBar = ({ title, onBack, variant = 'light', cartCount = 0, onCart, action = null, showLogo = false, stepKey = null, onStep }) => {
  const currentIndex = FLOW_STEPS.findIndex(s => s.key === stepKey);
  // Al quedar fija arriba deja espacio para la barra de estado del celular (APK)
  const sentinelRef = useRef(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { threshold: 0 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <>
    <div ref={sentinelRef} className="of-topbar-sentinel" aria-hidden="true" />
    <header className={`of-topbar of-topbar--${variant} ${stuck ? 'is-stuck' : ''}`}>
      <div className="of-topbar__row">
        {onBack ? (
          <button type="button" className="of-topbar__icon" onClick={onBack} aria-label="Volver">
            <OrderIcon name="back" size={26} strokeWidth={2.4} />
          </button>
        ) : <span className="of-topbar__spacer" />}

        {showLogo ? (
          <img src={logo} alt="Aló Ganagas" className="of-topbar__logo" />
        ) : (
          <h1 className="of-topbar__title">{title}</h1>
        )}

        {/* Pasos (escritorio) */}
        {currentIndex >= 0 && (
          <ol className="of-steps" aria-label="Pasos del pedido">
            {FLOW_STEPS.map((step, index) => {
              const state = index < currentIndex ? 'done' : index === currentIndex ? 'current' : 'next';
              const clickable = index < currentIndex && onStep;
              return (
                <li key={step.key} className={`of-steps__item is-${state}`}>
                  <button type="button" disabled={!clickable} onClick={() => clickable && onStep(step.key)}>
                    <span className="of-steps__num">{state === 'done' ? <OrderIcon name="check" size={14} strokeWidth={3} /> : index + 1}</span>
                    {step.label}
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        <div className="of-topbar__end">
          {action}
          {onCart && <CartButton count={cartCount} onClick={onCart} variant={variant} />}
        </div>
      </div>
    </header>
    </>
  );
};

/** Navegación inferior del celular (como en la app). */
export const OrderBottomNav = ({ onNavigate }) => (
  <nav className="of-bottomnav" aria-label="Navegación">
    {[
      { key: 'home', label: 'Inicio', icon: 'home', path: '/portal' },
      { key: 'order', label: 'Hacer pedido', icon: 'cart', path: null },
      { key: 'orders', label: 'Mis pedidos', icon: 'clipboard', path: '/portal/orders' },
      { key: 'account', label: 'Mi cuenta', icon: 'user', path: '/portal/profile' }
    ].map(item => (
      <button
        key={item.key}
        type="button"
        className={`of-bottomnav__item ${item.path ? '' : 'is-active'}`}
        aria-current={item.path ? undefined : 'page'}
        onClick={() => item.path && onNavigate(item.path)}
      >
        <OrderIcon name={item.icon} size={24} strokeWidth={item.path ? 1.9 : 2.3} />
        <span>{item.label}</span>
      </button>
    ))}
  </nav>
);

/** Acceso rápido al carrito en el celular mientras se eligen productos. */
export const MobileCartBar = ({ count, total, onOpen }) => (
  count > 0 ? (
    <button type="button" className="of-cartbar" onClick={onOpen}>
      <span className="of-cartbar__count">{formatQty(count)}</span>
      <span className="of-cartbar__text">
        <strong>Ver carrito</strong>
        <small>{count === 1 ? '1 producto' : `${formatQty(count)} productos`}</small>
      </span>
      <span className="of-cartbar__total">{formatMoney(total)}</span>
      <OrderIcon name="forward" size={20} strokeWidth={2.4} />
    </button>
  ) : null
);

/** Botón principal fijo abajo (celular). */
export const OrderFooter = ({ label, icon = 'forward', onClick, disabled = false, loading = false, secondary = null }) => (
  <div className="of-footer">
    {secondary}
    <button type="button" className="of-btn of-btn--grad of-btn--block of-btn--xl" onClick={onClick} disabled={disabled || loading}>
      {loading ? <span className="of-spinner" aria-hidden="true" /> : null}
      {label}
      {!loading && icon && <OrderIcon name={icon} size={22} strokeWidth={2.4} />}
    </button>
  </div>
);

/**
 * Panel lateral (escritorio): mini carrito editable mientras se compra y resumen en los
 * pasos siguientes, con el botón principal del paso.
 */
export const OrderAside = ({ items, totals, editable, handlers, showGanagas, cta, emptyAction, showLines = true }) => (
  <aside className="of-aside" aria-label="Resumen del carrito">
    <div className="of-aside__card">
      <header className="of-aside__head">
        <OrderIcon name="cart" size={22} />
        <strong>Tu carrito</strong>
        <span className="of-aside__count">{items.length}</span>
      </header>
      {items.length === 0 ? (
        <div className="of-aside__empty">
          <p>Aún no agregas productos.</p>
          {emptyAction}
        </div>
      ) : (
        <>
          {showLines && <div className="of-aside__lines">
            {items.map(item => (
              editable
                ? <CartLine key={item.id} item={item} compact {...handlers} />
                : (
                  <div key={item.id} className="of-aside__line">
                    <span>{formatQty(item.quantity)} × {item.name}</span>
                    <strong>{formatMoney(Number(item.price) * Number(item.quantity) + (item.includes_container ? Number(item.container_price) * Number(item.quantity) : 0))}</strong>
                  </div>
                )
            ))}
          </div>}
          <SavingsBanner amount={totals.savings} />
          <CartTotals totals={totals} showGanagas={showGanagas} compact />
          {cta}
        </>
      )}
    </div>
  </aside>
);
