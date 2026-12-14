import { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { appPaymentService } from '../../services/appPaymentService';
import { SocketContext } from '../../features/socket';
import { PaymentBrandIcon } from '../common/PaymentBrandIcon';
import './AppPaymentCard.css';

const money = (value) => `S/ ${(Number(value) || 0).toFixed(2)}`;

const CONTENT = {
  NUEVO: {
    tone: 'blue',
    title: 'Paga tu pedido desde la App',
    text: 'Usa Yape, Plin o transferencia bancaria desde tu celular. También puedes pagar al recibirlo.',
    action: 'Pagar mi pedido'
  },
  PENDIENTE: {
    tone: 'blue',
    title: 'Falta enviar tu comprobante',
    text: 'Elegiste pagar con {method}. Cuando pagues, envíanos la captura o el N° de operación.',
    action: 'Continuar pago'
  },
  EN_VERIFICACION: {
    tone: 'amber',
    title: 'Estamos verificando tu pago',
    text: 'Recibimos tu pago con {method}. Te avisaremos cuando confirmemos el ingreso. No vuelvas a pagar al repartidor.',
    action: 'Ver estado del pago'
  },
  OBSERVADO: {
    tone: 'red',
    title: 'Tu pago necesita una corrección',
    text: 'Revisamos tu pago y encontramos un problema.',
    action: 'Corregir pago'
  },
  CERRADO: {
    tone: 'amber',
    title: 'Tu pago desde la App quedó observado',
    text: 'Este pedido ya no admite pagos desde la App. Si nos enviaste dinero, comunícate con nosotros para revisarlo.',
    action: null
  },
  PAGADO: {
    tone: 'green',
    title: 'Pedido pagado',
    text: 'Confirmamos tu pago con {method}. No tienes que pagarle al repartidor.',
    action: 'Ver detalle del pago'
  }
};

/**
 * Tarjeta del pago desde la App para el cliente (detalle del pedido y pedido realizado):
 * invita a pagar, muestra el estado del pago y lleva a /portal/orders/:id/pay.
 * No muestra nada si el pedido no se puede pagar desde la App y no tiene pago.
 */
export const AppPaymentCard = ({ orderId, variant = 'default' }) => {
  const navigate = useNavigate();
  const socket = useContext(SocketContext)?.socket;
  const [info, setInfo] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await appPaymentService.getOrderPayment(orderId);
      setInfo(response.data);
    } catch {
      setInfo(null);
    }
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = (payload) => {
      if (payload?.order_id && Number(payload.order_id) !== Number(orderId)) return;
      load();
    };
    socket.on('app_payment_update', refresh);
    return () => socket.off('app_payment_update', refresh);
  }, [socket, load, orderId]);

  if (!info) return null;
  const { payment, can_pay: canPay, order } = info;
  if (!payment && !canPay) return null;

  // Pago observado de un pedido que ya no admite pagos (entregado o cancelado)
  const key = payment
    ? (payment.status === 'OBSERVADO' && !canPay ? 'CERRADO' : payment.status)
    : 'NUEVO';
  const content = CONTENT[key];
  if (!content) return null;

  const method = payment?.method_label || '';
  const text = content.text.replace('{method}', method);
  const go = () => navigate(`/portal/orders/${orderId}/pay`);

  return (
    <section className={`apc apc--${content.tone} apc--${variant}`}>
      <div className="apc__head">
        {payment ? (
          <PaymentBrandIcon method={payment.payment_method} size="md" />
        ) : (
          <span className="apc__brands" aria-hidden="true">
            <PaymentBrandIcon method="YAPE" size="sm" />
            <PaymentBrandIcon method="PLIN" size="sm" />
            <PaymentBrandIcon method="TRANSFERENCIA" size="sm" />
          </span>
        )}
        <div className="apc__text">
          <strong>{content.title}</strong>
          <span>{text}</span>
        </div>
        <span className="apc__amount">{money(payment?.amount ?? order.total)}</span>
      </div>

      {key === 'OBSERVADO' && payment.review_note && (
        <p className="apc__reason"><b>Motivo:</b> {payment.review_note}</p>
      )}

      {key === 'PAGADO' && payment.operation_number && (
        <p className="apc__meta">N° de operación {payment.operation_number} · {payment.code}</p>
      )}

      {content.action && (key !== 'PAGADO' || variant !== 'compact') && (
        <button type="button" className={`apc__btn ${key === 'PAGADO' ? 'apc__btn--ghost' : ''}`} onClick={go}>
          {content.action}
        </button>
      )}
    </section>
  );
};

export default AppPaymentCard;
