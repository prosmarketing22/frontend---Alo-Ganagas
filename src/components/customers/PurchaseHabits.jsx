import { useState } from 'react';
import { getProductImageUrl } from '../../config/api.config';
import { formatCurrency, formatDay } from '../../utils/customerProfile';
import { formatDays } from '../../utils/formatters';
import '../../styles/components/purchaseHabits.css';

// ============================================================
// HÁBITOS DE COMPRA DEL CLIENTE (piezas compartidas)
// Datos de GET /customers/:id/order-context (purchases) y de la ficha
// 360 (profile.purchases). Solo cuentan pedidos ENTREGADOS de gas.
// ============================================================

export const PURCHASE_RHYTHM = {
  AL_DIA: { label: 'Al día', tone: 'green', hint: 'Aún no le toca comprar' },
  POR_COMPRAR: { label: 'Le toca comprar', tone: 'amber', hint: 'Está dentro de su intervalo habitual' },
  ATRASADO: { label: 'Atrasado', tone: 'red', hint: 'Pasó más tiempo del habitual sin comprar' },
  SIN_DATOS: { label: 'Sin promedio', tone: 'gray', hint: 'Necesita al menos 2 compras en días distintos' }
};

const CylinderFallback = ({ premium }) => (
  <svg viewBox="0 0 40 60" aria-hidden="true" className="ph-thumb__fallback">
    <path d="M12 16V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8" fill="none" stroke={premium ? '#3b82f6' : '#94a3b8'} strokeWidth="3" />
    <path d="M5 24c0-6 6-9 15-9s15 3 15 9v28a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill={premium ? '#2563eb' : '#cbd5e1'} />
    <rect x="9" y="22" width="3" height="28" rx="1.5" fill="#fff" opacity="0.35" />
    <path d="M20 31c2 2.3 3.2 4 3.2 6a3.2 3.2 0 0 1-6.4 0c0-1.3.7-2.4 1.6-3.3.2 1 .8 1.6 1.4 1.7-.4-1.6-.2-3 .2-4.4z" fill="#fff" opacity="0.9" />
  </svg>
);

/**
 * Imagen del producto (products.image_path) con respaldo ilustrado.
 */
export const ProductThumb = ({ imagePath, name, balloonType, size = 'md' }) => {
  const [failed, setFailed] = useState(false);
  const url = getProductImageUrl(imagePath);
  return (
    <span className={`ph-thumb ph-thumb--${size}`}>
      {url && !failed ? (
        <img src={url} alt={name || 'Producto'} loading="lazy" onError={() => setFailed(true)} />
      ) : (
        <CylinderFallback premium={balloonType === 'PREMIUM'} />
      )}
    </span>
  );
};

export const StarIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ph-star">
    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="currentColor" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2" />
  </svg>
);

const ClockIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const PurchaseRhythmBadge = ({ status }) => {
  const config = PURCHASE_RHYTHM[status] || PURCHASE_RHYTHM.SIN_DATOS;
  return (
    <span className={`ph-rhythm ph-rhythm--${config.tone}`} title={config.hint}>{config.label}</span>
  );
};

/**
 * Tarjeta del balón habitual: imagen, nombre, precio habitual y su peso en
 * las compras del cliente.
 * @param {boolean} atRisk - muestra "Cliente en observación" en lugar de "Producto frecuente"
 */
