import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader, UiButton, StatusBadge, TablePagination, UiIcon, UiSegmented, TopScrollContainer } from '../../components/ui';
import { CustomerAddress } from '../../components/common/CustomerIdentity';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { StoveIcon } from '../../components/homeServices/HomeServiceIcons';
import { RequestDetailModal } from '../../components/homeServices/admin/RequestDetailModal';
import { homeServiceService } from '../../services/homeServiceService';
import { useAuth } from '../../features/auth/useAuth';
import { useSocket } from '../../features/socket/SocketContext';
import {
  PAYMENT_STATUS,
  formatDateTime,
  formatSoles,
  kindLabel,
  kindTone,
  serviceWhen,
  statusLabel,
  statusTone,
  workText
} from '../../utils/homeServiceLabels';
import '../../styles/components/homeServices.css';
import '../../styles/components/homeServicesAdmin.css';

const KIND_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'MANTENIMIENTO_REPARACION', label: 'Mantenimiento' },
  { value: 'LAVADO_COCINA', label: 'Lavado' }
];

const VARIANTS = {
  history: {
    title: 'Historial de servicios',
    subtitle: 'Servicios finalizados y cancelados con su atención, cobro y, para Gerencia, su utilidad.',
    statusOptions: [
      { value: 'HISTORIAL', label: 'Finalizados y cancelados' },
      { value: 'FINALIZADO', label: 'Finalizados' },
      { value: 'CANCELADO', label: 'Cancelados' },
      { value: 'TODAS', label: 'Todos' }
    ],
    defaultStatus: 'HISTORIAL'
  },
  costs: {
    title: 'Costos de servicios (insumos y mano de obra)',
    subtitle: 'Aprobaciones pendientes, productos e insumos usados, mano de obra y utilidad de cada servicio.',
    statusOptions: [
      { value: 'FINALIZADO', label: 'Finalizados' },
      { value: 'ABIERTAS', label: 'En curso' },
      { value: 'TODAS', label: 'Todos' }
    ],
    defaultStatus: 'FINALIZADO'
  }
};

/**
 * Tabla de servicios para Historial y Costos (Gerencia / Base).
 * Base ve la parte operativa; las columnas de costo total y utilidad son solo de Gerencia.
 */
