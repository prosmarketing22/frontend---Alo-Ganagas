import { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBadge, UiIcon } from '../../ui';
import { homeServiceService } from '../../../services/homeServiceService';
import { useSocket } from '../../../features/socket/SocketContext';
import {
  SLOT_STATUS,
  WORKER_NOW_STATUS,
  formatDay,
  formatDuration,
  kindShort
} from '../../../utils/homeServiceLabels';

const AGENDA_TYPE = {
  SERVICIO: { label: 'Servicio', tone: 'blue' },
  MANTENIMIENTO: { label: 'Mantenimiento', tone: 'violet' },
  PEDIDO: { label: 'Pedido', tone: 'orange' }
};

/**
 * Disponibilidad de los repartidores para una fecha (y hora): habilitación para el tipo de
 * servicio, situación actual (disponible / en un servicio / en reparto), caja y agenda del día
 * (servicios, mantenimientos y pedidos programados). Con `onSelect` sirve para elegir a quién asignar.
 */
export const WorkerAvailabilityPanel = ({
  date,
  kind,
  time,
  minutes,
  excludeRequestId,
  selectedId,
  onSelect,
  onLoaded,
  showDisabled = true,
  title = 'Disponibilidad de repartidores'
}) => {
  const { socket } = useSocket() || {};
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [onlyEnabled, setOnlyEnabled] = useState(!showDisabled);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  const load = useCallback(async () => {
    if (!date) return;
    setLoading(true);
    try {
      const response = await homeServiceService.getWorkers({
        date,
        kind: kind || undefined,
        time: time || undefined,
        minutes: minutes || undefined,
        exclude_request_id: excludeRequestId || undefined
      });
      setData(response.data);
      setError(null);
      onLoadedRef.current?.(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la disponibilidad');
    } finally {
      setLoading(false);
    }
  }, [date, kind, time, minutes, excludeRequestId]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  // Un servicio aceptado, devuelto o reprogramado cambia la agenda de alguien
  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 600);
    };
    socket.on('home_service_changed', refresh);
    return () => {
      clearTimeout(timer);
      socket.off('home_service_changed', refresh);
    };
  }, [socket, load]);

  const workers = (data?.workers || []).filter((w) => !onlyEnabled || w.enabled);
  const enabledCount = (data?.workers || []).filter((w) => w.enabled).length;

  return (
    <div className="hsx-avail">
      <div className="hsx-avail__head">
        <div>
          <strong>{title}</strong>
          <small>
            {formatDay(date)}
            {data?.window ? ` · ${data.window.split(' · ')[1] || ''}` : ''}
            {kind ? ` · ${kindShort(kind)}` : ''}
            {minutes ? ` · ${formatDuration(minutes)}` : ''}
          </small>
        </div>
        <div className="hsx-avail__tools">
          {showDisabled && (
            <label className="hsa-check">
              <input type="checkbox" checked={onlyEnabled} onChange={(e) => setOnlyEnabled(e.target.checked)} />
              Solo habilitados ({enabledCount})
            </label>
          )}
          <button type="button" className="hsa-mini-btn" onClick={load} disabled={loading} title="Actualizar">
            <UiIcon name="refresh" size={13} /> {loading ? 'Cargando…' : 'Actualizar'}
          </button>
        </div>
      </div>

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}

      {!data && loading ? (
        <div className="hsa-loading"><span className="hsa-spinner" /> Revisando agendas…</div>
      ) : workers.length === 0 ? (
        <p className="hsa-muted">
          {kind ? `Ningún repartidor está habilitado para ${kindShort(kind).toLowerCase()}. Gerencia los habilita en Configuración › Servicios.` : 'No hay repartidores activos.'}
        </p>
      ) : (
        <ul className="hsx-avail__list">
          {workers.map((w) => {
            const now = WORKER_NOW_STATUS[w.now_status] || WORKER_NOW_STATUS.DISPONIBLE;
            const slot = w.slot_status ? SLOT_STATUS[w.slot_status] : null;
            const selectable = Boolean(onSelect) && w.enabled;
            const selected = String(selectedId || '') === String(w.id);
            const Tag = selectable ? 'button' : 'div';
            return (
              <li key={w.id}>
                <Tag
                  type={selectable ? 'button' : undefined}
                  className={`hsx-worker ${selected ? 'is-selected' : ''} ${!w.enabled ? 'is-disabled' : ''} ${w.slot_status === 'OCUPADO' ? 'is-busy' : ''}`}
                  onClick={selectable ? () => onSelect(selected ? null : w) : undefined}
                  aria-pressed={selectable ? selected : undefined}
                >
                  <span className="hsx-worker__main">
                    {onSelect && <span className={`hsx-worker__radio ${selected ? 'is-on' : ''}`} aria-hidden="true" />}
                    <span className="hsx-worker__name">{w.full_name}</span>
                    <span className="hsx-worker__badges">
                      {!w.enabled && <StatusBadge tone="gray" size="sm">{kind ? 'No habilitado' : 'Sin habilitación'}</StatusBadge>}
                      {w.enabled && slot && <StatusBadge tone={slot.tone} size="sm">{slot.label}</StatusBadge>}
                      <StatusBadge tone={now.tone} variant="outline" size="sm">{now.label}{w.on_site_code ? ` · ${w.on_site_code}` : ''}</StatusBadge>
                      <StatusBadge tone={w.has_open_register ? 'green' : 'amber'} variant="outline" size="sm">
                        {w.has_open_register ? 'Caja abierta' : 'Caja cerrada'}
                      </StatusBadge>
                      {!kind && (
                        <>
                          {w.can_maintenance && <StatusBadge tone="sky" variant="outline" size="sm">Mantenimiento</StatusBadge>}
                          {w.can_cleaning && <StatusBadge tone="sky" variant="outline" size="sm">Lavado</StatusBadge>}
                        </>
                      )}
                    </span>
                  </span>
                  {w.agenda?.length > 0 ? (
                    <span className="hsx-worker__agenda">
                      {w.agenda.map((item) => {
                        const conflict = (w.conflicts || []).some((c) => c.type === item.type && c.id === item.id);
                        return (
                          <span key={`${item.type}-${item.id}`} className={`hsx-agenda-item ${conflict ? 'is-conflict' : ''}`}>
                            <StatusBadge tone={AGENDA_TYPE[item.type]?.tone || 'gray'} size="sm">{AGENDA_TYPE[item.type]?.label || item.type}</StatusBadge>
                            <span>{item.when}</span>
                            <span className="hsa-muted">{item.code}{item.zone ? ` · ${item.zone}` : ''}</span>
                          </span>
                        );
                      })}
                    </span>
                  ) : (
                    <span className="hsx-worker__agenda hsa-muted">Sin trabajos programados ese día</span>
                  )}
                </Tag>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default WorkerAvailabilityPanel;
