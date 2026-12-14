import { StatusBadge } from '../ui';
import { getAppPaymentStatus, appPaymentMethodLabel } from '../../utils/appPaymentLabels';

/**
 * Insignia del pago desde la App del cliente para vistas del personal
 * (pedidos, detalle, repartidor). No muestra nada si el pedido no tiene pago en la App.
 * @param {object}  payment   order.app_payment
 * @param {boolean} withMethod  agrega el método ("Pagado en App · Yape")
 */
export const AppPaymentBadge = ({ payment, withMethod = false, size = 'sm', className = '' }) => {
  if (!payment) return null;
  const config = getAppPaymentStatus(payment.status);
  const method = withMethod ? ` · ${appPaymentMethodLabel(payment.payment_method)}` : '';
  return (
    <StatusBadge
      tone={config.tone}
      icon={config.icon}
      size={size}
      className={className}
      title={config.help}
    >
      {config.short}{method}
    </StatusBadge>
  );
};

export default AppPaymentBadge;
