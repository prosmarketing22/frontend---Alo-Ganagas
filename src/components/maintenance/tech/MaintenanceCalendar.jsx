import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CustomerAddress } from '../../common/CustomerIdentity';
import { maintenanceTechService } from '../../../services/maintenanceTechService';
import {
  DAY_LABELS, MONTHS, MONTHS_SHORT, addDays, dayOfDateStr, getLimaParts, relativeDayLabel
} from '../../../utils/businessHours';
import { MAINTENANCE_RESULTS, formatMoney, formatDateOnly } from '../../../utils/maintenanceLabels';
import { MtIcon } from './MtIcon';
import { MaintenanceServiceDetailModal } from './MaintenanceServiceDetailModal';
import '../../orders/OrdersCalendar.css';
import './MaintenanceCalendar.css';

/**
 * Calendario de mantenimiento (GERENTE / BASE): seguimientos y próximos mantenimientos
 * registrados por el técnico, visitas programadas y servicios realizados.
 * Misma línea gráfica que el calendario de pedidos (Mes / Semana + panel del día).
 */

const VIEWS = [
  { key: 'month', label: 'Mes' },
  { key: 'week', label: 'Semana' }
];
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_CHIPS = 3;
const STORAGE_KEY = 'maintenance-calendar:v1';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Tipos de evento: color, etiqueta y si se muestran por defecto
const KINDS = {
  FOLLOW_UP: { label: 'Seguimiento', short: 'Seguim.', icon: 'calendar' },
  NEXT_MAINTENANCE: { label: 'Próximo mantenimiento', short: 'Próximo', icon: 'wrench' },
  SCHEDULED: { label: 'Visita programada', short: 'Visita', icon: 'pin' },
  DONE: { label: 'Servicio realizado', short: 'Realizado', icon: 'check' }
};
const FILTERS = [
  { key: 'FOLLOW_UP', label: 'Seguimientos', tone: 'mfollow' },
  { key: 'NEXT_MAINTENANCE', label: 'Próximos mantenimientos', tone: 'mnext' },
  { key: 'SCHEDULED', label: 'Visitas programadas', tone: 'msched' },
  { key: 'DONE', label: 'Servicios realizados', tone: 'mdone' }
];

/** Tono visual de un evento (los seguimientos cambian según su estado) */
const toneOf = (e) => {
  if (e.kind === 'FOLLOW_UP') {
    if (e.follow_up_status === 'ATENDIDO') return 'mattended';
    return e.overdue ? 'moverdue' : 'mfollow';
  }
  if (e.kind === 'NEXT_MAINTENANCE') return 'mnext';
  if (e.kind === 'SCHEDULED') return e.overdue ? 'moverdue' : 'msched';
  return 'mdone';
};

// Color de la etiqueta de estado: en los servicios realizados manda el resultado
const RESULT_TONES = { OK: 'mattended', CON_DEFECTO: 'mfollow', INOPERATIVO: 'moverdue' };
const statusToneOf = (e) => (e.kind === 'DONE' ? RESULT_TONES[e.result] || 'mdone' : toneOf(e));

const statusLabel = (e) => {
  if (e.kind === 'FOLLOW_UP') {
    if (e.follow_up_status === 'ATENDIDO') return 'Seguimiento atendido';
    return e.overdue ? 'Seguimiento vencido' : 'Seguimiento pendiente';
  }
  if (e.kind === 'SCHEDULED') {
    if (e.schedule_status === 'EN_PROCESO') return 'Técnico en el domicilio';
    return e.overdue ? 'Visita atrasada' : 'Visita programada';
  }
  if (e.kind === 'NEXT_MAINTENANCE') return 'Próximo mantenimiento';
  return MAINTENANCE_RESULTS[e.result]?.label || 'Realizado';
};

// ---------- Fechas "YYYY-MM-DD" (hora de Lima) ----------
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
  if (view === 'week') {
    const from = mondayOf(cursor);
    return { from, to: addDays(from, 6) };
  }
  const last = addDays(shiftMonth(cursor, 1), -1);
  return { from: mondayOf(firstOfMonth(cursor)), to: addDays(mondayOf(last), 6) };
};
const capitalize = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
const dayLong = (d) => {
  const [, m, day] = splitDate(d);
  return `${DAY_LABELS[dayOfDateStr(d)]} ${day} de ${MONTHS[m - 1]}`;
};
const formatTitle = (view, cursor, range) => {
  const [y, m] = splitDate(cursor);
  if (view === 'month') return `${capitalize(MONTHS[m - 1])} ${y}`;
  const [, fm, fd] = splitDate(range.from);
  const [ty, tm, td] = splitDate(range.to);
  if (fm === tm) return `${fd} – ${td} de ${MONTHS[tm - 1]} ${ty}`;
  return `${fd} ${MONTHS_SHORT[fm - 1]} – ${td} ${MONTHS_SHORT[tm - 1]} ${ty}`;
};
const firstName = (name) => String(name || 'Cliente').trim().split(/\s+/)[0];
const shortTime = (t) => (t ? t.slice(0, 5) : '');

