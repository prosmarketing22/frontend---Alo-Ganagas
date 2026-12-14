import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import orderService from '../../services/orderService';
import { useCustomerService } from '../../hooks/useCustomerService';
import {
  DAY_LABELS,
  MONTHS,
  MONTHS_SHORT,
  addDays,
  dayOfDateStr,
  formatTimeLabel,
  getDayConfig,
  getLimaParts,
  isoToLimaSchedule,
  relativeDayLabel,
  timeToMinutes
} from '../../utils/businessHours';
import { isScheduledOrderLate } from './OrdersTable';
import { CustomerAddress } from '../common/CustomerIdentity';
import { OrderOriginBadge } from '../common/OrderOriginBadge';
import { formatDate, formatTime12 } from '../../utils/formatters';
import { blocksDelivererAssignment, APP_PAYMENT_ASSIGN_BLOCK } from '../../utils/appPaymentLabels';
import './OrdersCalendar.css';

/**
 * Calendario de pedidos programados (GERENTE / BASE).
 * Vistas Mes / Semana / Día; al elegir un día, el panel derecho muestra
 * sus pedidos con todo lo necesario para despacharlos.
 */

const VIEWS = [
  { key: 'month', label: 'Mes' },
  { key: 'week', label: 'Semana' },
  { key: 'day', label: 'Día' }
];

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const STATUS = {
  PENDIENTE: { label: 'Pendiente', tone: 'pending' },
  CONFIRMADO: { label: 'Confirmado', tone: 'confirmed' },
  ASIGNADO: { label: 'Asignado', tone: 'assigned' },
  EN_CAMINO: { label: 'En camino', tone: 'transit' },
  ENTREGADO: { label: 'Entregado', tone: 'delivered' },
  CANCELADO: { label: 'Cancelado', tone: 'cancelled' }
};

const LEGEND = ['CONFIRMADO', 'ASIGNADO', 'EN_CAMINO', 'ENTREGADO', 'CANCELADO'];
const OPEN_STATUSES = ['PENDIENTE', 'CONFIRMADO', 'ASIGNADO', 'EN_CAMINO'];
const STORAGE_KEY = 'orders-calendar:v1';
const MONTH_CHIPS = 3;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// ------------------------------------------------------------
// Fechas "YYYY-MM-DD" (hora de Lima)
// ------------------------------------------------------------
const pad2 = (n) => String(n).padStart(2, '0');
const splitDate = (d) => d.split('-').map(Number);
const mondayOf = (d) => addDays(d, -((dayOfDateStr(d) + 6) % 7));
const firstOfMonth = (d) => `${d.slice(0, 7)}-01`;
const shiftMonth = (d, n) => {
  const [y, m] = splitDate(d);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-01`;
};
const listDays = (from, to) => {
  const days = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  return days;
};

const getRange = (view, cursor) => {
  if (view === 'day') return { from: cursor, to: cursor };
  if (view === 'week') {
    const from = mondayOf(cursor);
    return { from, to: addDays(from, 6) };
  }
  const last = addDays(shiftMonth(cursor, 1), -1);
  return { from: mondayOf(firstOfMonth(cursor)), to: addDays(mondayOf(last), 6) };
};

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

/** "Jueves 26 de noviembre" */
const dayLong = (d) => {
  const [, m, day] = splitDate(d);
  return `${DAY_LABELS[dayOfDateStr(d)]} ${day} de ${MONTHS[m - 1]}`;
};

const formatTitle = (view, cursor, range) => {
  const [y, m] = splitDate(cursor);
  if (view === 'month') return `${capitalize(MONTHS[m - 1])} ${y}`;
  if (view === 'day') return `${dayLong(cursor)} de ${y}`;
  const [fy, fm, fd] = splitDate(range.from);
  const [ty, tm, td] = splitDate(range.to);
  if (fm === tm) return `${fd} – ${td} de ${MONTHS[tm - 1]} ${ty}`;
  if (fy === ty) return `${fd} ${MONTHS_SHORT[fm - 1]} – ${td} ${MONTHS_SHORT[tm - 1]} ${ty}`;
  return `${fd} ${MONTHS_SHORT[fm - 1]} ${fy} – ${td} ${MONTHS_SHORT[tm - 1]} ${ty}`;
};

// ------------------------------------------------------------
// Formatos
// ------------------------------------------------------------
/** "14:30" -> "2:30 pm" (chips compactos) */
const compactTime = (time) => {
  const [h, m] = time.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${h < 12 ? 'am' : 'pm'}`;
};

