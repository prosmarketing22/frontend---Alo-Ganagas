import { UiIcon } from '../ui';
import { getOrderOriginConfig } from '../../utils/orderLabels';
import '../../styles/components/ui.css';

/**
 * Origen del pedido: quién lo creó (Cliente · App Móvil, Base · Recepción,
 * Gerencia · Sistema Web) y, debajo del canal, el usuario que lo registró.
 *
 * - layout="stacked": píldora con el canal debajo (tablas)
 * - layout="inline":  píldora con el canal a la derecha (tarjetas compactas)
 * - size: 'md' | 'sm'
 */
export const OrderOriginBadge = ({
  origin,
  createdByName,
  size = 'md',
  layout = 'stacked',
  className = ''
}) => {
  const config = getOrderOriginConfig(origin);
  const registeredBy = createdByName
    ? `\nRegistrado por: ${createdByName}${origin === 'CLIENTE' ? ' (cliente)' : ''}`
    : '';

  return (
    <span
      className={`ui-origin ui-origin--${config.tone} ui-origin--${size} ui-origin--${layout} ${className}`.trim()}
      title={`${config.description}${registeredBy}`}
    >
      <span className="ui-origin__pill">
        <UiIcon
          name={config.icon}
          size={size === 'sm' ? 14 : 19}
          strokeWidth={2.2}
          className="ui-origin__icon"
        />
        <span className="ui-origin__label">{config.label}</span>
      </span>
      <span className="ui-origin__channel">{config.channel}</span>
      {createdByName && (
        <span className="ui-origin__user">
          <UiIcon name="user" size={size === 'sm' ? 11 : 12} strokeWidth={2.2} className="ui-origin__user-icon" />
          <span className="ui-origin__user-name">{createdByName}</span>
        </span>
      )}
    </span>
  );
};

export default OrderOriginBadge;
