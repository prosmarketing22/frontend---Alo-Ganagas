// ============================================================
// ACCESOS A LA APP - seguimiento de envíos por WhatsApp
// Gerencia: historial general (todos los usuarios). Base: sus propios envíos.
// Cada fila es un intento: cliente, celular, fecha y hora, usuario, estado del
// mensaje e intento n de m. Desde aquí se confirma un envío o se reenvía.
// ============================================================
import { useCallback, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KpiCard, KpiGrid } from '../../ui/KpiCard';
import { TablePagination } from '../../ui/TablePagination';
import { UiIcon } from '../../ui/UiIcon';
import { UiModal } from '../../ui/UiModal';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { DateRangePicker } from '../../common/DateRangePicker';
import { WhatsAppLogo } from '../../portal/WhatsAppLogo';
import { SocketContext } from '../../../features/socket';
import { useAuth } from '../../../features/auth/useAuth';
import { useDebounce } from '../../../hooks/useDebounce';
import { appAccessService } from '../../../services/appAccessService';
import { AppAccessChip, SendStatusBadge } from './AppAccessStatus';
import { SendStatusActions } from './SendStatusActions';
import { WhatsAppPreview } from './WhatsAppPreview';
import {
  APP_STATUS_OPTIONS,
  SEND_STATUS_OPTIONS,
  formatDateTime,
  formatWhatsAppNumber
} from '../../../utils/appAccess';
import { ROLE_LABELS } from '../../../utils/customerProfile';
import '../../../styles/components/appAccess.css';

const EMPTY_FILTERS = { search: '', status: '', app_status: '', user_id: '', date_from: '', date_to: '' };
export const APP_ACCESS_CHANGED_EVENT = 'customer_app_access_changed';

const KPI_ICONS = { SIN_ENVIAR: 'clock', ACCESO_ENVIADO: 'send', CUENTA_ACTIVADA: 'checkCircle', ERROR_ENVIO: 'alert' };
const KPI_TONES = { SIN_ENVIAR: 'gray', ACCESO_ENVIADO: 'amber', CUENTA_ACTIVADA: 'green', ERROR_ENVIO: 'red' };

/**
 * @param {(customer) => void} onSend            abre "Enviar acceso" para un cliente
 * @param {(appStatus) => void} onFilterCustomers  muestra la tabla de clientes filtrada por estado
 * @param {number} refreshKey                     cambia cuando hay un envío nuevo (recarga)
 */
