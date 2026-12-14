import {
  buildTelUrl,
  describeScheduledAt,
  formatDateLong,
  formatPhoneDisplay,
  getLimaParts,
  isScheduledOrderLate,
  relativeDayLabel
} from '../../utils/businessHours';
import { CustomerAddress } from '../common/CustomerIdentity';
import { DeliveryOrigin } from './DeliveryOrderMeta';
import './ScheduledAgenda.css';

/**
 * Agenda de pedidos programados del repartidor: los que ya tiene asignados
 * y los disponibles para tomar, agrupados por día y ordenados por hora de
 * entrega, para organizar su ruta. Se actualiza en tiempo real desde la página.
 */

const ACTIVE_STATUSES = ['ASIGNADO', 'EN_CAMINO'];

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

const formatQuantity = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return value;
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
};

/**
 * Une "Mis Entregas" (asignados a mí) y "Pedidos Disponibles" con fecha programada.
 * @returns {{ items: Array, groups: Array, counts: { late, today, upcoming, total } }}
 */
export const buildScheduledAgenda = (myDeliveries = [], availableOrders = [], nowMs = Date.now()) => {
  const items = [
    ...myDeliveries
      .filter((d) => d.scheduled_at && ACTIVE_STATUSES.includes(d.order_status || d.status))
      .map((order) => ({ order, source: 'mine' })),
    ...availableOrders
      .filter((o) => o.scheduled_at)
      .map((order) => ({ order, source: 'available' }))
  ].sort((a, b) => new Date(a.order.scheduled_at) - new Date(b.order.scheduled_at));

  const today = getLimaParts(nowMs).dateStr;
  const counts = { late: 0, today: 0, upcoming: 0, total: items.length };
  const groups = [];
  const byKey = new Map();

  items.forEach((item) => {
    const scheduled = describeScheduledAt(item.order.scheduled_at, nowMs);
    const late = isScheduledOrderLate(item.order, nowMs);
    let key;
    let title;
    if (late) {
      counts.late += 1;
      key = 'late';
      title = 'Atrasados';
    } else {
      if (scheduled.dateStr === today) counts.today += 1;
      else counts.upcoming += 1;
      key = scheduled.dateStr;
      const relative = relativeDayLabel(scheduled.dateStr, nowMs);
      const long = capitalize(formatDateLong(scheduled.dateStr));
      title = relative ? `${relative} · ${long}` : long;
    }
    if (!byKey.has(key)) {
      const group = { key, title, late: key === 'late', items: [] };
      byKey.set(key, group);
      groups.push(group);
    }
    byKey.get(key).items.push({ ...item, scheduled, late });
  });

  // Los atrasados siempre primero
  groups.sort((a, b) => (a.late === b.late ? 0 : a.late ? -1 : 1));
  return { items, groups, counts };
};

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2z" />
  </svg>
);

const UserIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2.25c-3 0-9 1.5-9 4.5V21h18v-2.25c0-3-6-4.5-9-4.5z" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

const STATUS_LABELS = {
  available: { label: 'Disponible', tone: 'available' },
  ASIGNADO: { label: 'Asignado a ti', tone: 'assigned' },
  EN_CAMINO: { label: 'En camino', tone: 'transit' }
};

