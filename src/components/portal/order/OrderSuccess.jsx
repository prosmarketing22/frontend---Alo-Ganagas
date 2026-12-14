import { useCallback, useContext, useEffect, useState } from 'react';
import { OrderIcon } from './OrderIcons';
import { AppPaymentCard } from '../AppPaymentCard';
import { SocketContext } from '../../../features/socket';
import { portalService } from '../../../services/portalService';
import { formatScheduledAt } from '../../../utils/businessHours';
import { TRACKING_STEPS, trackingIndex, formatMoney, paymentMethodLabel } from '../../../utils/orderFlow';

const dateTimeFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true
});

const formatOrderDateTime = (iso) => {
  if (!iso) return '';
  const parts = dateTimeFormatter.formatToParts(new Date(iso));
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  const compact = get('dayPeriod').toLowerCase().replace(/[\s.]/g, '');
  const period = compact === 'am' ? 'a. m.' : compact === 'pm' ? 'p. m.' : get('dayPeriod');
  return `${get('day')}/${get('month')}/${get('year')} - ${get('hour')}:${get('minute')} ${period}`.trim();
};

const POLL_MS = 30000;

/**
 * "¡Pedido realizado!": número de pedido, fecha y seguimiento del estado en tiempo real
 * (se actualiza con las notificaciones del socket y, como respaldo, cada 30 s).
 */
export const OrderSuccess = ({ orderId, onViewDetail, onHome, paymentError = null }) => {
  const socketCtx = useContext(SocketContext);
  const socket = socketCtx?.socket;
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await portalService.getOrderDetail(orderId);
      setOrder(response.data);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el pedido');
    }
  }, [orderId]);

  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = () => load();
    socket.on('new_notification', onNotification);
    return () => socket.off('new_notification', onNotification);
  }, [socket, load]);

  const current = order ? trackingIndex(order.status) : 0;
  const cancelled = order?.status === 'CANCELADO';

  return (
    <div className="of-success">
      <div className="of-success__check" aria-hidden="true">
        <OrderIcon name="check" size={46} strokeWidth={3.2} />
      </div>
      <h2 className="of-success__title">¡Pedido realizado!</h2>
      <p className="of-success__lead">Tu pedido ha sido registrado correctamente.</p>

      <div className="of-success__number">
        <span>N° de Pedido</span>
        <strong>{order?.order_number || '…'}</strong>
        <small>{order ? formatOrderDateTime(order.created_at) : ''}</small>
        {order?.scheduled_at && (
          <em className="of-success__scheduled">
            <OrderIcon name="calendar" size={15} /> Programado para el {formatScheduledAt(order.scheduled_at)}
          </em>
        )}
        {order && (
          <span className="of-success__meta">
            Total a pagar <b>{formatMoney(order.total)}</b> · {paymentMethodLabel(order.payment_method)}
          </span>
        )}
      </div>

      {error && <p className="of-alert" role="alert"><OrderIcon name="alert" size={18} /> {error}</p>}

      {paymentError && (
        <div className="of-alert" role="alert">
          <OrderIcon name="alert" size={18} />
          <span>Tu pedido se registró, pero no pudimos enviar tu pago: {paymentError} Vuelve a enviarlo con «Pagar mi pedido».</span>
        </div>
      )}

      {/* Pago desde la App: estado del pago enviado o la opción de pagar ahora */}
      {order && !cancelled && <AppPaymentCard orderId={orderId} variant="compact" />}

      {cancelled ? (
        <div className="of-alert" role="status">
          <OrderIcon name="alert" size={18} /> Este pedido fue cancelado. Si tienes dudas, contáctanos.
        </div>
      ) : (
        <ol className="of-track" aria-label="Seguimiento del pedido">
          {TRACKING_STEPS.map((step, index) => {
            // Recibido (CONFIRMADO) y entregado se muestran completos; asignado y en camino, en curso
            const inProgress = ['ASIGNADO', 'EN_CAMINO'].includes(step.key);
            const state = index < current ? 'done' : index === current ? (inProgress ? 'current' : 'done') : 'pending';
            const nextState = index + 1 < current ? 'done' : index + 1 === current
              ? (['ASIGNADO', 'EN_CAMINO'].includes(TRACKING_STEPS[index + 1]?.key) ? 'current' : 'done')
              : 'pending';
            const link = nextState === 'done' ? 'done' : (nextState === 'current' || state === 'current') ? 'current' : 'pending';
            const icon = state === 'done' && step.icon !== 'user' && step.icon !== 'truck' ? 'check'
              : step.icon === 'user' ? 'userSolid' : step.icon;
            return (
              <li key={step.key} className={`of-track__step is-${state} link-${link}`} aria-current={state === 'current' ? 'step' : undefined}>
                <span className="of-track__dot"><OrderIcon name={icon} size={20} strokeWidth={2.8} /></span>
                <span className="of-track__text">
                  <strong>{step.label}</strong>
                  <span>{step.detail}</span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="of-success__actions">
        <button type="button" className="of-btn of-btn--grad of-btn--block of-btn--lg" onClick={() => onViewDetail(orderId)}>
          Ver Detalle del Pedido
        </button>
        <button type="button" className="of-btn of-btn--outline of-btn--block of-btn--lg" onClick={onHome}>
          Volver al Inicio
        </button>
      </div>
    </div>
  );
};

export default OrderSuccess;
