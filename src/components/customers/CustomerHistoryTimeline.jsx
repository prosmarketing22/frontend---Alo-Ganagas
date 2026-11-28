import { useState, useEffect, useCallback } from 'react';
import { customerService } from '../../services/customerService';
import {
  HISTORY_ACTIONS,
  HISTORY_SOURCES,
  ROLE_LABELS,
  SELF_REGISTRATION_LABEL,
  formatDate,
  formatTime
} from '../../utils/customerProfile';
import '../../styles/components/customerProfile.css';

const PAGE_SIZE = 20;

/** Quién hizo el cambio */
const describeActor = (entry) => {
  if (entry.user_name) return { name: entry.user_name, role: ROLE_LABELS[entry.user_role] || entry.user_role };
  if (entry.source === 'SISTEMA') return { name: 'Sistema', role: 'Automático' };
  if (entry.user_role === 'CLIENTE') return { name: SELF_REGISTRATION_LABEL, role: 'Cliente' };
  return { name: 'Usuario no disponible', role: null };
};

/**
 * Historial de modificaciones de un cliente: qué cambió (antes → después),
 * quién lo hizo, con qué rol, desde qué módulo y cuándo.
 */
export const CustomerHistoryTimeline = ({ customerId, refreshKey = 0 }) => {
  const [entries, setEntries] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const response = await customerService.getHistory(customerId, { page, limit: PAGE_SIZE });
      setEntries((prev) => (page === 1 ? response.data : [...prev, ...response.data]));
      setPagination(response.pagination);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el historial');
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (customerId) load(1);
  }, [customerId, refreshKey, load]);

  if (error) {
    return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;
  }

  if (!loading && entries.length === 0) {
    return (
      <div className="cp-empty">
        <span className="cp-empty-icon">🕘</span>
        <p>Este cliente aún no tiene modificaciones registradas.</p>
      </div>
    );
  }

  return (
    <div className="cp-timeline">
      <p className="cp-timeline-summary">
        {pagination.total} {pagination.total === 1 ? 'registro' : 'registros'} en el historial
      </p>

      <ol className="cp-timeline-list">
        {entries.map((entry) => {
          const action = HISTORY_ACTIONS[entry.action] || { label: entry.action, icon: '•', tone: 'neutral' };
          const actor = describeActor(entry);
          return (
            <li key={entry.id} className={`cp-timeline-item cp-timeline-item--${action.tone}`}>
              <span className="cp-timeline-dot" aria-hidden="true">{action.icon}</span>
              <div className="cp-timeline-card">
                <div className="cp-timeline-head">
                  <div>
                    <span className="cp-timeline-action">{action.label}</span>
                    {HISTORY_SOURCES[entry.source] && (
                      <span className="cp-chip">desde {HISTORY_SOURCES[entry.source]}</span>
                    )}
                  </div>
                  <div className="cp-timeline-when">
                    <span>📅 {formatDate(entry.created_at)}</span>
                    <span>🕒 {formatTime(entry.created_at)}</span>
                  </div>
                </div>

                <div className="cp-timeline-actor">
                  <span className="cp-avatar-sm">{actor.name.charAt(0).toUpperCase()}</span>
                  <span>
                    <strong>{actor.name}</strong>
                    {actor.role && <span className="cp-muted"> · {actor.role}</span>}
                  </span>
                </div>

                {entry.changes?.length > 0 && (
                  <table className="cp-changes">
                    <thead>
                      <tr>
                        <th>Campo</th>
                        <th>Antes</th>
                        <th>Después</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entry.changes.map((change, index) => (
                        <tr key={`${entry.id}-${change.field}-${index}`}>
                          <td className="cp-changes-field">{change.label}</td>
                          <td className="cp-changes-from">{change.from ?? <span className="cp-muted">Vacío</span>}</td>
                          <td className="cp-changes-to">{change.to ?? <span className="cp-muted">Vacío</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {entry.notes && <p className="cp-timeline-notes">{entry.notes}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {loading && <div className="cp-loading"><span className="cp-spinner" /> Cargando historial...</div>}

      {!loading && pagination.page < pagination.totalPages && (
        <button type="button" className="cp-btn cp-btn--ghost cp-btn--block" onClick={() => load(pagination.page + 1)}>
          Ver registros anteriores
        </button>
      )}
    </div>
  );
};
