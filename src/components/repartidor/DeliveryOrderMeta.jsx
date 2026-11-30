import { describeScheduledAt, isScheduledOrderLate } from '../../utils/businessHours';
import { OrderOriginBadge } from '../common/OrderOriginBadge';

/**
 * Datos del pedido que el repartidor necesita igual que en el módulo "Pedidos":
 * cuándo entregarlo (programado / lo antes posible) y quién lo registró.
 * Se usa en "Pedidos Disponibles" y en las tarjetas de "Mis Entregas".
 */

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
    <line x1="16" y1="2" x2="16" y2="6"/>
    <line x1="8" y1="2" x2="8" y2="6"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
  </svg>
);

const BoltIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
  </svg>
);

/**
 * Entrega programada: "Hoy · Dom 30/11 · 7:30 a. m." (+ "Atrasado" si ya pasó la hora).
 * Sin programación: "Lo antes posible".
 */
export const DeliverySchedule = ({ order, nowMs = Date.now(), showAsap = true }) => {
  const scheduled = describeScheduledAt(order?.scheduled_at, nowMs);

  if (!scheduled) {
    if (!showAsap) return null;
    return (
      <div className="dc-banner dc-banner--asap" title="Pedido sin hora de entrega programada">
        <BoltIcon />
        <span><strong>Entrega:</strong> Lo antes posible</span>
      </div>
    );
  }

  const late = isScheduledOrderLate(order, nowMs);
  return (
    <div
      className={`dc-banner dc-banner--scheduled${late ? ' dc-banner--late' : ''}`}
      title="Fecha y hora de entrega programada"
    >
      <CalendarIcon />
      <span>
        <strong>Programado:</strong>{' '}
        {scheduled.relative && <>{scheduled.relative} · </>}
        {scheduled.dayShort} · <strong className="dc-banner__time">{scheduled.timeLabel}</strong>
      </span>
      {late && <span className="dc-banner__tag dc-banner__tag--late">Atrasado</span>}
    </div>
  );
};

/**
 * Origen del pedido y usuario que lo registró (cliente desde la app, Base, Gerencia…).
 */
export const DeliveryOrigin = ({ order, className = '' }) => {
  if (!order?.order_origin) return null;
  return (
    <div className={`dc-origin ${className}`.trim()}>
      <span className="dc-origin__label">Origen del pedido</span>
      <OrderOriginBadge
        origin={order.order_origin}
        createdByName={order.created_by_name}
        size="sm"
        layout="inline"
        className="dc-origin__badge"
      />
    </div>
  );
};
