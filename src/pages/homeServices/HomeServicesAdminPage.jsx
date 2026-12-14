import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader, UiButton, StatusBadge, LineTabs, TablePagination, UiIcon } from '../../components/ui';
import { CustomerIdentity } from '../../components/common/CustomerIdentity';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { RequestDetailModal } from '../../components/homeServices/admin/RequestDetailModal';
import { HomeServiceReports } from '../../components/homeServices/admin/HomeServiceReports';
import { homeServiceService } from '../../services/homeServiceService';
import { useAuth } from '../../features/auth/useAuth';
import { useSocket } from '../../features/socket/SocketContext';
import { getUploadUrl } from '../../config/api.config';
import {
  HOME_SERVICE_STATUS_ORDER,
  PAYMENT_STATUS,
  formatDateTime,
  formatDay,
  formatSoles,
  kitchenText,
  serviceWhen,
  slotShort,
  statusLabel,
  statusTone,
  telLink,
  whatsappLink
} from '../../utils/homeServiceLabels';
import '../../styles/components/homeServices.css';
import '../../styles/components/homeServicesAdmin.css';

const STATUS_FILTERS = [
  { value: 'ABIERTAS', label: 'En curso' },
  ...HOME_SERVICE_STATUS_ORDER.map((s) => ({ value: s, label: statusLabel(s) })),
  { value: 'TODAS', label: 'Todas' }
];

