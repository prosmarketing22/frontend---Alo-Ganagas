import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UiIcon } from '../../components/ui';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { homeServiceService } from '../../services/homeServiceService';
import { useSocket } from '../../features/socket/SocketContext';
import {
  formatDateTime,
  formatSoles,
  fullAddress,
  kitchenText,
  serviceWhen,
  statusLabel,
  statusTone
} from '../../utils/homeServiceLabels';
import './RepartidorServicios.css';

/**
 * Servicios a Domicilio del trabajador (Lavado de Cocina): los asignados en curso y el historial.
 */
export const RepartidorServiciosPage = () => {
  const navigate = useNavigate();
  const { socket } = useSocket() || {};
  const [scope, setScope] = useState('active');
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await homeServiceService.getWorkerRequests(scope);
      setItems(response.data || []);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los servicios');
    }
  }, [scope]);

  useEffect(() => { setItems(null); load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onChanged = () => load();
    socket.on('home_service_changed', onChanged);
    return () => socket.off('home_service_changed', onChanged);
  }, [socket, load]);

  return (
    <div className="hsw-page">
      <div className="hsw-container">
        <button type="button" className="hsw-back" onClick={() => navigate('/repartidor')}>
          <UiIcon name="chevronLeft" size={16} strokeWidth={2.6} /> Volver al panel
        </button>
        <header className="hsw-header">
          <span className="hsw-header__icon"><StoveIcon size={26} strokeWidth={2} /></span>
          <div>
            <h1>Servicios a Domicilio</h1>
            <p>Lavados de cocina que te asignaron.</p>
          </div>
        </header>

        <div className="hsw-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={scope === 'active'} className={scope === 'active' ? 'is-active' : ''} onClick={() => setScope('active')}>En curso</button>
          <button type="button" role="tab" aria-selected={scope === 'history'} className={scope === 'history' ? 'is-active' : ''} onClick={() => setScope('history')}>Historial</button>
        </div>

        {error && <div className="hsw-alert">⚠️ {error}</div>}

        {!items ? (
          <div className="hsw-loading"><span className="hsw-spinner" /> Cargando…</div>
        ) : items.length === 0 ? (
          <div className="hsw-empty">
            <StoveIcon size={40} />
            <p>{scope === 'active' ? 'No tienes servicios asignados por ahora.' : 'Aún no tienes servicios finalizados.'}</p>
          </div>
        ) : (
          <div className="hsw-list">
            {items.map((r) => (
              <button key={r.id} type="button" className={`hsw-item hsw-item--${statusTone(r.status)}`} onClick={() => navigate(`/repartidor/servicios/${r.id}`)}>
                <div className="hsw-item__top">
                  <span className={`hsw-chip hsw-tone--${statusTone(r.status)}`}>{statusLabel(r.status)}</span>
                  <span className="hsw-item__code">{r.code}</span>
                </div>
                <strong className="hsw-item__address">{fullAddress(r)}</strong>
                <span className="hsw-item__name">{r.customer_name}</span>
                <span className="hsw-item__service">{r.cleaning_type_label} · {kitchenText(r)}</span>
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