const AgendaCard = ({ item, onTake, onOpen, takingId }) => {
  const { order, source, scheduled, late } = item;
  const status = source === 'available'
    ? STATUS_LABELS.available
    : STATUS_LABELS[order.order_status || order.status] || STATUS_LABELS.ASIGNADO;
  const details = order.details || [];
  const telUrl = buildTelUrl(order.customer_phone);
  const isTaking = takingId === order.id;

  return (
    <article className={`agenda-card agenda-card--${status.tone}${late ? ' agenda-card--late' : ''}`}>
      <div className="agenda-card__when">
        <span className="agenda-card__time">{scheduled.timeLabel}</span>
        <span className="agenda-card__day">{scheduled.relative || scheduled.dayShort.split(' ')[0]} {scheduled.dayShort.split(' ')[1]}</span>
        {late && <span className="agenda-card__late">Atrasado</span>}
      </div>

      <div className="agenda-card__body">
        <div className="agenda-card__top">
          <span className={`agenda-card__status agenda-card__status--${status.tone}`}>{status.label}</span>
          <span className="agenda-card__number">{order.order_number}</span>
        </div>

        <CustomerAddress
          address={order.delivery_address}
          fallback="Sin dirección"
          size="lg"
          clamp={false}
          className="agenda-card__address"
        />
        {order.delivery_reference && (
          <p className="agenda-card__reference">Ref.: {order.delivery_reference}</p>
        )}

        <p className="agenda-card__line agenda-card__line--name">
          <UserIcon />
          <span>{order.customer_name || 'Cliente'}</span>
        </p>

        {order.customer_phone && (
          telUrl ? (
            <a className="agenda-card__line agenda-card__line--phone" href={telUrl}>
              <PhoneIcon />
              <span>{formatPhoneDisplay(order.customer_phone) || order.customer_phone}</span>
              <small>Llamar</small>
            </a>
          ) : (
            <p className="agenda-card__line">
              <PhoneIcon />
              <span>{order.customer_phone}</span>
            </p>
          )
        )}

        {details.length > 0 && (
          <ul className="agenda-card__products" aria-label="Productos">
            {details.map((detail, idx) => (
              <li key={detail.id || idx}>
                <span className="agenda-card__qty">{formatQuantity(detail.quantity)}×</span>
                <span>{detail.product_name}</span>
                {detail.includes_container && <span className="agenda-card__container">+ envase</span>}
              </li>
            ))}
          </ul>
        )}

        {order.notes && <p className="agenda-card__notes">📝 {order.notes}</p>}

        <DeliveryOrigin order={order} className="agenda-card__origin" />

        <div className="agenda-card__footer">
          <span className="agenda-card__total">S/ {parseFloat(order.total || 0).toFixed(2)}</span>
          {source === 'available' ? (
            <button
              type="button"
              className="agenda-card__btn agenda-card__btn--take"
              onClick={() => onTake(order.id)}
              disabled={isTaking || order.app_payment?.status === 'EN_VERIFICACION'}
              title={order.app_payment?.status === 'EN_VERIFICACION' ? 'Podrás tomarlo cuando Gerencia verifique el pago' : undefined}
            >
              {isTaking
                ? 'Asignando…'
                : order.app_payment?.status === 'EN_VERIFICACION' ? 'Pago en verificación' : 'Tomar este pedido'}
            </button>
          ) : (
            <button
              type="button"
              className="agenda-card__btn agenda-card__btn--open"
              onClick={() => onOpen(order.id)}
            >
              Ver en Mis Entregas
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

/**
 * Acceso visible a la agenda desde "Mis Entregas" (solo si hay programados).
 */
export const ScheduledAgendaShortcut = ({ counts, onOpen }) => {
  if (!counts?.total) return null;
  return (
    <button type="button" className="agenda-shortcut" onClick={onOpen}>
      <span className="agenda-shortcut__icon"><CalendarIcon /></span>
      <span className="agenda-shortcut__text">
        <strong>{counts.total} pedido{counts.total === 1 ? '' : 's'} programado{counts.total === 1 ? '' : 's'}</strong>
        <span>
          {counts.late > 0 && <span className="agenda-shortcut__late">{counts.late} atrasado{counts.late === 1 ? '' : 's'} · </span>}
          {counts.today} para hoy · {counts.upcoming} próximos días
        </span>
      </span>
      <span className="agenda-shortcut__cta">Ver agenda ›</span>
    </button>
  );
};

/**
 * @param {object}   agenda    Resultado de buildScheduledAgenda
 * @param {Function} onTake    (orderId) => void — autoasignarse un disponible
 * @param {Function} onOpen    (orderId) => void — ir a la tarjeta en "Mis Entregas"
 * @param {number}   takingId  Pedido que se está asignando
 */
export const ScheduledAgenda = ({ agenda, onTake, onOpen, takingId }) => {
  const { groups, counts } = agenda;
  return (
    <section className="agenda" aria-labelledby="agenda-title">
      <header className="agenda__header">
        <div className="agenda__title-wrap">
          <span className="agenda__icon"><CalendarIcon /></span>
          <div>
            <h2 id="agenda-title" className="agenda__title">Pedidos Programados</h2>
            <p className="agenda__subtitle">Organiza tus entregas por fecha y hora</p>
          </div>
        </div>
        <div className="agenda__counts">
          {counts.late > 0 && (
            <span className="agenda__count agenda__count--late"><strong>{counts.late}</strong> atrasado{counts.late === 1 ? '' : 's'}</span>
          )}
          <span className="agenda__count agenda__count--today"><strong>{counts.today}</strong> para hoy</span>
          <span className="agenda__count agenda__count--upcoming"><strong>{counts.upcoming}</strong> próximos días</span>
        </div>
      </header>

      {groups.length === 0 ? (
        <div className="agenda__empty">
          <span aria-hidden="true">🗓️</span>
          <p>No hay pedidos programados por ahora.</p>
          <small>Cuando Gerencia, Base o un cliente programen un pedido, aparecerá aquí automáticamente.</small>
        </div>
      ) : (
        groups.map((group) => (
          <div key={group.key} className={`agenda__group${group.late ? ' agenda__group--late' : ''}`}>
            <h3 className="agenda__group-title">
              {group.late ? '⏰' : '📅'} {group.title}
              <span className="agenda__group-count">{group.items.length}</span>
            </h3>
            <div className="agenda__list">
              {group.items.map((item) => (
                <AgendaCard
                  key={`${item.source}-${item.order.id}`}
                  item={item}
                  onTake={onTake}
                  onOpen={onOpen}
                  takingId={takingId}
                />
              ))}
            </div>
          </div>
        ))
      )}
    </section>
  );
};

export default ScheduledAgenda;
