import { describeScheduledAt, formatPhoneDisplay } from '../../utils/businessHours';
import { CalendarDaysIcon, ClockIcon } from './OrderScheduling';
import { CustomerAddress } from '../common/CustomerIdentity';
import './ScheduledOrdersPreview.css';

/**
 * Sección "Pedidos Programados" del módulo Pedidos (Gerencia/Base, 8.png):
 * próximos pedidos programados (hoy y siguientes días) con cliente, teléfono,
 * dirección, productos, fecha y hora de entrega. "Ver todos" abre el calendario.
 */

const svgProps = { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true };

const UserIcon = () => (
  <svg {...svgProps}>
    <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.25c-3 0-9 1.5-9 4.5V21h18v-2.25c0-3-6-4.5-9-4.5z" />
  </svg>
);

const PhoneIcon = () => (
  <svg {...svgProps}>
    <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z" />
  </svg>
);

const BoxIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <path d="M3.27 6.96L12 12.01l8.73-5.05M12 22.08V12" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

const formatQuantity = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
};

/** "2× Balón 10 kg, 1× Agua 20 L" */
export const summarizeItems = (items = []) =>
  items.map((item) => `${formatQuantity(item.quantity)}× ${item.name}`).join(', ');

/** "5:00 p. m." -> "05:00 p. m." (como en el mockup) */
const padHour = (label) => (/^\d:/.test(label) ? `0${label}` : label);

const STATUS_CHIPS = {
  ASIGNADO: { label: 'Asignado', tone: 'assigned' },
  EN_CAMINO: { label: 'En camino', tone: 'transit' }
};

const ScheduledOrderCard = ({ order, nowMs, onView }) => {
  const scheduled = describeScheduledAt(order.scheduled_at, nowMs);
  if (!scheduled) return null;
  const [, mm, dd] = scheduled.dateStr.split('-');
  const dayLabel = scheduled.relative || scheduled.dayShort.split(' ')[0];
  const status = STATUS_CHIPS[order.order_status];
  const products = summarizeItems(order.items);

  return (
    <button
      type="button"
      className="sched-card"
      onClick={() => onView(order)}
      aria-label={`Ver pedido programado ${order.order_number} de ${order.customer_name}`}
    >
      <div className="sched-card__main">
        <div className="sched-card__chips">
          <span className="sched-card__chip sched-card__chip--scheduled">Programado</span>
          {status ? (
            <span className={`sched-card__chip sched-card__chip--${status.tone}`}>
              {status.label}{order.deliverer_name ? `: ${order.deliverer_name}` : ''}
            </span>
          ) : (
            <span className="sched-card__chip sched-card__chip--pending">Sin repartidor</span>
          )}
        </div>

        <p className="sched-card__row sched-card__row--name">
          <UserIcon />
          <span>{order.customer_name || 'Cliente'}</span>
        </p>
        {order.customer_phone && (
          <p className="sched-card__row">
            <PhoneIcon />
            <span>{formatPhoneDisplay(order.customer_phone) || order.customer_phone}</span>
          </p>
        )}
        <CustomerAddress
          address={order.delivery_address}
          district={order.customer_district}
          fallback="Sin dirección"
          size="sm"
          className="sched-card__address"
        />
        {products && (
          <p className="sched-card__row sched-card__row--products">
            <BoxIcon />
            <span>{products}</span>
          </p>
        )}
      </div>

      <div className="sched-card__when">
        <span className="sched-card__when-row">
          <CalendarDaysIcon />
          <span className="sched-card__when-day">
            <strong>{dayLabel}</strong>
            <span>{dd}/{mm}</span>
          </span>
        </span>
        <span className="sched-card__when-row">
          <ClockIcon />
          <strong className="sched-card__when-time">{padHour(scheduled.timeLabel)}</strong>
        </span>
      </div>

      <span className="sched-card__chevron">
        <ChevronRightIcon />
      </span>
    </button>
  );
};

/**
 * @param {Array}    orders    Pedidos programados abiertos y a tiempo, ordenados por fecha de entrega
 * @param {boolean}  loading
 * @param {number}   nowMs
 * @param {Function} onView    (order) => void
 * @param {Function} onSeeAll  () => void
 * @param {number}   limit     Cuántas tarjetas mostrar
 */
export const ScheduledOrdersPreview = ({ orders = [], loading = false, nowMs = Date.now(), onView, onSeeAll, limit = 3 }) => {
  const visible = orders.slice(0, limit);
  return (
    <section className="sched-preview" aria-labelledby="sched-preview-title">
      <header className="sched-preview__header">
        <h2 id="sched-preview-title" className="sched-preview__title">
          <CalendarDaysIcon />
          Pedidos Programados ({orders.length})
        </h2>
        {onSeeAll && (
          <button type="button" className="sched-preview__see-all" onClick={onSeeAll}>
            Ver todos <ChevronRightIcon />
          </button>
        )}
      </header>

      {loading && orders.length === 0 ? (
        <p className="sched-preview__empty">Cargando pedidos programados…</p>
      ) : visible.length === 0 ? (
        <p className="sched-preview__empty">No hay pedidos programados pendientes.</p>
      ) : (
        <div className="sched-preview__list">
          {visible.map((order) => (
            <ScheduledOrderCard key={order.id} order={order} nowMs={nowMs} onView={onView} />
          ))}
        </div>
      )}

      {orders.length > visible.length && onSeeAll && (
        <button type="button" className="sched-preview__more" onClick={onSeeAll}>
          + {orders.length - visible.length} programado{orders.length - visible.length === 1 ? '' : 's'} más en el calendario
        </button>
      )}
    </section>
  );
};

export default ScheduledOrdersPreview;
