import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { UiIcon } from '../../components/ui';
import { StoveIcon, ToolsIcon, SprayIcon } from '../../components/homeServices/HomeServiceIcons';
import { homeServiceService } from '../../services/homeServiceService';
import { useSocket } from '../../features/socket/SocketContext';
import {
  apiErrorCode,
  apiErrorMessage,
  formatClock,
  formatDateTime,
  formatDay,
  formatDuration,
  formatSoles,
  fullAddress,
  kindLabel,
  serviceWhen,
  slotShort,
  statusLabel,
  statusTone,
  workText
} from '../../utils/homeServiceLabels';
import './RepartidorServicios.css';

const TABS = [
  { value: 'available', label: 'Disponibles' },
  { value: 'active', label: 'Mis servicios' },
  { value: 'history', label: 'Historial' }
];

const CONFLICT = {
  OCUPADO: { tone: 'red', text: 'Se cruza con otro trabajo tuyo' },
  POSIBLE_CRUCE: { tone: 'amber', text: 'Revisa tu agenda: tienes un trabajo sin hora ese día' }
};

export const KindIcon = ({ kind, size = 18 }) => (kind === 'LAVADO_COCINA'
  ? <SprayIcon size={size} strokeWidth={2.2} />
  : <ToolsIcon size={size} strokeWidth={2.2} />);

/** Fecha y hora del servicio para listas */
const dateText = (r) => formatDay(r.scheduled_date || r.preferred_date);
const timeText = (r) => {
  if (r.scheduled_time) return formatClock(r.scheduled_time);
  return slotShort(r.scheduled_slot_label || r.preferred_slot_label) || 'Por coordinar';
};

/**
 * Servicios del repartidor:
 * - Disponibles: publicados por la oficina para los habilitados; el primero que acepta se lo queda.
 * - Mis servicios: los asignados o aceptados que están en curso.
 * - Historial: finalizados y cancelados.
 */
