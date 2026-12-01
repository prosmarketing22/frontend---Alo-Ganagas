import { UiIcon } from '../../ui/UiIcon';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { ProductThumb } from '../../customers/PurchaseHabits';
import {
  getHistoryStatus,
  getHistoryDate,
  formatLimaDateTime,
  formatMoney,
  getHistoryPaymentLabel,
  getPaymentIcon,
  getExpectedEmpties
} from './historyUtils';

const SwapIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 4L3 8l4 4" />
    <path d="M3 8h13a4 4 0 010 8h-1" />
    <path d="M17 20l4-4-4-4" />
    <path d="M21 16H8" />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 018 0v4" />
  </svg>
);

const MAX_VISIBLE_PRODUCTS = 3;

/**
 * Tarjeta del Historial de Pedidos (solo lectura: no tiene acciones sobre el pedido).
 * Al tocarla se abre el detalle.
 */
export const DeliveryHistoryCard = ({ order, onOpen }) => {
  const status = getHistoryStatus(order.order_status);
  const when = formatLimaDateTime(getHistoryDate(order));
  const details = order.details || [];
  const visibleDetails = details.slice(0, MAX_VISIBLE_PRODUCTS);
  const hiddenCount = details.length - visibleDetails.length;
  const isDelivered = order.order_status === 'ENTREGADO';
  const hasExchange = details.some((d) => d.is_exchange && !d.includes_container);
  const expectedEmpties = getExpectedEmpties(order);
  const emptiesReceived = Number(order.empties_received) || 0;

  const open = () => onOpen?.(order);
  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  };

  return (
    <article
      className={`dh-card dh-card--${status.className}`}
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={onKeyDown}
      aria-label={`Ver detalle del pedido ${order.order_number}`}
    >
      {/* Cabecera: pedido, fecha/hora y estado */}
      <header className="dh-card__head">
        <span className={`dh-card__status-icon dh-card__status-icon--${status.className}`} aria-hidden="true">
          <UiIcon name={status.icon} size={17} strokeWidth={3} />
        </span>
        <div className="dh-card__title">
          <h3>Pedido {order.order_number}</h3>
          {when && (
            <span className="dh-card__when">
              <span><UiIcon name="calendar" size={12} /> {when.date}</span>
              <span><UiIcon name="clock" size={12} /> {when.time}</span>
            </span>
          )}
        </div>
        <span className={`dh-status dh-status--${status.className}`}>
          <span className="dh-status__dot" />
          {status.label}
        </span>
      </header>

      {/* Cliente */}
      <div className="dh-card__customer">
        <span className="dh-card__customer-name">
          <UiIcon name="user" size={14} />
          {order.customer_name || 'Cliente'}
        </span>
        {order.customer_phone && (
          <a
            className="dh-card__phone"
            href={`tel:${order.customer_phone}`}
            onClick={(event) => event.stopPropagation()}
          >
            <UiIcon name="phone" size={13} />
            {order.customer_phone}
          </a>
        )}
      </div>
      <CustomerAddress
        address={order.delivery_address}
        fallback="Sin dirección"
        size="sm"
        className="dh-card__address"
      />

      {/* Total, forma de pago y envases */}
      <div className="dh-facts">
        <span className="dh-fact dh-fact--total">
          <small>Total</small>
          <strong>{formatMoney(order.total)}</strong>
        </span>
        <span className="dh-fact dh-fact--payment">
          <small><UiIcon name={getPaymentIcon(order.payment_method)} size={11} /> Pago</small>
          <strong className="dh-fact__clamp" title={getHistoryPaymentLabel(order)}>
            {getHistoryPaymentLabel(order)}
          </strong>
        </span>
        {isDelivered && (hasExchange || emptiesReceived > 0) && (
          <span className="dh-fact dh-fact--empties">
            <small>Vacíos recibidos</small>
            <strong><SwapIcon />{emptiesReceived}</strong>
          </span>
        )}
        {!isDelivered && order.order_status !== 'CANCELADO' && expectedEmpties > 0 && (
          <span className="dh-fact dh-fact--pending-empties">
            <small>Vacíos a recoger</small>
            <strong><SwapIcon />{expectedEmpties}</strong>
          </span>
        )}
      </div>

      {/* Productos */}
      {visibleDetails.length > 0 && (
        <ul className="dh-card__products" aria-label="Productos">
          {visibleDetails.map((detail) => (
            <li key={detail.id}>
              <ProductThumb imagePath={detail.image_path} name={detail.product_name} size="sm" />
              <span className="dh-card__qty">{Number(detail.quantity)} ×</span>
              <span className="dh-card__product">{detail.product_name}</span>
              {detail.includes_container && <span className="container-sale-badge">Con envase</span>}
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="dh-card__more">+{hiddenCount} producto{hiddenCount !== 1 ? 's' : ''} más</li>
          )}
        </ul>
      )}

      {/* Quién atendió el pedido */}
      <footer className="dh-card__foot">
        <span className={`dh-deliverer ${order.is_mine ? 'dh-deliverer--mine' : ''}`}>
          <UiIcon name="truck" size={14} />
          <span>Repartidor: <strong>{order.deliverer_name || 'Sin nombre'}</strong></span>
          {order.is_mine && <em className="dh-deliverer__me">Tú</em>}
        </span>
        {!order.is_mine && (
          <span className="dh-readonly" title="Pedido de otro repartidor: solo consulta">
            <LockIcon /> Solo lectura
          </span>
        )}
      </footer>
    </article>
  );
};

export { SwapIcon, LockIcon };