const hourLabel = (h) => {
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

/** "Ana María Rodríguez" -> "Ana" (chips del mes: el detalle completo está en el panel) */
const firstName = (name) => String(name || 'Cliente').trim().split(/\s+/)[0];

/** "7:30 a. m." -> ["7:30", "a. m."] para mostrar la hora apilada en el panel */
const splitTimeLabel = (time) => {
  const label = formatTimeLabel(time);
  const space = label.indexOf(' ');
  return space > 0 ? [label.slice(0, space), label.slice(space + 1)] : [label, ''];
};

const money = (value) => `S/ ${Number(value || 0).toFixed(2)}`;
const qty = (value) => {
  const n = Number(value || 0);
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
};
const itemsSummary = (items) => (items || []).map((i) => `${qty(i.quantity)}× ${i.name}`).join(', ');
const toneOf = (order) => STATUS[order.order_status]?.tone || 'pending';

const loadStoredState = (today) => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (stored && VIEWS.some((v) => v.key === stored.view) && DATE_RE.test(stored.cursor) && DATE_RE.test(stored.selected)) {
      return stored;
    }
  } catch {
    // estado guardado inválido: usar el predeterminado
  }
  return { view: 'month', cursor: today, selected: today };
};

export const OrdersCalendar = ({ refreshKey = 0, onView, onAssign }) => {
  const { settings } = useCustomerService();
  const today = getLimaParts(Date.now()).dateStr;
  const [state, setState] = useState(() => loadStoredState(today));
  const { view, cursor, selected } = state;
  const range = useMemo(() => getRange(view, cursor), [view, cursor]);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const requestRef = useRef(0);
  const panelListRef = useRef(null);

  // Recordar vista y día al ir al detalle de un pedido y volver
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // sin almacenamiento disponible: no es crítico
    }
  }, [state]);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await orderService.getCalendar(range.from, range.to);
      if (requestId !== requestRef.current) return;
      setOrders(result?.data || []);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err.message || 'No se pudo cargar el calendario');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [range.from, range.to]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  // Pedidos agrupados por fecha de entrega (Lima), ya ordenados por hora
  const byDate = useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      const schedule = isoToLimaSchedule(order.scheduled_at);
      if (!schedule) return;
      const entry = { ...order, _time: schedule.time };
      if (!map.has(schedule.dateStr)) map.set(schedule.dateStr, []);
      map.get(schedule.dateStr).push(entry);
    });
    return map;
  }, [orders]);

  const isClosedDay = (d) => {
    if (!settings?.schedule) return false;
    const conf = getDayConfig(settings.schedule, dayOfDateStr(d));
    return !(conf && conf.is_open);
  };

  // ---------------- Navegación ----------------
  const update = (patch) => setState((prev) => ({ ...prev, ...patch }));

  const defaultSelection = (nextView, nextCursor) => {
    const r = getRange(nextView, nextCursor);
    const todayVisible = today >= r.from && today <= r.to &&
      (nextView !== 'month' || today.slice(0, 7) === nextCursor.slice(0, 7));
    if (todayVisible) return today;
    if (nextView === 'month') return firstOfMonth(nextCursor);
    if (nextView === 'week') return mondayOf(nextCursor);
    return nextCursor;
  };

  const step = (direction) => {
    const nextCursor = view === 'month'
      ? shiftMonth(cursor, direction)
      : addDays(cursor, view === 'week' ? 7 * direction : direction);
    setHighlightId(null);
    update({ cursor: nextCursor, selected: view === 'day' ? nextCursor : defaultSelection(view, nextCursor) });
  };

  const goToday = () => {
    setHighlightId(null);
    update({ cursor: today, selected: today });
  };

  const changeView = (nextView) => update({ view: nextView, cursor: selected });

  const selectDay = (d) => {
    setHighlightId(null);
    update({ selected: d });
  };

  const openDay = (d) => update({ view: 'day', cursor: d, selected: d });

  const focusOrder = (d, orderId) => {
    update({ selected: d });
    setHighlightId(orderId);
  };

  // Llevar a la vista la tarjeta del pedido elegido en el calendario
  useEffect(() => {
    if (!highlightId || !panelListRef.current) return;
    const card = panelListRef.current.querySelector(`[data-order-id="${highlightId}"]`);
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [highlightId, selected]);

  // ---------------- Vistas ----------------
  const renderMonth = () => {
    const month = cursor.slice(0, 7);
    return (
      <div className="ocal-month" role="grid" aria-label="Calendario mensual">
        {WEEKDAYS.map((w) => (
          <div key={w} className="ocal-month__weekday" role="columnheader">{w}</div>
        ))}
        {listDays(range.from, range.to).map((d) => {
          const list = byDate.get(d) || [];
          const active = list.filter((o) => o.order_status !== 'CANCELADO');
          const closed = isClosedDay(d);
          const classes = [
            'ocal-day',
            d.slice(0, 7) !== month && 'ocal-day--outside',
            d < today && 'ocal-day--past',
            d === today && 'ocal-day--today',
            d === selected && 'ocal-day--selected',
            closed && 'ocal-day--closed'
          ].filter(Boolean).join(' ');
          return (
            <button
              key={d}
              type="button"
              className={classes}
              onClick={() => selectDay(d)}
              onDoubleClick={() => openDay(d)}
              aria-pressed={d === selected}
              aria-label={`${dayLong(d)}: ${active.length} ${active.length === 1 ? 'pedido' : 'pedidos'}${closed ? ', cerrado' : ''}`}
            >
              <span className="ocal-day__head">
                <span className="ocal-day__num">{Number(d.slice(8))}</span>
                {active.length > 0 && <span className="ocal-day__count">{active.length}</span>}
              </span>
              <span className="ocal-day__chips">
                {list.slice(0, MONTH_CHIPS).map((o) => (
                  <span key={o.id} className={`ocal-chip ocal-chip--${toneOf(o)}`} title={`${compactTime(o._time)} · ${o.customer_name}`}>
                    <b>{compactTime(o._time)}</b> {firstName(o.customer_name)}
                  </span>
                ))}
                {list.length > MONTH_CHIPS && (
                  <span className="ocal-day__more">+{list.length - MONTH_CHIPS} más</span>
                )}
              </span>
              {closed && list.length === 0 && <span className="ocal-day__closed">Cerrado</span>}
            </button>
          );
        })}
      </div>
    );
  };

  const renderWeek = () => (
    <div className="ocal-week">
      {listDays(range.from, range.to).map((d, index) => {
        const list = byDate.get(d) || [];
        const active = list.filter((o) => o.order_status !== 'CANCELADO');
        const classes = [
          'ocal-week__col',
          d === selected && 'ocal-week__col--selected',
          d === today && 'ocal-week__col--today',
          d < today && 'ocal-week__col--past'
        ].filter(Boolean).join(' ');
        return (
          <section key={d} className={classes}>
            <button
              type="button"
              className="ocal-week__head"
              onClick={() => selectDay(d)}
              onDoubleClick={() => openDay(d)}
              aria-pressed={d === selected}
            >
              <span className="ocal-week__dow">{WEEKDAYS[index]}</span>
              <span className="ocal-week__date">{Number(d.slice(8))}</span>
              {active.length > 0 && <span className="ocal-week__count">{active.length}</span>}
            </button>
            <div className="ocal-week__body">
              {list.length === 0 ? (
                <span className="ocal-week__empty">{isClosedDay(d) ? 'Cerrado' : 'Sin pedidos'}</span>
              ) : (
                list.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`ocal-card ocal-card--${toneOf(o)}${highlightId === o.id ? ' ocal-card--active' : ''}`}
                    onClick={() => focusOrder(d, o.id)}
                    title={`${o.customer_name} · ${itemsSummary(o.items)}`}
                  >
                    <span className="ocal-card__time">{compactTime(o._time)}</span>
                    <span className="ocal-card__name">{o.customer_name}</span>
                    {o.items?.length > 0 && <span className="ocal-card__items">{itemsSummary(o.items)}</span>}
                  </button>
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );

  const renderDay = () => {
    const list = byDate.get(cursor) || [];
    const conf = getDayConfig(settings?.schedule, dayOfDateStr(cursor));
    const open = Boolean(conf?.is_open);
    let startHour = open ? Math.floor(timeToMinutes(conf.open_time) / 60) : 7;
    let endHour = open ? Math.ceil(timeToMinutes(conf.close_time) / 60) - 1 : 20;
    list.forEach((o) => {
      const h = Math.floor(timeToMinutes(o._time) / 60);
      startHour = Math.min(startHour, h);
      endHour = Math.max(endHour, h);
    });
    const nowParts = getLimaParts(Date.now());
    const currentHour = cursor === nowParts.dateStr ? Math.floor(nowParts.minutes / 60) : null;
    const hours = [];
    for (let h = startHour; h <= endHour; h++) hours.push(h);

    return (
      <div className="ocal-dayview">
        {settings && !open && (
          <p className="ocal-dayview__closed">Día cerrado según el horario de atención.</p>
        )}
        {hours.map((h) => {
          const inHour = list.filter((o) => Math.floor(timeToMinutes(o._time) / 60) === h);
          return (
            <div key={h} className={`ocal-hour${h === currentHour ? ' ocal-hour--now' : ''}`}>
              <span className="ocal-hour__label">{hourLabel(h)}</span>
              <div className="ocal-hour__slots">
                {inHour.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className={`ocal-card ocal-card--${toneOf(o)} ocal-card--wide${highlightId === o.id ? ' ocal-card--active' : ''}`}
                    onClick={() => focusOrder(cursor, o.id)}
                  >
                    <span className="ocal-card__time">{formatTimeLabel(o._time)}</span>
                    <span className="ocal-card__name">{o.customer_name}</span>
                    {o.items?.length > 0 && <span className="ocal-card__items">{itemsSummary(o.items)}</span>}
                    <span className="ocal-card__status">{STATUS[o.order_status]?.label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // ---------------- Panel del día ----------------
  const renderPanel = () => {
    const dayOrders = byDate.get(selected) || [];
    const active = dayOrders.filter((o) => o.order_status !== 'CANCELADO');
    const total = active.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const statusCounts = LEGEND
      .map((key) => ({ key, count: dayOrders.filter((o) => o.order_status === key).length }))
      .filter((s) => s.count > 0);
    // Productos que faltan entregar ese día (para preparar la carga)
    const toDeliver = new Map();
    dayOrders
      .filter((o) => OPEN_STATUSES.includes(o.order_status))
      .forEach((o) => (o.items || []).forEach((item) => {
        toDeliver.set(item.name, (toDeliver.get(item.name) || 0) + Number(item.quantity || 0));
      }));
    const relative = relativeDayLabel(selected);
    const nowMs = Date.now();

    return (
      <aside className="ocal-panel" aria-label={`Pedidos del ${dayLong(selected)}`}>
        <header className="ocal-panel__header">
          <div className="ocal-panel__title-row">
            <div className="ocal-panel__titles">
              <span className="ocal-panel__eyebrow">{relative ? `${relative} · Pedidos programados` : 'Pedidos programados'}</span>
              <h3 className="ocal-panel__title">{dayLong(selected)}</h3>
            </div>
            {view !== 'day' && (
              <button type="button" className="ocal-panel__day-btn" onClick={() => openDay(selected)}>
                Ver día
              </button>
            )}
          </div>

          <div className="ocal-panel__stats">
            <span className="ocal-panel__stat">
              <strong>{active.length}</strong> {active.length === 1 ? 'pedido' : 'pedidos'}
            </span>
            <span className="ocal-panel__stat"><strong>{money(total)}</strong></span>
            {isClosedDay(selected) && <span className="ocal-panel__closed">Día cerrado</span>}
          </div>

          {statusCounts.length > 0 && (
            <div className="ocal-panel__statuses">
              {statusCounts.map((s) => (
                <span key={s.key} className={`ocal-status ocal-status--${STATUS[s.key].tone}`}>
                  {s.count} {STATUS[s.key].label}
                </span>
              ))}
            </div>
          )}

          {toDeliver.size > 0 && (
            <div className="ocal-panel__prepare">
              <span className="ocal-panel__prepare-label">Por entregar</span>
              <div className="ocal-panel__prepare-items">
                {[...toDeliver.entries()].map(([name, amount]) => (
                  <span key={name} className="ocal-panel__prepare-item">
                    <b>{qty(amount)}×</b> {name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </header>

        <div className="ocal-panel__list" ref={panelListRef}>
          {dayOrders.length === 0 ? (
            <div className="ocal-panel__empty">
              <span aria-hidden="true">📭</span>
              <p>No hay pedidos programados para este día.</p>
            </div>
          ) : (
            dayOrders.map((o) => {
              const tone = toneOf(o);
              const late = isScheduledOrderLate(o, nowMs);
              const canAssign = onAssign && ['CONFIRMADO', 'ASIGNADO'].includes(o.order_status);
              const [clock, period] = splitTimeLabel(o._time);
              return (
                <article
                  key={o.id}
                  data-order-id={o.id}
                  className={`ocal-order ocal-order--${tone}${highlightId === o.id ? ' ocal-order--active' : ''}`}
                >
                  <div className="ocal-order__time">
                    <span className="ocal-order__clock">{clock}</span>
                    {period && <span className="ocal-order__period">{period}</span>}
                    {late && <span className="ocal-order__late">Atrasado</span>}
                  </div>
                  <div className="ocal-order__body">
                    <CustomerAddress address={o.delivery_address} size="sm" />
                    <div className="ocal-order__top">
                      <strong className="ocal-order__name">{o.customer_name || 'Cliente'}</strong>
                      <span className={`ocal-status ocal-status--${tone}`}>{STATUS[o.order_status]?.label || o.order_status}</span>
                    </div>
                    <div className="ocal-order__meta">
                      <span>{o.order_number}</span>
                      {o.customer_phone && (
                        <a href={`tel:${o.customer_phone}`} className="ocal-order__phone">📞 {o.customer_phone}</a>
                      )}
                    </div>
                    <div className="ocal-order__origin">
                      <OrderOriginBadge
                        origin={o.order_origin}
                        createdByName={o.created_by_name}
                        size="sm"
                        layout="inline"
                      />
                      {(o.created_at || o.order_datetime) && (
                        <span className="ocal-order__created" title="Fecha y hora de creación del pedido">
                          Creado: {formatDate(o.created_at || o.order_datetime)} · {formatTime12(o.created_at || o.order_datetime)}
                        </span>
                      )}
                    </div>
                    {o.delivery_reference && (
                      <div className="ocal-order__line ocal-order__ref">Ref: {o.delivery_reference}</div>
                    )}
                    {o.items?.length > 0 && <div className="ocal-order__line ocal-order__items">🛢️ {itemsSummary(o.items)}</div>}
                    {o.notes && <div className="ocal-order__notes" title={o.notes}>📝 {o.notes}</div>}
                    <div className="ocal-order__foot">
                      <span className="ocal-order__total">{money(o.total)}</span>
                      <span className="ocal-order__deliverer">
                        {o.deliverer_name ? `🚚 ${o.deliverer_name}` : 'Sin repartidor'}
                      </span>
                      <span className="ocal-order__actions">
                        {canAssign && (
                          <button
                            type="button"
                            className="ocal-btn ocal-btn--primary"
                            onClick={() => onAssign(o)}
                            disabled={blocksDelivererAssignment(o)}
                            title={blocksDelivererAssignment(o) ? APP_PAYMENT_ASSIGN_BLOCK : undefined}
                          >
                            {blocksDelivererAssignment(o) ? 'Pago por verificar' : o.deliverer_id ? 'Reasignar' : 'Asignar'}
                          </button>
                        )}
                        {onView && (
                          <button type="button" className="ocal-btn" onClick={() => onView(o)}>Ver</button>
                        )}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </aside>
    );
  };

  return (
    <div className="ocal">
      <div className="ocal__main">
        <div className="ocal__toolbar">
          <div className="ocal__nav">
            <button type="button" className="ocal__nav-btn" onClick={() => step(-1)} aria-label="Anterior">‹</button>
            <button type="button" className="ocal__today-btn" onClick={goToday}>Hoy</button>
            <button type="button" className="ocal__nav-btn" onClick={() => step(1)} aria-label="Siguiente">›</button>
          </div>
          <h2 className="ocal__title">{formatTitle(view, cursor, range)}</h2>
          <div className="ocal__views" role="tablist" aria-label="Vista del calendario">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                className={`ocal__view-btn${view === v.key ? ' ocal__view-btn--active' : ''}`}
                onClick={() => changeView(v.key)}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ocal__legend">
          {LEGEND.map((key) => (
            <span key={key} className={`ocal__legend-item ocal__legend-item--${STATUS[key].tone}`}>{STATUS[key].label}</span>
          ))}
          <span className="ocal__legend-hint">
            {loading ? 'Actualizando…' : view === 'day' ? 'Toca un pedido para ver su detalle' : 'Toca un día para ver sus pedidos · doble clic abre el día'}
          </span>
        </div>

        {error ? (
          <div className="ocal__error">
            <p>{error}</p>
            <button type="button" className="ocal-btn ocal-btn--primary" onClick={load}>Reintentar</button>
          </div>
        ) : (
          <div className={`ocal__body${loading ? ' ocal__body--loading' : ''}`}>
            {view === 'month' && renderMonth()}
            {view === 'week' && renderWeek()}
            {view === 'day' && renderDay()}
          </div>
        )}
      </div>

      {renderPanel()}
    </div>
  );
};

export default OrdersCalendar;
