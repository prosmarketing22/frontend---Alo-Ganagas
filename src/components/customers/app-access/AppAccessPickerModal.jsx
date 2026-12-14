// ============================================================
// "ENVIAR ACCESO A LA APP": buscar al cliente y elegirlo.
// Por defecto muestra los que aún no reciben el acceso, para avanzar uno por uno.
// ============================================================
import { useEffect, useState } from 'react';
import { UiModal } from '../../ui/UiModal';
import { UiIcon } from '../../ui/UiIcon';
import { CustomerIdentity } from '../../common/CustomerIdentity';
import { WhatsAppLogo } from '../../portal/WhatsAppLogo';
import { useDebounce } from '../../../hooks/useDebounce';
import { customerService } from '../../../services/customerService';
import { AppAccessStatus } from './AppAccessStatus';
import { APP_STATUS_OPTIONS } from '../../../utils/appAccess';
import '../../../styles/components/appAccess.css';

const FILTERS = [{ value: '', label: 'Todos' }, ...APP_STATUS_OPTIONS.map(({ value, label }) => ({ value, label }))];
const PAGE_SIZE = 8;

/**
 * @param {boolean} open
 * @param {() => void} onClose
 * @param {(customer) => void} onPick
 * @param {number} refreshKey  cambia cuando se actualiza un acceso (vuelve a consultar)
 */
export const AppAccessPickerModal = ({ open, onClose, onPick, refreshKey = 0 }) => {
  const [search, setSearch] = useState('');
  const [appStatus, setAppStatus] = useState('SIN_ENVIAR');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => { setPage(1); }, [debouncedSearch, appStatus]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    customerService.getAll({
      page,
      limit: PAGE_SIZE,
      sort: 'registered_desc',
      status: 'active',
      search: debouncedSearch,
      app_status: appStatus
    })
      .then((res) => {
        if (!active) return;
        setRows(res.data || []);
        setPagination(res.pagination || null);
      })
      .catch((err) => active && setError(err.message || 'No se pudo buscar clientes'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [open, page, debouncedSearch, appStatus, refreshKey]);

  return (
    <UiModal
      open={open}
      onClose={onClose}
      size="lg"
      icon={<WhatsAppLogo className="aa-modal-wa-icon" />}
      title="Enviar acceso a la App"
      subtitle="Busca al cliente y envíale por WhatsApp el enlace de descarga con su usuario y contraseña."
      className="aa-modal"
    >
      <div className="aa-picker">
        <div className="ui-search-field aa-picker__search">
          <UiIcon name="search" size={16} className="ui-search-field__icon" />
          <input
            type="text"
            className="ui-search-field__input aa-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, celular, DNI, dirección, correo…"
            autoFocus
            autoComplete="off"
          />
        </div>
        <div className="aa-picker__filters" role="tablist" aria-label="Estado de App">
          {FILTERS.map((filter) => (
            <button
              key={filter.value || 'all'}
              type="button"
              role="tab"
              aria-selected={appStatus === filter.value}
              className={`aa-pill ${appStatus === filter.value ? 'is-active' : ''}`}
              onClick={() => setAppStatus(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {error && <div className="aa-banner aa-banner--error"><span>{error}</span></div>}
        {loading && rows.length === 0 && <div className="aa-state">Buscando clientes…</div>}
        {!loading && rows.length === 0 && !error && (
          <div className="aa-state">
            {appStatus === 'SIN_ENVIAR' && !debouncedSearch
              ? '¡Todos los clientes activos ya tienen su acceso enviado!'
              : 'No hay clientes con esos filtros.'}
          </div>
        )}

        <ul className={`aa-picker__list ${loading ? 'is-loading' : ''}`}>
          {rows.map((row) => {
            const sent = ['ACCESO_ENVIADO', 'CUENTA_ACTIVADA', 'ERROR_ENVIO'].includes(row.app_status) || Number(row.app_attempts) > 0;
            return (
              <li key={row.id} className="aa-picker__item">
                <CustomerIdentity
                  size="sm"
                  address={row.address}
                  district={row.district}
                  name={<strong>{row.full_name}</strong>}
                  details={[row.phone && <span key="p">📱 {row.phone}</span>, <span key="e" className="aa-muted">{row.email}</span>]}
                />
                <AppAccessStatus row={row} />
                <button type="button" className="aa-pick-btn" onClick={() => onPick(row)}>
                  <WhatsAppLogo className="aa-pick-btn__logo" />
                  {sent ? 'Reenviar' : 'Enviar'}
                </button>
              </li>
            );
          })}
        </ul>

        {pagination && pagination.totalPages > 1 && (
          <div className="aa-picker__pager">
            <button type="button" className="aa-pill" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              <UiIcon name="chevronLeft" size={14} /> Anterior
            </button>
            <span className="aa-muted">Página {pagination.page} de {pagination.totalPages} · {pagination.total} clientes</span>
            <button type="button" className="aa-pill" disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>
              Siguiente <UiIcon name="chevronRight" size={14} />
            </button>
          </div>
        )}
      </div>
    </UiModal>
  );
};

export default AppAccessPickerModal;