export const HomeServiceHistoryPage = ({ variant = 'history' }) => {
  const config = VARIANTS[variant] || VARIANTS.history;
  const navigate = useNavigate();
  const { getUserRole } = useAuth();
  const role = getUserRole();
  const isGerente = role === 'GERENTE';
  const { socket } = useSocket() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const [status, setStatus] = useState(config.defaultStatus);
  const [kind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [range, setRange] = useState({ start: '', end: '' });
  const [workerId, setWorkerId] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [approvals, setApprovals] = useState([]);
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

  useEffect(() => { setPage(1); }, [status, kind, debouncedSearch, range.start, range.end, workerId, onlyPending]);

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [response, pending] = await Promise.all([
        homeServiceService.list({
          status,
          service_kind: kind || undefined,
          q: debouncedSearch || undefined,
          service_from: range.start || undefined,
          service_to: range.end || undefined,
          worker_id: workerId || undefined,
          payment: onlyPending ? 'PENDIENTE' : undefined,
          sort: 'service',
          page,
          limit: 25
        }),
        variant === 'costs' ? homeServiceService.list({ status: 'TODAS', queue: 'APROBACIONES', limit: 50 }) : Promise.resolve(null)
      ]);
      setResult(response);
      if (pending) setApprovals(pending.data || []);
      setError(null);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los servicios');
    } finally {
      setLoading(false);
    }
  }, [status, kind, debouncedSearch, range.start, range.end, workerId, onlyPending, page, variant]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    homeServiceService.getSettings().then((r) => setSettings(r.data)).catch(() => {});
    homeServiceService.getTechnicians().then((r) => setWorkers(r.data || [])).catch(() => {});
  }, []);

  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const onChanged = (payload) => {
      clearTimeout(timer);
      timer = setTimeout(() => loadRef.current({ silent: true }), 500);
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
  };

  const closeRequest = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next, { replace: true });
  };

  const rows = result?.data || [];
  const pagination = result?.pagination ? { ...result.pagination, totalPages: result.pagination.pages } : null;
  const showCosts = variant === 'costs' || isGerente;
  const totals = rows.reduce((acc, r) => ({
    price: acc.price + (r.final_price || 0),
    items: acc.items + r.items_cost,
    labor: acc.labor + r.labor_cost,
    other: acc.other + r.other_costs,
    cost: acc.cost + r.total_cost,
    profit: acc.profit + (r.profit || 0),
    paid: acc.paid + r.amount_paid
  }), { price: 0, items: 0, labor: 0, other: 0, cost: 0, profit: 0, paid: 0 });

  return (
    <div className="hsa-page">
      <PageHeader
        icon={<StoveIcon size={30} strokeWidth={1.9} />}
        title={config.title}
        subtitle={config.subtitle}
        actions={(
          <>
            <UiButton variant="outline" icon="refresh" onClick={() => load()} disabled={loading}>Actualizar</UiButton>
            {isGerente && variant === 'costs' && <UiButton variant="outline" icon="settings" onClick={() => navigate('/settings/home-services')}>Tarifas de mano de obra</UiButton>}
          </>
        )}
      />

      {variant === 'costs' && (
        <section className="hsa-sec hsa-sec--amber hsx-approvals">
          <header className="hsa-sec__head">
            <h3><span aria-hidden="true">🧾</span> Aprobaciones pendientes</h3>
            <StatusBadge tone={approvals.length ? 'amber' : 'green'} size="sm">{approvals.length ? `${approvals.length} servicio(s)` : 'Al día'}</StatusBadge>
          </header>
          <div className="hsa-sec__body">
            {approvals.length === 0 ? (
              <p className="hsa-muted">No hay productos ni insumos esperando aprobación.</p>
            ) : (
              <ul className="hsx-approval-list">
                {approvals.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => openRequest(r.id)}>
                      <strong>{r.code}</strong>
                      <span>{r.customer_name} · {r.worker_name || 'Sin repartidor'}</span>
                      <StatusBadge tone="amber" size="sm">{r.pending_approvals} por aprobar</StatusBadge>
                      <StatusBadge tone={statusTone(r.status)} variant="outline" size="sm">{statusLabel(r.status)}</StatusBadge>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <div className="hsa-toolbar">
        <UiSegmented size="sm" value={kind} onChange={setKind} options={KIND_OPTIONS} ariaLabel="Tipo de servicio" />
        <select className="hsa-input hsa-input--inline" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
          {config.statusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <label className="hsa-search">
          <UiIcon name="search" size={16} />
          <input type="search" placeholder="Código, cliente, celular, dirección o zona" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="hsa-range">
          <DateRangePicker
            startDate={range.start}
            endDate={range.end}
            placeholder="Fecha de atención"
            onChange={({ startDate, endDate }) => setRange({ start: startDate || '', end: endDate || startDate || '' })}
          />
        </div>
        <select className="hsa-input hsa-input--inline" value={workerId} onChange={(e) => setWorkerId(e.target.value)} aria-label="Repartidor">
          <option value="">Todos los repartidores</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.full_name}</option>)}
        </select>
        <label className="hsa-check">
          <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
          Con cobro pendiente
        </label>
      </div>

      {error && <div className="hsa-alert hsa-alert--error">⚠️ {error}</div>}

      {loading && !result ? (
        <div className="hsa-loading"><span className="hsa-spinner" /> Cargando servicios…</div>
      ) : rows.length === 0 ? (
        <div className="hsa-empty"><StoveIcon size={40} /><p>No hay servicios con estos filtros.</p></div>
      ) : (
        <TopScrollContainer className={`hsa-table-wrap ${loading ? 'is-loading' : ''}`}>
          <table className="hsa-table hsx-services-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Servicio</th>
                <th>Cliente</th>
                <th>Atención</th>
                <th>Repartidor</th>
                <th>Estado</th>
                <th className="hsa-num">Precio</th>
                <th className="hsa-num">Pagado</th>
                {showCosts && <th className="hsa-num">Insumos</th>}
                {showCosts && <th className="hsa-num">Mano de obra</th>}
                {isGerente && <th className="hsa-num">Otros</th>}
                {isGerente && <th className="hsa-num">Costo total</th>}
                {isGerente && <th className="hsa-num">Utilidad</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const payment = r.status === 'FINALIZADO' ? PAYMENT_STATUS[r.payment_status] : null;
                return (
                  <tr key={r.id} className="hsx-clickable" onClick={() => openRequest(r.id)}>
                    <td><button type="button" className="hsa-card__code" onClick={(e) => { e.stopPropagation(); openRequest(r.id); }}>{r.code}</button></td>
                    <td>
                      <StatusBadge tone={kindTone(r.service_kind)} variant="outline" size="sm">{kindLabel(r.service_kind)}</StatusBadge>
                      <small className="hsx-item-meta">{workText(r)}</small>
                    </td>
                    <td>
                      <CustomerAddress address={r.address} district={r.district} size="sm" />
                      <small className="hsx-item-meta">{r.customer_name}</small>
                    </td>
                    <td>
                      {serviceWhen(r)}
                      {r.finished_at && <small className="hsx-item-meta">Finalizó: {formatDateTime(r.finished_at)}</small>}
                      {r.status === 'CANCELADO' && <small className="hsx-item-meta">Cancelado: {r.cancel_reason}</small>}
                    </td>
                    <td>{r.worker_name || '—'}</td>
                    <td>
                      <StatusBadge tone={statusTone(r.status)} size="sm">{statusLabel(r.status)}</StatusBadge>
                      {payment && <StatusBadge tone={payment.tone} variant="outline" size="sm">{payment.label}</StatusBadge>}
                      {r.pending_approvals > 0 && <StatusBadge tone="amber" size="sm">{r.pending_approvals} por aprobar</StatusBadge>}
                    </td>
                    <td className="hsa-num">{r.final_price !== null ? formatSoles(r.final_price) : '—'}</td>
                    <td className="hsa-num">{formatSoles(r.amount_paid)}</td>
                    {showCosts && <td className="hsa-num">{formatSoles(r.items_cost)}</td>}
                    {showCosts && <td className="hsa-num">{formatSoles(r.labor_cost)}{r.labor_hours ? <small className="hsx-item-meta">{r.labor_hours} h{r.helper_name ? ' · con ayudante' : ''}</small> : null}</td>}
                    {isGerente && <td className="hsa-num">{formatSoles(r.other_costs)}</td>}
                    {isGerente && <td className="hsa-num">{formatSoles(r.total_cost)}</td>}
                    {isGerente && <td className={`hsa-num ${r.profit < 0 ? 'hsx-negative' : ''}`}><strong>{r.profit !== null ? formatSoles(r.profit) : '—'}</strong>{r.margin !== null ? <small className="hsx-item-meta">{r.margin}%</small> : null}</td>}
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>Total de esta página ({rows.length})</td>
                <td className="hsa-num">{formatSoles(totals.price)}</td>
                <td className="hsa-num">{formatSoles(totals.paid)}</td>
                {showCosts && <td className="hsa-num">{formatSoles(totals.items)}</td>}
                {showCosts && <td className="hsa-num">{formatSoles(totals.labor)}</td>}
                {isGerente && <td className="hsa-num">{formatSoles(totals.other)}</td>}
                {isGerente && <td className="hsa-num">{formatSoles(totals.cost)}</td>}
                {isGerente && <td className="hsa-num"><strong>{formatSoles(totals.profit)}</strong></td>}
              </tr>
            </tfoot>
          </table>
        </TopScrollContainer>
      )}

      <TablePagination pagination={pagination} onPageChange={setPage} itemLabel="servicios" disabled={loading} />

      {openId && (
        <RequestDetailModal
          key={openId}
          requestId={openId}
          role={role}
          settings={settings}
          liveTick={liveTick}
          onClose={closeRequest}
          onUpdated={() => load({ silent: true })}
        />
      )}
    </div>
  );
};

export const HomeServiceCostsPage = () => <HomeServiceHistoryPage variant="costs" />;

export default HomeServiceHistoryPage;
