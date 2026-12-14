import { CustomerAddress } from '../common/CustomerIdentity';
import { DeliverySchedule, DeliveryOrigin } from './DeliveryOrderMeta';
import { AppPaymentNotice } from './AppPaymentNotice';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { ProductThumb } from '../customers/PurchaseHabits';
import { isUnitProductType } from '../../utils/constants';

// SVG Icons
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <path d="M12 6v6l4 2"/>
  </svg>
);

const TruckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 3h15v13H1z"/>
    <path d="M16 8h4l3 3v5h-7V8z"/>
    <circle cx="5.5" cy="18.5" r="2.5"/>
    <circle cx="18.5" cy="18.5" r="2.5"/>
  </svg>
);

const CheckCircleIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/>
    <path d="M22 4L12 14.01l-3-3"/>
  </svg>
);


const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>
  </svg>
);

const DollarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="1" x2="12" y2="23"/>
    <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
  </svg>
);

const PlayIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="5 3 19 12 5 21 5 3"/>
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

const BellIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/>
    <path d="M13.73 21a2 2 0 01-3.46 0"/>
  </svg>
);

/**
 * Formatea la fecha/hora de registro en zona horaria de Lima, Perú
 * Muestra: DD/MM/YYYY HH:MM:SS
 */
const formatRegistrationDateTime = (dateString) => {
  if (!dateString) return 'Sin fecha';

  try {
    const date = new Date(dateString);

    // Formatear en zona horaria de Lima, Perú
    const options = {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    };

    const formatter = new Intl.DateTimeFormat('es-PE', options);
    const parts = formatter.formatToParts(date);

    // Construir fecha en formato DD/MM/YYYY HH:MM:SS
    const getPart = (type) => parts.find(p => p.type === type)?.value || '00';

    return `${getPart('day')}/${getPart('month')}/${getPart('year')} ${getPart('hour')}:${getPart('minute')}:${getPart('second')}`;
  } catch (error) {
    console.error('Error formatting date:', error);
    return 'Fecha inválida';
  }
};

const LocationCheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/>
    <path d="M9 10l2 2 4-4"/>
  </svg>
);