export const RepartidorServiciosPage = () => {
  const navigate = useNavigate();
  const { socket } = useSocket() || {};
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some((t) => t.value === searchParams.get('tab')) ? searchParams.get('tab') : null;
  const [scope, setScope] = useState(initialTab || 'available');
  const [items, setItems] = useState(null);
  const [enabledKinds, setEnabledKinds] = useState(null);
  const [counters, setCounters] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [accepting, setAccepting] = useState(null);

  const loadCounters = useCallback(() => {
    homeServiceService.getWorkerCounters().then((r) => setCounters(r.data)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      const response = await homeServiceService.getWorkerRequests(scope);
      setItems(response.data || []);
      if (scope === 'available') setEnabledKinds(response.enabled_kinds || []);
      setError(null);
    } catch (err) {
      setError(apiErrorMessage(err, 'No se pudieron cargar los servicios'));
    }
  }, [scope]);

  useEffect(() => { setItems(null); load(); }, [load]);
  useEffect(() => { loadCounters(); }, [loadCounters]);

  // Sin pestaña en la URL: si no hay disponibles pero sí servicios suyos, abre «Mis servicios»
  useEffect(() => {
    if (initialTab || !counters) return;
    if (counters.available_total === 0 && counters.mine > 0) setScope('active');
  }, [counters, initialTab]);

  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const onChanged = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { load(); loadCounters(); }, 300);
    };
    socket.on('home_service_changed', onChanged);
    return () => {
      clearTimeout(timer);
      socket.off('home_service_changed', onChanged);
    };
  }, [socket, load, loadCounters]);

  const changeScope = (value) => {
    setScope(value);
    setNotice(null);
    const next = new URLSearchParams(searchParams);
    next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  const accept = async (service) => {
    setAccepting(service.id);
    setError(null);
    setNotice(null);
    try {
      await homeServiceService.acceptService(service.id);
      navigate(`/repartidor/servicios/${service.id}`, { state: { notice: '¡Servicio aceptado! Ya está en Mis servicios.' } });
    } catch (err) {
      const code = apiErrorCode(err);
      setError(apiErrorMessage(err, 'No se pudo aceptar el servicio'));
      if (code === 'TAKEN' || code === 'NOT_AVAILABLE') load();
    } finally {
      setAccepting(null);
      loadCounters();
    }
  };

  const tabCount = (value) => {
    if (!counters) return null;
    if (value === 'available') return counters.available_total;
    if (value === 'active') return counters.mine;
    return null;
  };

  return (
    <div className="hsw-page">
      <div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate('/repartidor')}>
          <UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Volver al panel
        </button>
        <header className="hsw-header">
          <span className="hsw-header__icon"><StoveIcon size={26} strokeWidth={2} /></span>
          <div>
            <h1>Servicios</h1>
            <p>Mantenimiento y reparación · Lavado de cocina a domicilio.</p>
          </div>
        </header>

        <div className="hsw-tabs hsw-tabs--3" role="tablist">
          {TABS.map((t) => {
            const count = tabCount(t.value);
            return (
              <button key={t.value} type="button" role="tab" aria-selected={scope === t.value} className={scope === t.value ? 'is-active' : ''} onClick={() => changeScope(t.value)}>
                {t.label}{count !== null ? ` (${count})` : ''}
                {t.value === 'active' && counters?.mine > 0 && scope !== 'active' && <span className="hsw-tab-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {notice && <div className="hsw-alert hsw-alert--ok">✓ {notice}</div>}
        {error && <div className="hsw-alert">⚠️ {error}</div>}

        {!items ? (
          <div className="hsw-loading"><span className="hsw-spinner" /> Cargando…</div>
        ) : scope === 'available' && enabledKinds && enabledKinds.length === 0 ? (
          <div className="hsw-empty">
            <ToolsIcon size={40} />
            <p>Aún no estás habilitado para atender servicios. Si te capacitaron, pide a Gerencia que te habilite.</p>
          </div>
        ) : items.length === 0 ? (
          <div className="hsw-empty">
            <StoveIcon size={40} />
            <p>
              {scope === 'available' && 'No hay servicios disponibles por ahora. Te avisaremos cuando la oficina publique uno.'}
              {scope === 'active' && 'No tienes servicios en curso.'}
              {scope === 'history' && 'Aún no tienes servicios finalizados.'}
            </p>
          </div>
        ) : scope === 'available' ? (
          <div className="hsw-list">
            {items.map((r) => {
              const conflict = CONFLICT[r.conflict?.status];
              return (
                <article key={r.id} className={`hsw-offer hsw-offer--${r.service_kind === 'LAVADO_COCINA' ? 'cleaning' : 'maintenance'}`}>
                  <header className="hsw-offer__head">
                    <span className="hsw-offer__kind"><KindIcon kind={r.service_kind} /> {kindLabel(r.service_kind)}</span>
                    <span className="hsw-offer__code">#{r.code}</span>
                  </header>
                  <button type="button" className="hsw-offer__body" onClick={() => navigate(`/repartidor/servicios/${r.id}`)}>
                    <dl className="hsw-offer__facts">
                      <div><dt><UiIcon name="user" size={15} /></dt><dd><span>Cliente:</span> {r.customer_name}</dd></div>
                      <div><dt><UiIcon name="pin" size={15} /></dt><dd><span>Zona:</span> {r.service_zone || r.district || '—'}</dd></div>
                      <div><dt><UiIcon name="calendar" size={15} /></dt><dd><span>Fecha:</span> {dateText(r)}</dd></div>
                      <div><dt><UiIcon name="clock" size={15} /></dt><dd><span>Hora:</span> {timeText(r)}{r.estimated_minutes ? ` · ${formatDuration(r.estimated_minutes)}` : ''}</dd></div>
                    </dl>
                    <p className="hsw-offer__work"><strong>{workText(r)}</strong>{r.work_description ? ` — ${r.work_description}` : ''}</p>
                    <UiIcon name="chevronRight" size={18} className="hsw-offer__chevron" />
                  </button>
                  {conflict && <p className={`hsw-offer__conflict hsw-tone--${conflict.tone}`}>⚠️ {conflict.text}{r.conflict.items?.[0] ? `: ${r.conflict.items[0].label} (${r.conflict.items[0].when})` : ''}</p>}
                  <div className="hsw-offer__actions">
                    <button type="button" className="hsw-btn hsw-btn--soft" onClick={() => navigate(`/repartidor/servicios/${r.id}`)}>Ver detalles</button>
                    <button
                      type="button"
                      className="hsw-btn hsw-btn--accept"
                      disabled={Boolean(accepting) || r.conflict?.status === 'OCUPADO'}
                      onClick={() => accept(r)}
                    >
                      {accepting === r.id ? <span className="hsw-spinner hsw-spinner--light" /> : <UiIcon name="checkCircle" size={18} />} Aceptar servicio
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="hsw-list">
            {items.map((r) => (
              <button key={r.id} type="button" className={`hsw-item hsw-item--${statusTone(r.status)}`} onClick={() => navigate(`/repartidor/servicios/${r.id}`)}>
                <div className="hsw-item__top">
                  <span className={`hsw-chip hsw-tone--${statusTone(r.status)}`}>{statusLabel(r.status)}</span>
                  <span className="hsw-item__kind"><KindIcon kind={r.service_kind} size={14} /> {kindLabel(r.service_kind)}</span>
                  <span className="hsw-item__code">{r.code}</span>
                </div>
                <strong className="hsw-item__address">{fullAddress(r)}</strong>
                <span className="hsw-item__name">{r.customer_name}{(r.contact_phone || r.customer_phone) ? ` · ${r.contact_phone || r.customer_phone}` : ''}</span>
                <span className="hsw-item__service">{workText(r)}{r.kitchen_type_label ? ` · ${r.kitchen_type_label}` : ''}</span>
                {r.notes && scope === 'active' && <span className="hsw-item__notes">“{r.notes}”</span>}
                {r.pending_approvals > 0 && <span className="hsw-chip hsw-tone--amber">{r.pending_approvals} producto(s) esperando aprobación</span>}
                <div className="hsw-item__bottom">
                  <span><UiIcon name="calendar" size={14} /> {scope === 'history' && r.finished_at ? formatDateTime(r.finished_at) : serviceWhen(r)}</span>
                  <span className="hsw-item__price">{r.final_price !== null ? formatSoles(r.final_price) : ''}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default RepartidorServiciosPage;
