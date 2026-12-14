import { useState } from 'react';
import { describeScheduledAt, isScheduledOrderLate } from '../../utils/businessHours';
import { PAYMENT_METHOD_LABELS, getEffectivePaymentMethod } from '../../utils/orderLabels';
import { formatDate, formatTime12 } from '../../utils/formatters';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { OrderOriginBadge } from '../common/OrderOriginBadge';
import { AppPaymentBadge } from '../common/AppPaymentBadge';
import { blocksDelivererAssignment, APP_PAYMENT_ASSIGN_BLOCK } from '../../utils/appPaymentLabels';
import './OrdersTable.css';

// Se mantiene exportado desde aquí para OrdersPage / OrdersCalendar
export { isScheduledOrderLate };

const STATUS_CONFIG = {
  PENDIENTE: { label: 'Pendiente', class: 'status--pending', icon: '📋' },
  CONFIRMADO: { label: 'Confirmado', class: 'status--confirmed', icon: '✅' },
  ASIGNADO: { label: 'Asignado', class: 'status--assigned', icon: '👤' },
  EN_CAMINO: { label: 'En Camino', class: 'status--transit', icon: '🚚' },
  ENTREGADO: { label: 'Entregado', class: 'status--delivered', icon: '📦' },
  CANCELADO: { label: 'Cancelado', class: 'status--cancelled', icon: '❌' }
};