const RequestCard = ({ request, onOpen }) => {
  const phone = request.contact_phone || request.customer_phone;
  const tel = telLink(phone);
  const wa = whatsappLink(phone, `Hola ${request.customer_name?.split(' ')[0] || ''}, te escribimos de Aló Ganagas por tu solicitud de lavado de cocina ${request.code}.`);
  const payment = request.status === 'FINALIZADO' ? PAYMENT_STATUS[request.payment_status] : null;
  return (
    <article className={`hsa-card hsa-card--${statusTone(request.status)}`}>
      <header className="hsa-card__head">
        <button type="button" className="hsa-card__code" onClick={onOpen}>{request.code}</button>
        <StatusBadge tone={statusTone(request.status)} size="sm">{statusLabel(request.status)}</StatusBadge>
        {payment && <StatusBadge tone={payment.tone} variant="outline" size="sm">{payment.label}</StatusBadge>}
        <span className="hsa-card__date" title="Fecha y hora de registro">{formatDateTime(request.date_time_registration)}</span>
      </header>

      <div className="hsa-card__main">
        <div className="hsa-card__info">
          <CustomerIdentity
            address={request.address}
            district={request.district}
            size="sm"
            name={request.customer_name}
            details={[phone ? `📱 ${phone}` : null, request.reference ? `Ref.: ${request.reference}` : null]}
          />
          <dl className="hsa-card__facts">
            <div><dt>Cocina</dt><dd>{kitchenText(request)}</dd></div>
            <div><dt>Limpieza</dt><dd>{request.cleaning_type_label}</dd></div>
            <div><dt>Fecha solicitada</dt><dd>{formatDay(request.preferred_date)} · {slotShort(request.preferred_slot_label)}</dd></div>
            {request.scheduled_date && <div><dt>Programado</dt><dd>{serviceWhen(request)}</dd></div>}
            {request.worker_name && <div><dt>Trabajador</dt><dd>{request.worker_name}</dd></div>}
            <div><dt>Precio</dt><dd className="hsa-card__price">{request.final_price !== null ? formatSoles(request.final_price) : 'Por cotizar'}</dd></div>
          </dl>
          {request.notes && <p className="hsa-card__notes">“{request.notes}”</p>}
        </div>
        {request.photo_path ? (
          <button type="button" className="hsa-card__photo" onClick={onOpen} title="Foto enviada por el cliente">
            <img src={getUploadUrl(request.photo_path)} alt={`Cocina ${request.code}`} loading="lazy" />
          </button>
        ) : (
          <span className="hsa-card__photo hsa-card__photo--empty" title="Sin foto"><StoveIcon size={26} /></span>
        )}
      </div>

      <footer className="hsa-card__actions">
        {tel && <a className="hsa-contact__btn hsa-contact__btn--call" href={tel}>📞 Llamar</a>}
        {wa && <a className="hsa-contact__btn hsa-contact__btn--wa" href={wa} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
        <UiButton size="sm" onClick={onOpen} className="hsa-card__open">Gestionar</UiButton>
      </footer>
    </article>
  );
};

/**
 * Solicitudes de Servicios (Lavado de Cocina a domicilio) para Gerencia y Base.
 * Gerencia ve además los Reportes y entra a las tarifas generales.
 */
export const HomeServicesAdminPage = () => {
  const navigate = useNavigate();
  const { getUserRole } = useAuth();
  const role = getUserRole();
  const isGerente = role === 'GERENTE';
  const { socket } = useSocket() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const [tab, setTab] = useState(searchParams.get('tab') === 'reports' && isGerente ? 'reports' : 'requests');
  const [status, setStatus] = useState('ABIERTAS');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [range, setRange] = useState({ start: '', end: '' });
  const [workerId, setWorkerId] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [sort, setSort] = useState('recent');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [settings, setSettings] = useState(null);
  const [workers, setWorkers] = useState([]);
  const [liveTick, setLiveTick] = useState(0);

  const openId = Number(searchParams.get('id')) || null;
  const openIdRef = useRef(openId);
  openIdRef.current = openId;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => { setPage(1); }, [status, debouncedSearch, range.start, range.end, workerId, onlyPending, sort]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const response = await homeServiceService.list({
        status,
        q: debouncedSearch || undefined,
        date_from: range.start || undefined,
        date_to: range.end || undefined,
        worker_id: workerId || undefined,
        payment: onlyPending ? 'PENDIENTE' : undefined,
        sort: sort === 'service' ? 'service' : undefined,
        page,
        limit: 20
      });
      setResult(response);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar las solicitudes');
    } finally {
      setLoading(false);
    }
  }, [status, debouncedSearch, range.start, range.end, workerId, onlyPending, sort, page]);

  useEffect(() => { if (tab === 'requests') load(); }, [load, tab]);

  const loadWorkers = useCallback(() => {
    homeServiceService.getWorkers().then((r) => setWorkers(r.data || [])).catch(() => {});
  }, []);

  useEffect(() => {
    homeServiceService.getSettings().then((r) => setSettings(r.data)).catch(() => {});
    loadWorkers();
  }, [loadWorkers]);

  // Tiempo real: nuevas solicitudes, acciones del cliente y avances del trabajador
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const onChanged = (payload) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadRef.current({ silent: true }), 400);
      if (payload?.id && Number(payload.id) === openIdRef.current) setLiveTick((n) => n + 1);
    };
    socket.on('home_service_changed', onChanged);
    return () => {
      clearTimeout(timer);
      socket.off('home_service_changed', onChanged);
    };
  }, [socket]);

  const openRequest = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('id', String(id));
    setSearchParams(next);
    loadWorkers();
  };

  const closeRequest = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next, { replace: true });
  };

  const changeTab = (value) => {
    setTab(value);
    const next = new URLSearchParams(searchParams);
    if (value === 'reports') next.set('tab', 'reports'); else next.delete('tab');
    setSearchParams(next, { replace: true });
  };

  const counts = result?.counts || {};
  const requests = result?.data || [];
  const pagination = result?.pagination
    ? { ...result.pagination, totalPages: result.pagination.pages }
    : null;

  return (
    <div className="hsa-page">
      <PageHeader
        icon={<StoveIcon size={30} strokeWidth={1.9} />}
        title="Solicitudes de Servicios"
        subtitle="Lavado de cocinas a domicilio: recibe, coordina el precio, programa y asigna al trabajador."
        actions={(
          <>
            <UiButton variant="outline" icon="refresh" onClick={() => load()} disabled={loading}>Actualizar</UiButton>
            {isGerente && <UiButton variant="outline" icon="settings" onClick={() => navigate('/settings/home-services')}>Tarifas y opciones</UiButton>}
          </>
        )}
      />

      {isGerente && (
        <LineTabs
          value={tab}
          onChange={changeTab}
          tabs={[
            { value: 'requests', label: 'Solicitudes' },
            { value: 'reports', label: 'Reportes' }
          ]}
        />
      )}

      {tab === 'reports' && isGerente ? (
        <HomeServiceReports />
      ) : (
        <>
          <div className="hsa-status-chips" role="tablist" aria-label="Estados">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={status === f.value}
                className={`hsa-status-chip ${status === f.value ? 'is-active' : ''} hsa-status-chip--${f.value === 'ABIERTAS' || f.value === 'TODAS' ? 'navy' : statusTone(f.value)}`}
                onClick={() => setStatus(f.value)}
              >
                {f.label}
                <span className="hsa-status-chip__count">{counts[f.value] ?? 0}</span>
              </button>
            ))}
          </div>

          <div className="hsa-toolbar">
            <label className="hsa-search">
              <UiIcon name="search" size={16} />
              <input
                type="search"
                placeholder="Buscar por código, cliente, celular o dirección"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <div className="hsa-range">
              <DateRangePicker
                startDate={range.start}
                endDate={range.end}
                placeholder="Fecha de registro"
                onChange={({ startDate, endDate }) => setRange({ start: startDate || '', end: endDate || startDate || '' })}
              />
            </div>
            <select className="hsa-input hsa-input--inline" value={workerId} onChange={(e) => setWorkerId(e.target.value)} aria-label="Trabajador">
              <option value="">Todos los trabajadores</option>
              {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
            </select>
            <select className="hsa-input hsa-input--inline" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Orden">
              <option value="recent">Más recientes primero</option>
              <option value="service">Por fecha de atención</option>
            </select>
            <label className="hsa-check">
              <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
              Con cobro pendiente
            </label>
          </div>

          {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}

          {loading && !result ? (
            <div className="hsa-loading"><span className="hsa-spinner" /> Cargando solicitudes…</div>
          ) : requests.length === 0 ? (
            <div className="hsa-empty">
              <StoveIcon size={40} />
              <p>{status === 'ABIERTAS' ? 'No hay solicitudes en curso.' : 'No hay solicitudes con estos filtros.'}</p>
            </div>
          ) : (
            <div className={`hsa-cards ${loading ? 'is-loading' : ''}`}>
              {requests.map((r) => <RequestCard key={r.id} request={r} onOpen={() => openRequest(r.id)} />)}
            </div>
          )}

          <TablePagination pagination={pagination} onPageChange={setPage} itemLabel="solicitudes" disabled={loading} />
        </>
      )}

      {openId && (
        <RequestDetailModal
          key={openId}
          requestId={openId}
          role={role}
          settings={settings}
          workers={workers}
          liveTick={liveTick}
          onClose={closeRequest}
          onUpdated={() => { load({ silent: true }); loadWorkers(); }}
        />
      )}
    </div>
  );
};

export default HomeServicesAdminPage;