export const HabitualProductCard = ({ habitual, atRisk = false, onAdd, addDisabled = false, compact = false }) => {
  if (!habitual) return null;
  const frequent = habitual.orders_count >= 2;
  return (
    <div className={`ph-habitual ${compact ? 'ph-habitual--compact' : ''}`}>
      <ProductThumb imagePath={habitual.image_path} name={habitual.name} balloonType={habitual.balloon_type} size={compact ? 'md' : 'lg'} />
      <div className="ph-habitual__body">
        <span className="ph-habitual__label">
          Balón habitual del cliente <StarIcon />
        </span>
        <strong className="ph-habitual__name">{habitual.name}</strong>
        <span className="ph-habitual__meta">
          {habitual.orders_count} {habitual.orders_count === 1 ? 'compra' : 'compras'} · {habitual.share_percent}% de sus balones
        </span>
        {atRisk ? (
          <span className="ph-chip ph-chip--red">● Cliente en observación</span>
        ) : frequent ? (
          <span className="ph-chip ph-chip--green">✓ Producto frecuente</span>
        ) : null}
      </div>
      <div className="ph-habitual__price">
        <span>Precio habitual</span>
        <strong>{formatCurrency(habitual.habitual_price)}</strong>
        {onAdd && (
          <button type="button" className="ph-habitual__add" onClick={onAdd} disabled={addDisabled}>
            + Agregar
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * Última compra + días transcurridos (+ frecuencia promedio).
 */
export const LastPurchaseStrip = ({ purchases, showFrequency = true }) => {
  if (!purchases?.has_history) return null;
  const { last_purchase: last, frequency } = purchases;
  return (
    <div className="ph-last">
      <div className="ph-last__item">
        <span className="ph-last__icon"><CalendarIcon /></span>
        <div>
          <span className="ph-last__label">Última compra</span>
          <strong className="ph-last__value">{formatDay(last.date)}</strong>
        </div>
      </div>
      <div className="ph-last__item">
        <span className="ph-last__icon"><ClockIcon /></span>
        <div>
          <span className="ph-last__label">Días transcurridos</span>
          <strong className="ph-last__value ph-last__value--accent">{formatDays(last.days_elapsed)}</strong>
        </div>
      </div>
      {showFrequency && (
        <div className="ph-last__item ph-last__item--freq">
          <div>
            <span className="ph-last__label">Compra cada</span>
            <strong className="ph-last__value">
              {frequency.avg_days ? `~${formatDays(Math.round(frequency.avg_days))}` : '—'}
            </strong>
          </div>
          <PurchaseRhythmBadge status={frequency.status} />
        </div>
      )}
    </div>
  );
};

/**
 * Detalle breve de la última compra: "PED… · 2 × Progas Normal · S/ 116.00 · Efectivo".
 */
export const LastPurchaseDetail = ({ lastPurchase, paymentLabels = {} }) => {
  if (!lastPurchase) return null;
  const items = lastPurchase.items || [];
  return (
    <div className="ph-detail">
      <span className="ph-detail__title">Detalle de la última compra · {lastPurchase.order_number}</span>
      <ul className="ph-detail__items">
        {items.map((item) => (
          <li key={`${item.product_id}-${item.unit_price}`}>
            <span>{Number(item.quantity)} × {item.name}{item.includes_container ? ' (con envase)' : ''}</span>
            <span>{formatCurrency(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <div className="ph-detail__total">
        <span>{lastPurchase.is_credit ? 'Crédito' : (paymentLabels[lastPurchase.payment_method] || lastPurchase.payment_method || '')}</span>
        <strong>Total {formatCurrency(lastPurchase.total)}</strong>
      </div>
    </div>
  );
};

/**
 * Otros productos que suele comprar, con su precio habitual.
 */
export const HabitualProductsList = ({ products = [], excludeId }) => {
  const others = products.filter((p) => p.product_id !== excludeId);
  if (others.length === 0) return null;
  return (
    <div className="ph-products">
      <span className="ph-products__title">Productos habituales</span>
      <ul>
        {others.map((product) => (
          <li key={product.product_id}>
            <ProductThumb imagePath={product.image_path} name={product.name} balloonType={product.balloon_type} size="sm" />
            <span className="ph-products__name">{product.name}</span>
            <span className="ph-products__count">{product.orders_count}×</span>
            <strong>{formatCurrency(product.habitual_price)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const NoPurchaseHistory = () => (
  <div className="ph-empty">
    <span aria-hidden="true">🛒</span>
    <div>
      <strong>Sin historial de compras</strong>
      <span>El cliente aún no tiene compras de gas entregadas.</span>
    </div>
  </div>
);