export const OrdersTable = ({
  orders = [],
  loading = false,
  onView,
  onConfirm,
  onAssign,
  onVerifyPayment,
  onInTransit,
  onDeliver,
  onCancel,
  onDelete,
  pagination,
  onPageChange,
  // 'created': "Fecha" (creación) con la entrega programada debajo
  // 'dispatch': además, columna "Entrega" (programado / lo antes posible) junto al número
  dateMode = 'created',
  emptyMessage = 'No hay pedidos para mostrar'
}) => {
  const [actionOrderId, setActionOrderId] = useState(null);
  const nowMs = Date.now();
  const isDispatch = dateMode === 'dispatch';

  const formatMoney = (amount) => {
    return `S/ ${parseFloat(amount || 0).toFixed(2)}`;
  };

  const renderPayment = (order) => {
    const method = getEffectivePaymentMethod(order);
    const methodLabel = method === 'PENDIENTE' && order.order_status === 'ENTREGADO'
      ? null
      : (PAYMENT_METHOD_LABELS[method] || method);

    let badge = null;
    if (order.credit_status) {
      // Pedido con crédito: está pagado cuando el cliente ya cubrió ese cargo
      badge = order.credit_status === 'PAGADO'
        ? { text: 'Pagado', modifier: 'paid' }
        : {
            text: `Debe ${formatMoney(order.credit_pending)}`,
            modifier: order.credit_status === 'PARCIAL' ? 'partial' : 'pending'
          };
    } else if (order.order_status === 'ENTREGADO') {
      badge = { text: 'Pagado', modifier: 'paid' };
    }

    // Pago del cliente desde su App (en curso): pagado, en verificación, observado…
    const appPayment = order.app_payment && order.order_status !== 'ENTREGADO' ? order.app_payment : null;
    if (appPayment) {
      const appMethod = PAYMENT_METHOD_LABELS[appPayment.payment_method] || appPayment.payment_method;
      return (
        <div className="orders-table__payment">
          <span>{appMethod}</span>
          <AppPaymentBadge payment={appPayment} />
        </div>
      );
    }

    if (!badge) return methodLabel || '-';

    return (
      <div className="orders-table__payment">
        {methodLabel && <span>{methodLabel}</span>}
        <span className={`orders-table__pay-badge orders-table__pay-badge--${badge.modifier}`}>
          {badge.text}
        </span>
      </div>
    );
  };

  // Cuándo hay que entregar: hora programada o "lo antes posible"
  const renderWhen = (order) => {
    const scheduled = describeScheduledAt(order.scheduled_at, nowMs);
    if (!scheduled) {
      return (
        <span className="orders-table__when orders-table__when--asap">⚡ Lo antes posible</span>
      );
    }
    const late = isScheduledOrderLate(order, nowMs);
    return (
      <span
        className={`orders-table__when orders-table__when--scheduled${late ? ' orders-table__when--late' : ''}`}
        title="Pedido programado (fecha y hora de entrega)"
      >
        📅 {scheduled.relative || scheduled.dayShort} · {scheduled.timeLabel}
        {late && <span className="orders-table__late-chip">Atrasado</span>}
      </span>
    );
  };

  // Fecha y hora de creación del pedido (en "Todos", con la entrega programada debajo)
  const renderCreatedCell = (order) => {
    const createdAt = order.created_at || order.order_datetime;
    const scheduled = isDispatch ? null : describeScheduledAt(order.scheduled_at, nowMs);
    return (
      <td className="orders-table__date">
        <span className="orders-table__created" title="Fecha y hora de creación del pedido">
          <span>{createdAt ? `${formatDate(createdAt)},` : '-'}</span>
          {createdAt && <span>{formatTime12(createdAt)}</span>}
        </span>
        {scheduled && (
          <span className="orders-table__scheduled-badge" title="Pedido programado (fecha y hora de entrega)">
            📅 Entrega: {scheduled.relative || scheduled.dayShort} · {scheduled.timeLabel}
          </span>
        )}
      </td>
    );
  };

  const handleAction = async (action, order) => {
    setActionOrderId(order.id);
    try {
      await action(order);
    } finally {
      setActionOrderId(null);
    }
  };

  const renderActions = (order) => {
    const status = order.order_status;
    const isProcessing = actionOrderId === order.id;

    return (
      <div className="orders-table__actions">
        <button
          className="orders-table__btn orders-table__btn--view"
          onClick={() => onView && onView(order)}
          title="Ver detalle"
        >
          Ver
        </button>

        {status === 'PENDIENTE' && onConfirm && (
          <button
            className="orders-table__btn orders-table__btn--confirm"
            onClick={() => handleAction(onConfirm, order)}
            disabled={isProcessing}
            title="Confirmar pedido"
          >
            Confirmar
          </button>
        )}

        {(status === 'CONFIRMADO' || status === 'ASIGNADO') && onAssign && (
          blocksDelivererAssignment(order) && onVerifyPayment ? (
            // Pago desde la App en verificación: primero se verifica
            <button
              className="orders-table__btn orders-table__btn--verify-pay"
              onClick={() => onVerifyPayment(order)}
              disabled={isProcessing}
              title={APP_PAYMENT_ASSIGN_BLOCK}
            >
              Verificar pago
            </button>
          ) : (
            <button
              className="orders-table__btn orders-table__btn--assign"
              onClick={() => handleAction(onAssign, order)}
              disabled={isProcessing || blocksDelivererAssignment(order)}
              title={blocksDelivererAssignment(order) ? APP_PAYMENT_ASSIGN_BLOCK : 'Asignar repartidor'}
            >
              Asignar
            </button>
          )
        )}

        {status === 'ASIGNADO' && onInTransit && (
          <button
            className="orders-table__btn orders-table__btn--transit"
            onClick={() => handleAction(onInTransit, order)}
            disabled={isProcessing}
            title="Marcar en camino"
          >
            En Camino
          </button>
        )}

        {status === 'EN_CAMINO' && onDeliver && (
          <button
            className="orders-table__btn orders-table__btn--deliver"
            onClick={() => handleAction(onDeliver, order)}
            disabled={isProcessing}
            title="Marcar entregado"
          >
            Entregar
          </button>
        )}

        {!['ENTREGADO', 'CANCELADO'].includes(status) && onCancel && (
          <button
            className="orders-table__btn orders-table__btn--cancel"
            onClick={() => handleAction(onCancel, order)}
            disabled={isProcessing}
            title="Cancelar pedido"
          >
            Cancelar
          </button>
        )}

        {!['ENTREGADO'].includes(status) && onDelete && (
          <button
            className="orders-table__btn orders-table__btn--delete"
            onClick={() => handleAction(onDelete, order)}
            disabled={isProcessing}
            title="Eliminar pedido"
          >
            Eliminar
          </button>
        )}
      </div>
    );
  };

  if (loading) {
    return <div className="orders-table__loading">Cargando pedidos...</div>;
  }

  if (!orders.length) {
    return <div className="orders-table__empty">{emptyMessage}</div>;
  }

  return (
    <div className="orders-table">
      <table className="orders-table__table">
        <thead>
          <tr>
            <th>N Pedido</th>
            {/* En la agenda, "Entrega" va junto al número: es lo primero que se mira */}
            {isDispatch && <th>Entrega</th>}
            <th>Cliente</th>
            <th className="orders-table__th-origin">Origen del Pedido</th>
            <th>Estado</th>
            <th>Total</th>
            <th>Pago</th>
            <th title="Fecha y hora de creación del pedido">Fecha</th>
            <th>Repartidor</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const statusConfig = STATUS_CONFIG[order.order_status] || STATUS_CONFIG.PENDIENTE;
            return (
              <tr key={order.id} className={order.is_credit ? 'orders-table__row--credit' : ''}>
                <td className="orders-table__number">
                  {order.order_number}
                  {order.is_credit && <span className="orders-table__credit-badge">Crédito</span>}
                </td>
                {isDispatch && (
                  <td className="orders-table__date orders-table__date--dispatch">{renderWhen(order)}</td>
                )}
                <td>
                  <CustomerIdentity
                    className="orders-table__customer"
                    address={order.customer_address}
                    district={order.customer_district}
                    name={<span className="orders-table__customer-name">{order.customer_name}</span>}
                    details={[order.customer_phone && (
                      <span className="orders-table__customer-phone">{order.customer_phone}</span>
                    )]}
                  />
                </td>
                <td className="orders-table__origin">
                  <OrderOriginBadge origin={order.order_origin} createdByName={order.created_by_name} />
                </td>
                <td>
                  <span className={`orders-table__status ${statusConfig.class}`}>
                    {statusConfig.icon} {statusConfig.label}
                  </span>
                </td>
                <td className="orders-table__total">{formatMoney(order.total)}</td>
                <td>{renderPayment(order)}</td>
                {renderCreatedCell(order)}
                <td>{order.deliverer_name || '-'}</td>
                <td>{renderActions(order)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {pagination && pagination.totalPages > 1 && (
        <div className="orders-table__pagination">
          <button
            onClick={() => onPageChange && onPageChange(pagination.page - 1)}
            disabled={pagination.page <= 1}
          >
            Anterior
          </button>
          <span>
            Pagina {pagination.page} de {pagination.totalPages}
          </span>
          <button
            onClick={() => onPageChange && onPageChange(pagination.page + 1)}
            disabled={pagination.page >= pagination.totalPages}
          >
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
};

export default OrdersTable;
