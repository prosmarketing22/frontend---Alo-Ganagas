import { UiIcon, StatusBadge } from '../ui';
import { formatDate, formatDays, formatDaysAgo } from '../../utils/formatters';
import { CustomerAddress } from '../common/CustomerIdentity';
import '../../styles/components/salesHistory.css';

/**
 * Franja con el resumen del cliente seleccionado en el historial de ventas:
 * datos de contacto, dirección, antigüedad, duración entre su compra anterior
 * y su última compra, y estado del cliente.
 */
export const SalesCustomerSummary = ({ customer, loading = false }) => {
  if (!customer) {
    return loading ? <div className="sales-customer-strip sales-customer-strip--loading" /> : null;
  }

  const isActive = customer.status === 'active';
  const hasDuration = customer.days_between_purchases !== null && customer.days_between_purchases !== undefined;

  let durationDetail = 'Sin compras con los filtros';
  if (customer.last_purchase_date && hasDuration) {
    durationDetail = `Del ${formatDate(customer.previous_purchase_date)} al ${formatDate(customer.last_purchase_date)}`;
  } else if (customer.last_purchase_date) {
    durationDetail = 'Solo tiene una compra';
  }

  const durationText = customer.last_purchase_date
    ? `${durationDetail} · última compra ${formatDaysAgo(customer.days_since_last_purchase)}`
    : durationDetail;

  return (
    <section className="sales-customer-strip" aria-label="Resumen del cliente seleccionado">
      {/* La dirección va primero y destacada (diseño unificado de datos del cliente) */}
      <div className="sales-customer-strip__item sales-customer-strip__item--address">
        <div className="sales-customer-strip__text">
          <span className="sales-customer-strip__label">Dirección</span>
          <CustomerAddress
            address={customer.address}
            district={customer.district}
            fallback="Sin dirección"
            size="lg"
          />
        </div>
      </div>

      <div className="sales-customer-strip__item sales-customer-strip__item--client">
        <span className="sales-customer-strip__avatar">
          <UiIcon name="userFilled" size={30} />
        </span>
        <div className="sales-customer-strip__text">
          <span className="sales-customer-strip__label">Cliente seleccionado</span>
          <strong className="sales-customer-strip__name" title={customer.full_name}>{customer.full_name}</strong>
          {customer.phone && (
            <span className="sales-customer-strip__phone">
              <UiIcon name="phone" size={13} />
              {customer.phone}
            </span>
          )}
        </div>
      </div>

      <div className="sales-customer-strip__item">
        <span className="sales-customer-strip__icon"><UiIcon name="calendarFilled" size={22} /></span>
        <div className="sales-customer-strip__text">
          <span className="sales-customer-strip__label">Cliente desde</span>
          <strong className="sales-customer-strip__value">{formatDate(customer.customer_since)}</strong>
        </div>
      </div>

      <div className="sales-customer-strip__item">
        <span className="sales-customer-strip__icon"><UiIcon name="clock" size={22} strokeWidth={2.4} /></span>
        <div className="sales-customer-strip__text">
          <span className="sales-customer-strip__label">Duración última compra</span>
          <strong className="sales-customer-strip__value">
            {hasDuration ? formatDays(customer.days_between_purchases) : '—'}
          </strong>
          <span className="sales-customer-strip__detail" title={durationText}>{durationText}</span>
        </div>
      </div>

      <div className="sales-customer-strip__status">
        <StatusBadge tone={isActive ? 'green' : 'gray'} icon={isActive ? 'checkCircle' : 'xCircle'} className="sales-customer-strip__badge">
          {isActive ? 'Cliente Activo' : 'Cliente Inactivo'}
        </StatusBadge>
      </div>
    </section>
  );
};

export default SalesCustomerSummary;