export const DeliveryCard = ({ delivery, onStart, onArrived, onComplete }) => {
  const getStatusConfig = (status) => {
    const configs = {
      ASIGNADO: {
        label: 'Asignado',
        class: 'assigned',
        Icon: ClockIcon
      },
      EN_CAMINO: {
        label: 'En Camino',
        class: 'onway',
        Icon: TruckIcon
      },
      ENTREGADO: {
        label: 'Entregado',
        class: 'delivered',
        Icon: CheckCircleIcon
      }
    };
    return configs[status] || configs.ASIGNADO;
  };

  // Normalizar los datos del pedido (el backend envía estructura plana)
  const orderStatus = delivery.order_status || delivery.status || 'ASIGNADO';
  const customerName = delivery.customer_name || delivery.customer?.full_name || 'Cliente';
  const customerAddress = delivery.delivery_address || delivery.customer?.address || '';
  const customerPhone = delivery.customer_phone || delivery.customer?.phone || 'Sin telefono';
  const totalAmount = parseFloat(delivery.total || delivery.total_amount || 0);
  const orderNumber = delivery.order_number || `#${delivery.id}`;
  const orderDetails = delivery.details || [];
  const orderDateTime = delivery.order_datetime || null;

  // Informacion de pre-registro
  const hasPreregistration = delivery.has_preregistration || false;
  const preregistrationInfo = delivery.preregistration_info || null;

  // Cliente: puntos, crédito y comportamiento de pago
  const ganagasBalance = parseFloat(delivery.ganagas_balance) || 0;
  const creditLimit = parseFloat(delivery.credit_limit) || 0;
  const pendingDebt = parseFloat(delivery.pending_debt) || 0;
  const behavior = delivery.customer_payment_behavior || null;
  const isRisk = behavior === 'RIESGO';
  const hasCreditInfo = creditLimit > 0 || pendingDebt > 0;
  const availableCredit = isRisk ? 0 : Math.max(creditLimit - pendingDebt, 0);

  // Balones vacíos a recoger (intercambio; las ventas con envase no devuelven vacío)
  const exchangeUnits = orderDetails
    .filter(d => d.is_exchange && !d.includes_container && !isUnitProductType(d.product_type))
    .reduce((sum, d) => sum + (parseFloat(d.quantity) || 0), 0);
  // Entregado: lo que realmente se registró al confirmar (0 si no recogió).
  // extra_returned guarda lo que el cliente entregó por encima de lo pedido.
  const isDelivered = orderStatus === 'ENTREGADO';
  const receivedUnits = orderDetails
    .filter(d => !d.includes_container && !isUnitProductType(d.product_type))
    .reduce((sum, d) => sum + (parseInt(d.empty_received, 10) || 0) + (parseInt(d.extra_returned, 10) || 0), 0);

  const statusConfig = getStatusConfig(orderStatus);
  const StatusIcon = statusConfig.Icon;

  return (
    <div className={`delivery-card delivery-card--compact ${isRisk ? 'delivery-card--risk' : ''}`}>
      {/* Status Bar */}
      <div className={`delivery-card__status-bar delivery-card__status-bar--${statusConfig.class}`}></div>

      <div className="delivery-card__content">
        {/* Pre-registro y programación: una línea cada uno */}
        {hasPreregistration && (
          <div className="dc-banner dc-banner--prereg">
            <CheckCircleIcon />
            <span>
              <strong>Pago pre-registrado</strong> por {preregistrationInfo?.payment?.by_user_name || preregistrationInfo?.exchange?.by_user_name || 'Base'}
              {preregistrationInfo?.notes && <em> · {preregistrationInfo.notes}</em>}
            </span>
            <span className="dc-banner__tag">Solo entregar</span>
          </div>
        )}
        {/* Pago del cliente desde su App: pagado (no cobrar) / en verificación / observado */}
        <AppPaymentNotice order={{ ...delivery, order_status: orderStatus }} />
        {/* Cuándo entregar (igual que la columna "Entrega" de Pedidos) */}
        <DeliverySchedule order={delivery} showAsap={orderStatus !== 'ENTREGADO'} />

        {/* Cabecera: pedido, hora y estado */}
        <div className="dc-head">
          <div className={`delivery-card__order-icon delivery-card__order-icon--${statusConfig.class}`}>
            <StatusIcon />
          </div>
          <div className="dc-head__main">
            <h3 className="delivery-card__order-number">Pedido {orderNumber}</h3>
            {orderDateTime && (
              <span className="dc-head__time" title="Fecha y hora de creación del pedido">
                Creado: {formatRegistrationDateTime(orderDateTime)}
              </span>
            )}
          </div>
          <span className={`delivery-card__badge delivery-card__badge--${statusConfig.class}`}>
            <span className="delivery-card__badge-dot"></span>
            {statusConfig.label}
          </span>
        </div>

        {/* Cliente: dirección primero */}
        <CustomerAddress
          address={customerAddress}
          fallback="Sin dirección"
          clamp={false}
          className="delivery-card__address"
        />
        <div className="dc-customer">
          <span className="dc-customer__name">{customerName}</span>
          {customerPhone && customerPhone !== 'Sin telefono' ? (
            <a className="dc-customer__phone" href={`tel:${customerPhone}`}><PhoneIcon />{customerPhone}</a>
          ) : (
            <span className="dc-customer__phone dc-customer__phone--none">Sin teléfono</span>
          )}
        </div>

        {/* Quién registró el pedido (cliente desde la app, Base, Gerencia…) */}
        <DeliveryOrigin order={delivery} />

        {isRisk && (
          <div className="dc-risk" role="alert">
            🚨 <strong>Riesgo de cobranza:</strong> cobrar este pedido, no se permite crédito.
          </div>
        )}

        {/* Datos para cobrar */}
        <div className="dc-facts">
          <span className="dc-fact dc-fact--total">
            <small><DollarIcon /> Total</small>
            <strong>S/ {totalAmount.toFixed(2)}</strong>
          </span>
          {behavior && (
            <span className="dc-fact">
              <small>Comportamiento</small>
              <PaymentBehaviorBadge behavior={behavior} size="sm" short />
            </span>
          )}
          {ganagasBalance > 0 && (
            <span className="dc-fact dc-fact--points">
              <small>Puntos Ganagas</small>
              <strong>S/ {ganagasBalance.toFixed(2)}</strong>
            </span>
          )}
          {hasCreditInfo && (
            <span className={`dc-fact ${isRisk ? 'dc-fact--blocked' : 'dc-fact--credit'}`}>
              <small>{isRisk ? 'Crédito' : 'Crédito disponible'}</small>
              <strong>{isRisk ? 'Bloqueado' : `S/ ${availableCredit.toFixed(2)}`}</strong>
              {pendingDebt > 0 && <em>Debe S/ {pendingDebt.toFixed(2)}</em>}
            </span>
          )}
          {isDelivered ? (
            (exchangeUnits > 0 || receivedUnits > 0) && (
              <span className={`dc-fact ${receivedUnits > 0 ? 'dc-fact--received' : ''}`}>
                <small>Vacíos recibidos</small>
                <strong>{receivedUnits}</strong>
              </span>
            )
          ) : exchangeUnits > 0 && (
            <span className="dc-fact dc-fact--exchange">
              <small>Vacíos a recoger</small>
              <strong>{exchangeUnits}</strong>
            </span>
          )}
        </div>

        {/* Productos */}
        {orderDetails.length > 0 && (
          <ul className="dc-products" aria-label="Productos">
            {orderDetails.map((detail, idx) => (
              <li key={idx} className={detail.includes_container ? 'dc-products__item--container' : ''}>
                <ProductThumb imagePath={detail.image_path} name={detail.product_name} size="sm" />
                <span className="dc-products__qty">{parseFloat(detail.quantity)}×</span>
                <span className="dc-products__name">{detail.product_name || detail.product?.name || 'Producto'}</span>
                {detail.includes_container && <span className="container-sale-badge">Con envase</span>}
              </li>
            ))}
          </ul>
        )}
        {orderDetails.some(d => d.includes_container) && (
          <div className="container-sale-notice">
            <span className="container-sale-notice__icon">&#9432;</span>
            <span>Venta con envase: sin devolución de vacío</span>
          </div>
        )}

        {/* Actions */}
        <div className="delivery-card__actions">
          {orderStatus === 'ASIGNADO' && (
            <button
              onClick={() => onStart(delivery.id)}
              className="delivery-card__btn delivery-card__btn--start"
            >
              <PlayIcon />
              Iniciar Entrega
            </button>
          )}
          {orderStatus === 'EN_CAMINO' && !delivery.arrived_at && (
            <button
              onClick={() => onArrived(delivery.id)}
              className="delivery-card__btn delivery-card__btn--arrived"
            >
              <LocationCheckIcon />
              <BellIcon />
              Llegue - Notificar
            </button>
          )}
          {orderStatus === 'EN_CAMINO' && delivery.arrived_at && (
            <div className="delivery-card__arrived-badge">
              <CheckCircleIcon />
              <span>Cliente notificado</span>
            </div>
          )}
          {orderStatus === 'EN_CAMINO' && (
            <button
              onClick={() => onComplete(delivery)}
              className="delivery-card__btn delivery-card__btn--complete"
            >
              <CheckIcon />
              Marcar Entregado
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
