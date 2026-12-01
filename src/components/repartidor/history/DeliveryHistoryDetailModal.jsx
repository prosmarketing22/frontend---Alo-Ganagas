import { UiModal } from '../../ui/UiModal';
import { UiButton } from '../../ui/UiButton';
import { UiIcon } from '../../ui/UiIcon';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { ProductThumb } from '../../customers/PurchaseHabits';
import { DeliveryOrigin, DeliverySchedule } from '../DeliveryOrderMeta';
import { SwapIcon, LockIcon } from './DeliveryHistoryCard';
import {
  getHistoryStatus,
  formatLimaDateTime,
  formatMoney,
  getHistoryPaymentLabel,
  getPaymentIcon,
  getExpectedEmpties
} from './historyUtils';

const TimelineItem = ({ label, value, done = true }) => {
  const when = formatLimaDateTime(value);
  if (!when) return null;
  return (
    <li className={`dh-timeline__item ${done ? 'dh-timeline__item--done' : ''}`}>
      <span className="dh-timeline__dot" aria-hidden="true" />
      <span className="dh-timeline__label">{label}</span>
      <span className="dh-timeline__value">{when.date} · {when.time}</span>
    </li>
  );
};

/**
 * Detalle del pedido en el Historial (solo lectura).
 * No ofrece ninguna acción: es una consulta informativa, también para
 * pedidos atendidos por otros repartidores.
 */
export const DeliveryHistoryDetailModal = ({ order, onClose }) => {
  if (!order) return null;

  const status = getHistoryStatus(order.order_status);
  const details = order.details || [];
  const isDelivered = order.order_status === 'ENTREGADO';
  const hasExchange = details.some((d) => d.is_exchange && !d.includes_container);
  const emptiesReceived = Number(order.empties_received) || 0;
  const containersLoaned = Number(order.containers_loaned) || 0;
  const expectedEmpties = getExpectedEmpties(order);
  const paymentLabel = getHistoryPaymentLabel(order);

  return (
    <UiModal
      open
      onClose={onClose}
      size="sm"
      icon="receipt"
      title={`Pedido ${order.order_number}`}
      subtitle={order.is_mine ? 'Atendido por ti' : `Atendido por ${order.deliverer_name || 'otro repartidor'}`}
      className="dh-modal"
      footer={<UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>}
    >
      <div className="dh-detail">
        {/* Estado + aviso de solo lectura */}
        <div className="dh-detail__status-row">
          <span className={`dh-status dh-status--${status.className}`}>
            <span className="dh-status__dot" />
            {status.label}
          </span>
          <span className="dh-readonly dh-readonly--pill">
            <LockIcon /> Solo lectura
          </span>
        </div>

        {/* Repartidor que realizó la entrega */}
        <div className={`dh-detail__deliverer ${order.is_mine ? 'dh-detail__deliverer--mine' : ''}`}>
          <span className="dh-detail__deliverer-icon"><UiIcon name="truck" size={18} /></span>
          <div>
            <small>{isDelivered ? 'Entregado por' : 'Repartidor asignado'}</small>
            <strong>
              {order.deliverer_name || 'Sin nombre'}
              {order.is_mine && <em className="dh-deliverer__me">Tú</em>}
            </strong>
          </div>
        </div>

        {/* Cliente */}
        <section className="dh-detail__section">
          <h4>Cliente</h4>
          <div className="dh-card__customer">
            <span className="dh-card__customer-name">
              <UiIcon name="user" size={14} />
              {order.customer_name || 'Cliente'}
            </span>
            {order.customer_phone && (
              <a className="dh-card__phone" href={`tel:${order.customer_phone}`}>
                <UiIcon name="phone" size={13} />
                {order.customer_phone}
              </a>
            )}
          </div>
          <CustomerAddress address={order.delivery_address} fallback="Sin dirección" clamp={false} />
          {order.delivery_reference && (
            <p className="dh-detail__reference"><strong>Referencia:</strong> {order.delivery_reference}</p>
          )}
        </section>

        {/* Origen y programación */}
        <section className="dh-detail__section">
          <DeliveryOrigin order={order} />
          <DeliverySchedule order={order} showAsap={false} />
        </section>

        {/* Seguimiento */}
        <section className="dh-detail__section">
          <h4>Seguimiento</h4>
          <ol className="dh-timeline">
            <TimelineItem label="Pedido registrado" value={order.order_datetime} />
            <TimelineItem label="Asignado al repartidor" value={order.assignment_datetime} />
            <TimelineItem label="Salió a entregar" value={order.in_transit_datetime} />
            <TimelineItem label="Llegada notificada" value={order.arrived_at} />
            <TimelineItem label="Entregado" value={isDelivered ? order.delivery_datetime : null} />
          </ol>
          {order.order_status === 'CANCELADO' && (
            <p className="dh-detail__cancelled"><UiIcon name="xCircle" size={14} /> Pedido cancelado</p>
          )}
        </section>

        {/* Productos */}
        {details.length > 0 && (
          <section className="dh-detail__section">
            <h4>Productos</h4>
            <ul className="dh-detail__products">
              {details.map((detail) => (
                <li key={detail.id}>
                  <ProductThumb imagePath={detail.image_path} name={detail.product_name} size="md" />
                  <div className="dh-detail__product-info">
                    <strong>{detail.product_name}</strong>
                    <span>
                      Cantidad: {Number(detail.quantity)}
                      {detail.includes_container && <span className="container-sale-badge">Con envase</span>}
                    </span>
                  </div>
                  <span className="dh-detail__product-amount">{formatMoney(detail.line_total)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Pago y envases (sin montos cobrados ni comprobantes) */}
        <section className="dh-detail__section">
          <h4>Pago y envases</h4>
          <div className="dh-facts dh-facts--detail">
            <span className="dh-fact dh-fact--total">
              <small>Total</small>
              <strong><UiIcon name="dollar" size={13} />{formatMoney(order.total)}</strong>
            </span>
            <span className="dh-fact dh-fact--payment">
              <small>Forma de pago</small>
              <strong>
                <UiIcon name={getPaymentIcon(order.payment_method)} size={13} />
                <span className="dh-fact__text dh-fact__text--wrap">{paymentLabel}</span>
              </strong>
            </span>
            {isDelivered && (hasExchange || emptiesReceived > 0) && (
              <span className="dh-fact dh-fact--empties">
                <small>Vacíos recibidos</small>
                <strong><SwapIcon />{emptiesReceived}</strong>
              </span>
            )}
            {isDelivered && containersLoaned > 0 && (
              <span className="dh-fact dh-fact--loaned">
                <small>Envases prestados</small>
                <strong><UiIcon name="cylinder" size={13} />{containersLoaned}</strong>
              </span>
            )}
            {!isDelivered && order.order_status !== 'CANCELADO' && expectedEmpties > 0 && (
              <span className="dh-fact dh-fact--pending-empties">
                <small>Vacíos a recoger</small>
                <strong><SwapIcon />{expectedEmpties}</strong>
              </span>
            )}
          </div>
        </section>

        <p className="dh-detail__note">
          <UiIcon name="info" size={14} />
          Consulta informativa: desde el historial no se puede modificar ni anular el pedido
          {order.is_mine ? '.' : ' ni las operaciones de otros repartidores.'}
        </p>
      </div>
    </UiModal>
  );
};