const loadStoredState = (today) => {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (stored && VIEWS.some((v) => v.key === stored.view) && DATE_RE.test(stored.cursor) && DATE_RE.test(stored.selected)) {
      return { hidden: [], ...stored };
    }
  } catch { /* estado inválido */ }
  return { view: 'month', cursor: today, selected: today, hidden: [] };
};

export const MaintenanceCalendar = ({ types = [], technicians = [], refreshKey = 0 }) => {
  const today = getLimaParts(Date.now()).dateStr;
  const [state, setState] = useState(() => loadStoredState(today));
  const { view, cursor, selected, hidden } = state;
  const range = useMemo(() => getRange(view, cursor), [view, cursor]);
  const [filters, setFilters] = useState({ technician_id: '', service_type_id: '' });
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [resolvingId, setResolvingId] = useState(null);
  const requestRef = useRef(0);
  const panelListRef = useRef(null);

  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* no crítico */ }
  }, [state]);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await maintenanceTechService.getCalendar({ from: range.from, to: range.to, ...filters });
      if (requestId !== requestRef.current) return;
      setEvents(response.data?.events || []);
    } catch (err) {
      if (requestId === requestRef.current) setError(err.message || 'No se pudo cargar el calendario');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [range.from, range.to, filters]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const visible = useMemo(() => events.filter((e) => !hidden.includes(e.kind)), [events, hidden]);
  const byDate = useMemo(() => {
    const map = new Map();
    visible.forEach((e) => {
      if (!map.has(e.date)) map.set(e.date, []);
      map.get(e.date).push(e);
    });
    return map;
  }, [visible]);

  const counts = useMemo(() => {
    const c = { FOLLOW_UP: 0, NEXT_MAINTENANCE: 0, SCHEDULED: 0, DONE: 0, overdue: 0 };
    events.forEach((e) => {
      c[e.kind] += 1;
      if (e.overdue) c.overdue += 1;
    });
    return c;
  }, [events]);

  // ---------- Navegación ----------
  const update = (patch) => setState((prev) => ({ ...prev, ...patch }));
  const step = (direction) => {
    const nextCursor = view === 'month' ? shiftMonth(cursor, direction) : addDays(cursor, 7 * direction);
    const r = getRange(view, nextCursor);
    const todayVisible = today >= r.from && today <= r.to && (view !== 'month' || today.slice(0, 7) === nextCursor.slice(0, 7));
    setHighlight(null);
    update({ cursor: nextCursor, selected: todayVisible ? today : (view === 'month' ? firstOfMonth(nextCursor) : mondayOf(nextCursor)) });
  };
  const goToday = () => { setHighlight(null); update({ cursor: today, selected: today }); };
  const selectDay = (d) => { setHighlight(null); update({ selected: d }); };
  const focusEvent = (d, key) => { update({ selected: d }); setHighlight(key); };
  const toggleKind = (kind) => update({ hidden: hidden.includes(kind) ? hidden.filter((k) => k !== kind) : [...hidden, kind] });

  useEffect(() => {
    if (!highlight || !panelListRef.current) return;
    panelListRef.current.querySelector(`[data-key="${highlight}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [highlight, selected]);

  const resolve = async (serviceId) => {
    setResolvingId(serviceId);
    try {
      await maintenanceTechService.resolveFollowUp(serviceId, 'Marcado como atendido desde el calendario');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setResolvingId(null);
    }
  };

  const chipText = (e) => `${KINDS[e.kind].short} · ${firstName(e.customer_name)}`;

  // ---------- Vistas ----------
  const renderMonth = () => {
    const month = cursor.slice(0, 7);
    return (
      <div className="ocal-month" role="grid" aria-label="Calendario mensual de mantenimientos">
        {WEEKDAYS.map((w) => <div key={w} className="ocal-month__weekday" role="columnheader">{w}</div>)}
        {listDays(range.from, range.to).map((d) => {
          const list = byDate.get(d) || [];
          const overdue = list.some((e) => e.overdue);
          const classes = [
            'ocal-day',
            d.slice(0, 7) !== month && 'ocal-day--outside',
            d < today && 'ocal-day--past',
            d === today && 'ocal-day--today',
            d === selected && 'ocal-day--selected'
          ].filter(Boolean).join(' ');
          return (
            <button key={d} type="button" className={classes} onClick={() => selectDay(d)} aria-pressed={d === selected}
              aria-label={`${dayLong(d)}: ${list.length} evento(s)`}>
              <span className="ocal-day__head">
                <span className="ocal-day__num">{Number(d.slice(8))}</span>
                {list.length > 0 && <span className={`ocal-day__count ${overdue ? 'mcal-count--overdue' : ''}`}>{list.length}</span>}
              </span>
              <span className="ocal-day__chips">
                {list.slice(0, MONTH_CHIPS).map((e) => (
                  <span key={e.key} className={`ocal-chip ocal-chip--${toneOf(e)}`} title={`${statusLabel(e)} · ${e.customer_name}`}>
                    {chipText(e)}
                  </span>
                ))}
                {list.length > MONTH_CHIPS && <span className="ocal-day__more">+{list.length - MONTH_CHIPS} más</span>}
              </span>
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
        const classes = [
          'ocal-week__col',
          d === selected && 'ocal-week__col--selected',
          d === today && 'ocal-week__col--today',
          d < today && 'ocal-week__col--past'
        ].filter(Boolean).join(' ');
        return (
          <section key={d} className={classes}>
            <button type="button" className="ocal-week__head" onClick={() => selectDay(d)} aria-pressed={d === selected}>
              <span className="ocal-week__dow">{WEEKDAYS[index]}</span>
              <span className="ocal-week__date">{Number(d.slice(8))}</span>
              {list.length > 0 && <span className="ocal-week__count">{list.length}</span>}
            </button>
            <div className="ocal-week__body">
              {list.length === 0 ? <span className="ocal-week__empty">Sin eventos</span> : list.map((e) => (
                <button key={e.key} type="button"
                  className={`ocal-card ocal-card--${toneOf(e)}${highlight === e.key ? ' ocal-card--active' : ''}`}
                  onClick={() => focusEvent(d, e.key)} title={`${statusLabel(e)} · ${e.customer_name}`}>
                  <span className="ocal-card__time">{KINDS[e.kind].short}{e.time_from ? ` · ${shortTime(e.time_from)}` : ''}</span>
                  <span className="ocal-card__name">{e.customer_name}</span>
                  <span className="ocal-card__items">{e.equipment_label || e.type_name}</span>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );

  // ---------- Panel del día ----------
  const renderPanel = () => {
    const list = byDate.get(selected) || [];
    const relative = relativeDayLabel(selected);
    const kindCounts = FILTERS.map((f) => ({ ...f, count: list.filter((e) => e.kind === f.key).length })).filter((f) => f.count > 0);
    return (
      <aside className="ocal-panel" aria-label={`Mantenimientos del ${dayLong(selected)}`}>
        <header className="ocal-panel__header">
          <div className="ocal-panel__title-row">
            <div className="ocal-panel__titles">
              <span className="ocal-panel__eyebrow">{relative ? `${relative} · Mantenimiento` : 'Mantenimiento'}</span>
              <h3 className="ocal-panel__title">{dayLong(selected)}</h3>
            </div>
          </div>
          <div className="ocal-panel__stats">
            <span className="ocal-panel__stat"><strong>{list.length}</strong> {list.length === 1 ? 'evento' : 'eventos'}</span>
          </div>
          {kindCounts.length > 0 && (
            <div className="ocal-panel__statuses">
              {kindCounts.map((k) => <span key={k.key} className={`ocal-status ocal-status--${k.tone}`}>{k.count} {k.label}</span>)}
            </div>
          )}
        </header>

        <div className="ocal-panel__list" ref={panelListRef}>
          {list.length === 0 ? (
            <div className="ocal-panel__empty">
              <span aria-hidden="true">🗓️</span>
              <p>No hay mantenimientos ni seguimientos para este día.</p>
            </div>
          ) : list.map((e) => {
            const tone = toneOf(e);
            return (
              <article key={e.key} data-key={e.key} className={`ocal-order ocal-order--${tone} mcal-event${highlight === e.key ? ' ocal-order--active' : ''}`}>
                <div className="ocal-order__time mcal-event__kind">
                  <span className="mcal-event__icon"><MtIcon name={KINDS[e.kind].icon} size={16} strokeWidth={2.4} /></span>
                  <span className="ocal-order__period">{KINDS[e.kind].short}</span>
                  {e.time_from && <span className="ocal-order__period">{shortTime(e.time_from)}</span>}
                </div>
                <div className="ocal-order__body">
                  <CustomerAddress address={e.customer_address} district={e.customer_district} size="sm" />
                  <div className="ocal-order__top">
                    <strong className="ocal-order__name">{e.customer_name}</strong>
                    <span className={`ocal-status ocal-status--${statusToneOf(e)}`}>{statusLabel(e)}</span>
                  </div>
                  <div className="ocal-order__meta">
                    <span><MtIcon name={e.type_icon || 'wrench'} size={13} /> {e.type_name}</span>
                    <span>{e.service_number || e.schedule_number}</span>
                    {e.customer_phone && <a href={`tel:${e.customer_phone}`} className="ocal-order__phone">📞 {e.customer_phone}</a>}
                  </div>
                  {e.equipment_label && <div className="ocal-order__line">🔥 {e.equipment_label}</div>}
                  {e.kind === 'FOLLOW_UP' && (
                    <div className="mcal-note mcal-note--follow">
                      <strong>{e.follow_up_reason || 'Seguimiento'}</strong>
                      {e.follow_up_pending_work && <span>{e.follow_up_pending_work}</span>}
                    </div>
                  )}
                  {e.kind === 'NEXT_MAINTENANCE' && (
                    <div className="mcal-note">Mantenimiento sugerido por el técnico en el servicio {e.service_number}.</div>
                  )}
                  {e.kind === 'SCHEDULED' && e.request_description && <div className="mcal-note">📝 {e.request_description}</div>}
                  {e.kind === 'DONE' && e.next_date && (
                    <div className="ocal-order__line">
                      {e.follow_up_required ? 'Seguimiento' : 'Próximo mantenimiento'}: <b>{formatDateOnly(e.next_date)}</b>
                    </div>
                  )}
                  <div className="ocal-order__foot">
                    {e.kind === 'DONE' ? <span className="ocal-order__total">{formatMoney(e.total_cost)}</span> : <span />}
                    <span className="ocal-order__deliverer">{e.technician_name ? `🔧 ${e.technician_name}` : 'Sin técnico'}</span>
                    <span className="ocal-order__actions">
                      {e.kind === 'FOLLOW_UP' && e.follow_up_status === 'PENDIENTE' && (
                        <button type="button" className="ocal-btn" disabled={resolvingId === e.service_id} onClick={() => resolve(e.service_id)}>
                          {resolvingId === e.service_id ? 'Guardando…' : 'Atendido'}
                        </button>
                      )}
                      {e.service_id && (
                        <button type="button" className="ocal-btn ocal-btn--primary" onClick={() => setDetailId(e.service_id)}>Ver servicio</button>
                      )}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </aside>
    );
  };

  return (
    <div className="ocal mcal">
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
              <button key={v.key} type="button" role="tab" aria-selected={view === v.key}
                className={`ocal__view-btn${view === v.key ? ' ocal__view-btn--active' : ''}`}
                onClick={() => update({ view: v.key, cursor: selected })}>
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mcal-filters">
          <div className="mcal-kinds" role="group" aria-label="Qué mostrar">
            {FILTERS.map((f) => (
              <button key={f.key} type="button"
                className={`mcal-kind mcal-kind--${f.tone} ${hidden.includes(f.key) ? 'is-off' : ''}`}
                onClick={() => toggleKind(f.key)} aria-pressed={!hidden.includes(f.key)}>
                <span className="mcal-kind__dot" />{f.label}<b>{counts[f.key]}</b>
              </button>
            ))}
            {counts.overdue > 0 && <span className="mcal-overdue">⚠ {counts.overdue} vencido(s)</span>}
          </div>
          <div className="mcal-selects">
            <select className="mth-select" value={filters.technician_id} onChange={(e) => setFilters((p) => ({ ...p, technician_id: e.target.value }))} aria-label="Técnico">
              <option value="">Todos los técnicos</option>
              {technicians.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
            </select>
            <select className="mth-select" value={filters.service_type_id} onChange={(e) => setFilters((p) => ({ ...p, service_type_id: e.target.value }))} aria-label="Tipo de servicio">
              <option value="">Todos los tipos</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        </div>

        <div className="ocal__legend">
          <span className="ocal__legend-item ocal__legend-item--moverdue">Vencido / atrasado</span>
          <span className="ocal__legend-item ocal__legend-item--mattended">Seguimiento atendido</span>
          <span className="ocal__legend-hint">{loading ? 'Actualizando…' : 'Toca un día para ver sus mantenimientos'}</span>
        </div>

        {error ? (
          <div className="ocal__error">
            <p>{error}</p>
            <button type="button" className="ocal-btn ocal-btn--primary" onClick={load}>Reintentar</button>
          </div>
        ) : (
          <div className={`ocal__body${loading ? ' ocal__body--loading' : ''}`}>
            {view === 'month' ? renderMonth() : renderWeek()}
          </div>
        )}
      </div>

      {renderPanel()}

      <MaintenanceServiceDetailModal serviceId={detailId} onClose={() => setDetailId(null)} onChanged={load} />
    </div>
  );
};

export default MaintenanceCalendar;