export const AppAccessHistory = ({ onSend, onFilterCustomers, refreshKey = 0 }) => {
  const { user, getUserRole } = useAuth();
  const isManager = getUserRole() === 'GERENTE';
  const socket = useContext(SocketContext)?.socket || null;

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [summary, setSummary] = useState(null);
  const [senders, setSenders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [previewRow, setPreviewRow] = useState(null);
  const [liveTick, setLiveTick] = useState(0);
  const debouncedSearch = useDebounce(filters.search, 300);

  const setFilter = (name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPage(1);
  };
  const hasFilters = Object.values(filters).some(Boolean);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [list, sum] = await Promise.all([
        appAccessService.listSends({ ...filters, search: debouncedSearch, page, limit: 25 }),
        appAccessService.getSummary()
      ]);
      setRows(list.data || []);
      setPagination(list.pagination || null);
      setSummary(sum.data);
      setError(null);
    } catch (err) {
      if (!silent) setError(err.message || 'No se pudo cargar el historial de envíos');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.app_status, filters.user_id, filters.date_from, filters.date_to, debouncedSearch, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (refreshKey || liveTick) load({ silent: true }); }, [refreshKey, liveTick]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isManager) return;
    appAccessService.listSenders().then((res) => setSenders(res.data || [])).catch(() => {});
  }, [isManager, refreshKey]);

  // Aviso en vivo: otro usuario envió/confirmó, o un cliente activó su cuenta
  useEffect(() => {
    if (!socket) return undefined;
    const onChange = () => setLiveTick((n) => n + 1);
    socket.on(APP_ACCESS_CHANGED_EVENT, onChange);
    return () => socket.off(APP_ACCESS_CHANGED_EVENT, onChange);
  }, [socket]);

  const canConfirm = (row) => isManager || row.user_id === user?.id;
  const customers = summary?.customers;
  const sends = summary?.sends;

  return (
    <div className="tab-content aa-history">
      <div className="aa-history__intro">
        <div>
          <h2 className="aa-history__title">
            <WhatsAppLogo className="aa-history__logo" />
            {isManager ? 'Historial general de envíos' : 'Mis envíos de acceso'}
          </h2>
          <p className="aa-muted">
            Se abre WhatsApp con el mensaje listo (sin integración ni costo) y se confirma lo que muestra WhatsApp.
            La cuenta se marca <b>activada</b> sola cuando el cliente ingresa a la App.
          </p>
        </div>
        {isManager && (
          <Link to="/settings/app-access" className="ui-btn ui-btn--outline ui-btn--sm">
            <UiIcon name="settings" size={14} /> Plantillas de WhatsApp
          </Link>
        )}
      </div>

      <KpiGrid className="aa-kpis">
        {APP_STATUS_OPTIONS.map((option) => (
          <div
            key={option.value}
            role="button"
            tabIndex={0}
            className="aa-kpi-btn"
            onClick={() => onFilterCustomers?.(option.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onFilterCustomers?.(option.value); } }}
            title={`Ver los clientes con estado «${option.label}»`}
          >
            <KpiCard
              tone={KPI_TONES[option.value]}
              icon={KPI_ICONS[option.value]}
              label={option.label}
              value={customers ? customers[option.value].toLocaleString('es-PE') : '—'}
              caption={customers?.total ? `${Math.round((customers[option.value] / customers.total) * 100)}% de ${customers.total} clientes` : option.description}
              loading={!summary}
            />
          </div>
        ))}
      </KpiGrid>

      {summary && (
        <div className="aa-history__strip">
          <span>
            <b>{sends.total}</b> {sends.total === 1 ? 'envío' : 'envíos'} {sends.scope === 'all' ? (sends.total === 1 ? 'registrado' : 'registrados') : (sends.total === 1 ? 'tuyo' : 'tuyos')}
          </span>
          <span><b>{sends.today}</b> hoy</span>
          <span className="aa-strip--sky"><b>{sends.preparado}</b> preparados sin confirmar</span>
          <span className="aa-strip--amber"><b>{sends.enviado}</b> enviados ✓</span>
          <span className="aa-strip--green"><b>{sends.entregado}</b> entregados ✓✓</span>
          <span className="aa-strip--red"><b>{sends.error}</b> con error</span>
        </div>
      )}

      <div className="aa-history__filters">
        <div className="ui-search-field aa-history__search">
          <UiIcon name="search" size={16} className="ui-search-field__icon" />
          <input
            type="text"
            className="ui-search-field__input aa-input"
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            placeholder="Cliente, celular, DNI, dirección…"
            autoComplete="off"
          />
        </div>
        <select className="aa-input" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} aria-label="Estado del mensaje">
          <option value="">Estado del mensaje: todos</option>
          {SEND_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.ticks ? `${o.ticks} ` : ''}{o.label}</option>)}
        </select>
        <select className="aa-input" value={filters.app_status} onChange={(e) => setFilter('app_status', e.target.value)} aria-label="Estado de App">
          <option value="">Estado de App: todos</option>
          {APP_STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {isManager && (
          <select className="aa-input" value={filters.user_id} onChange={(e) => setFilter('user_id', e.target.value)} aria-label="Usuario">
            <option value="">Todos los usuarios</option>
            {senders.map((s) => (
              <option key={s.user_id} value={s.user_id}>
                {s.full_name} – {ROLE_LABELS[s.role_code] || s.role_code} ({s.sends_count})
              </option>
            ))}
          </select>
        )}
        <div className="aa-history__range">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => { setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate })); setPage(1); }}
            placeholder="Fecha de envío"
            align="right"
          />
        </div>
        <button type="button" className="aa-pill" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }} disabled={!hasFilters}>
          ↺ Limpiar
        </button>
      </div>

      {error && <div className="aa-banner aa-banner--error"><span>{error}</span></div>}
      {message && <div className={`aa-banner aa-banner--${message.type}`}><span>{message.text}</span></div>}

      <div className="aa-table-wrap">
        <table className="aa-table">
          <thead>
            <tr>
              <th>Fecha y hora</th>
              <th>Cliente</th>
              <th>Celular</th>
              <th>Enviado por</th>
              <th>Estado del mensaje</th>
              <th className="aa-num">Intento</th>
              <th>Estado de App</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading && rows.length === 0 && (
              <tr><td colSpan={8} className="aa-table__empty">Cargando envíos…</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="aa-table__empty">
                  {hasFilters ? 'No hay envíos con esos filtros.' : 'Aún no hay envíos. Usa «Enviar Acceso a la App» o el botón de WhatsApp de cada cliente.'}
                </td>
              </tr>
            )}
            {rows.map((row) => {
              const confirmedLabel = row.status === 'ENTREGADO' ? row.delivered_at : row.status === 'ENVIADO' ? row.sent_at : row.failed_at;
              return (
                <tr key={row.id}>
                  <td>
                    <span className="aa-cell-main">{formatDateTime(row.sent_at || row.prepared_at)}</span>
                    <span className="aa-cell-sub">
                      {row.sent_at ? `WhatsApp abierto ${formatDateTime(row.prepared_at)}` : 'WhatsApp abierto · sin confirmar envío'}
                    </span>
                  </td>
                  <td>
                    <CustomerIdentity
                      size="sm"
                      address={row.customer_address}
                      district={row.customer_district}
                      name={<Link to={`/customers/${row.customer_id}`} className="aa-cell-link">{row.customer_name}</Link>}
                      details={[<span key="e" className="aa-muted">{row.customer_email}</span>]}
                    />
                  </td>
                  <td className="aa-nowrap">{formatWhatsAppNumber(row.phone)}</td>
                  <td>
                    <span className="aa-cell-main">{row.user_name || '—'}</span>
                    <span className="aa-cell-sub">{ROLE_LABELS[row.user_role] || row.user_role || ''}</span>
                  </td>
                  <td>
                    <SendStatusBadge status={row.status} />
                    {row.error_reason && <span className="aa-cell-sub aa-cell-sub--red">{row.error_reason}</span>}
                    {confirmedLabel && row.confirmed_by_name && (
                      <span className="aa-cell-sub">Confirmó {row.confirmed_by_name}</span>
                    )}
                    {row.password_changed
                      ? <span className="aa-cell-sub">🔑 Contraseña nueva</span>
                      : row.includes_password && <span className="aa-cell-sub">🔑 Con su contraseña</span>}
                  </td>
                  <td className="aa-num">
                    <span className="aa-cell-main">{row.attempt_number} de {row.app_attempts}</span>
                    {row.is_resend && <span className="aa-cell-sub">Reenvío</span>}
                  </td>
                  <td><AppAccessChip status={row.app_status} size="sm" /></td>
                  <td>
                    <div className="aa-row-actions">
                      {canConfirm(row) && row.status !== 'ENTREGADO' && (
                        <SendStatusActions
                          send={row}
                          onConfirmed={(res) => {
                            setMessage({ type: 'success', text: `${row.customer_name}: intento #${res.send.attempt_number} actualizado.` });
                            load({ silent: true });
                          }}
                          onError={(text) => setMessage({ type: 'error', text })}
                        />
                      )}
                      <div className="aa-row-actions__main">
                        <button type="button" className="aa-icon-btn" title="Ver mensaje enviado" onClick={() => setPreviewRow(row)}>
                          <UiIcon name="eye" size={15} />
                        </button>
                        <button
                          type="button"
                          className="aa-icon-btn aa-icon-btn--wa"
                          title="Reenviar acceso"
                          onClick={() => onSend?.({ id: row.customer_id, full_name: row.customer_name })}
                        >
                          <WhatsAppLogo className="aa-icon-btn__wa" />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TablePagination pagination={pagination} onPageChange={setPage} itemLabel="envíos" disabled={loading} />

      <UiModal
        open={Boolean(previewRow)}
        onClose={() => setPreviewRow(null)}
        size="md"
        icon="eye"
        title="Mensaje enviado"
        subtitle={previewRow ? `${previewRow.customer_name} · intento #${previewRow.attempt_number} · ${previewRow.template_name || 'Plantilla eliminada'}` : ''}
      >
        {previewRow && (
          <WhatsAppPreview
            message={previewRow.message_preview}
            contact={previewRow.customer_name}
            phone={formatWhatsAppNumber(previewRow.phone)}
            note={previewRow.includes_password
              ? 'Por seguridad la contraseña no se guarda: aquí aparece oculta.'
              : 'Este mensaje no incluyó la contraseña.'}
          />
        )}
      </UiModal>
    </div>
  );
};

export default AppAccessHistory;
