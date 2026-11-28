import { useCallback, useEffect, useState } from 'react';
import { StatusBadge, TablePagination, UiButton } from '../ui';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { DateRangePicker } from '../common/DateRangePicker';
import { collectionService } from '../../services/collectionService';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../features/socket/SocketContext';
import { CbIcon } from '../repartidor/collection/CollectionIcons';
import { methodLabel, money, unitLabel } from '../repartidor/collection/collectionUtils';
import '../../styles/components/collectionsReport.css';

/**
 * COBROS Y DEVOLUCIONES (Gerencia y Base)
 * Consulta por separado: ingresos por cobranzas, devoluciones de balones y de bidones, lo que
 * sigue pendiente (dinero, balones, bidones) y lo que hizo cada repartidor. Sale de los
 * movimientos reales (abonos y devoluciones), incluidos los que no vienen del flujo unificado.
 */

const TYPES = [
  { key: 'ALL', label: 'Todos' },
  { key: 'MONEY', label: 'Cobros de dinero' },
  { key: 'BALLOONS', label: 'Devoluciones de balones' },
  { key: 'BIDONS', label: 'Devoluciones de bidones' }
];

const KIND = {
  MONEY: { label: 'Cobro', tone: 'green', icon: 'wallet' },
  BALLOONS: { label: 'Balones', tone: 'amber', icon: 'balloon' },
  BIDONS: { label: 'Bidones', tone: 'blue', icon: 'bidon' }
};

const limaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const dateTime = (value) => (value
  ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value))
  : '—');

const Kpi = ({ tone, icon, label, value, sub, children }) => (
  <div className={`crp-kpi crp-kpi--${tone}`}>
    <span className="crp-kpi__icon"><CbIcon name={icon} size={20} strokeWidth={2} /></span>
    <div className="crp-kpi__body">
      <span className="crp-kpi__label">{label}</span>
      <strong className="crp-kpi__value">{value}</strong>
      {sub && <span className="crp-kpi__sub">{sub}</span>}
      {children}
    </div>
  </div>
);

export const CollectionsReturnsReport = () => {
  const today = limaToday();
  const [filters, setFilters] = useState({ date_from: `${today.slice(0, 7)}-01`, date_to: today, user_id: '', type: 'ALL' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deliverers, setDeliverers] = useState([]);
  const { socket } = useSocket();

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await collectionService.getReport({ ...filters, page, limit: 25 });
      setData(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar el reporte');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    orderService.getDeliverers().then((r) => setDeliverers(r.data || [])).catch(() => setDeliverers([]));
  }, []);

  // Un repartidor confirmó un cobro/devolución: refrescar al instante
  useEffect(() => {
    if (!socket) return undefined;
    const onRegistered = () => load();
    socket.on('customer_collection_registered', onRegistered);
    return () => socket.off('customer_collection_registered', onRegistered);
  }, [socket, load]);

  const setFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const m = data?.money;
  const pending = data?.pending;

  return (
    <div className={`crp ${loading ? 'crp--loading' : ''}`}>
      <div className="crp-filters">
        <div className="crp-filters__date">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => setFilter({ date_from: startDate, date_to: endDate })}
            placeholder="Todo el historial"
          />
        </div>
        <select className="crp-select" value={filters.user_id} onChange={(e) => setFilter({ user_id: e.target.value })} aria-label="Repartidor">
          <option value="">Todos los repartidores</option>
          {deliverers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
        </select>
        <div className="crp-types" role="radiogroup" aria-label="Tipo de movimiento">
          {TYPES.map((t) => (
            <button key={t.key} type="button" role="radio" aria-checked={filters.type === t.key}
              className={filters.type === t.key ? 'is-on' : ''} onClick={() => setFilter({ type: t.key })}>
              {t.label}
            </button>
          ))}
        </div>
        <UiButton variant="ghost" size="sm" icon="refresh" onClick={load} disabled={loading}>Actualizar</UiButton>
      </div>

      {error && <p className="crp-error">{error}</p>}

      {data && (
        <>
          <div className="crp-group">
            <h3 className="crp-group__title">En el periodo</h3>
            <div className="crp-kpis">
              <Kpi tone="green" icon="wallet" label="Ingresos por cobranzas" value={money(m.total)} sub={`${m.operations} cobro(s) · ${m.customers} cliente(s)`}>
                {m.by_method.length > 0 && (
                  <span className="crp-methods">
                    {m.by_method.map((x) => <span key={x.method}>{methodLabel(x.method)} <b>{money(x.total)}</b></span>)}
                  </span>
                )}
              </Kpi>
              <Kpi tone="orange" icon="balloon" label="Balones devueltos" value={unitLabel(data.returns.BALON_GAS.quantity, 'balón', 'balones')} sub={`${data.returns.BALON_GAS.customers} cliente(s)`} />
              <Kpi tone="blue" icon="bidon" label="Bidones devueltos" value={unitLabel(data.returns.BIDON_AGUA.quantity, 'bidón', 'bidones')} sub={`${data.returns.BIDON_AGUA.customers} cliente(s)`} />
            </div>
          </div>

          <div className="crp-group">
            <h3 className="crp-group__title">Pendiente hoy</h3>
            <div className="crp-kpis">
              <Kpi tone="red" icon="cash" label="Deudas pendientes" value={money(pending.debt)} sub={`${pending.debt_customers} cliente(s) con deuda`} />
              <Kpi tone="orange-soft" icon="balloon" label="Balones por devolver" value={unitLabel(pending.balloons, 'balón', 'balones')} sub={`${pending.balloon_customers} cliente(s)`} />
              <Kpi tone="blue-soft" icon="bidon" label="Bidones por devolver" value={unitLabel(pending.bidons, 'bidón', 'bidones')} sub={`${pending.bidon_customers} cliente(s)`} />
            </div>
          </div>

          <section className="crp-card">
            <header className="crp-card__head"><CbIcon name="user" size={18} /><h3>Movimientos por repartidor</h3></header>
            {data.by_user.length === 0 ? <p className="crp-empty">Sin movimientos en el periodo.</p> : (
              <div className="crp-table-wrap">
                <table className="crp-table">
                  <thead>
                    <tr><th>Repartidor</th><th className="num">Cobros</th><th className="num">Monto cobrado</th><th className="num">Balones</th><th className="num">Bidones</th><th className="num">Clientes</th><th>Último movimiento</th></tr>
                  </thead>
                  <tbody>
                    {data.by_user.map((u) => (
                      <tr key={u.user_id || 'none'}>
                        <td><strong>{u.user_name || 'Sin repartidor'}</strong></td>
                        <td className="num">{u.collections}</td>
                        <td className="num"><b className="crp-green">{money(u.amount)}</b></td>
                        <td className="num"><b className="crp-orange">{u.balloons}</b></td>
                        <td className="num"><b className="crp-blue">{u.bidons}</b></td>
                        <td className="num">{u.customers}</td>
                        <td>{dateTime(u.last_movement_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="crp-card">
            <header className="crp-card__head">
              <CbIcon name="note" size={18} />
              <h3>Movimientos {filters.type !== 'ALL' && <small>· {TYPES.find((t) => t.key === filters.type)?.label}</small>}</h3>
              <span className="crp-card__count">{data.pagination.total}</span>
            </header>
            {data.movements.length === 0 ? <p className="crp-empty">No hay movimientos con estos filtros.</p> : (
              <div className="crp-table-wrap">
                <table className="crp-table crp-table--movements">
                  <thead>
                    <tr><th>Fecha y hora</th><th>Tipo</th><th>Cliente</th><th>Repartidor</th><th className="num">Cobrado / recibido</th><th>Cómo queda el cliente</th><th>Operación</th></tr>
                  </thead>
                  <tbody>
                    {data.movements.map((mv) => {
                      const kind = KIND[mv.kind];
                      return (
                        <tr key={`${mv.kind}-${mv.ref_id}`}>
                          <td className="nowrap">{dateTime(mv.moved_at)}</td>
                          <td><StatusBadge tone={kind.tone} size="sm">{kind.label}</StatusBadge></td>
                          <td className="crp-customer">
                            <CustomerIdentity address={mv.customer_address} district={mv.customer_district} name={mv.customer_name} size="sm" />
                          </td>
                          <td>{mv.user_name || '—'}</td>
                          <td className="num">
                            {mv.kind === 'MONEY'
                              ? <><b className="crp-green">{money(mv.amount)}</b><span className="crp-sub">{methodLabel(mv.payment_method)}</span></>
                              : <><b className={mv.kind === 'BALLOONS' ? 'crp-orange' : 'crp-blue'}>{unitLabel(mv.quantity, 'unid.', 'unid.')}</b>{mv.warehouse_name && <span className="crp-sub">a {mv.warehouse_name}</span>}</>}
                          </td>
                          <td>
                            {mv.kind === 'MONEY' && <span>Debe <b>{money(mv.balance_after)}</b></span>}
                            {mv.kind === 'BALLOONS' && mv.balloons_after !== null && <span>Debe <b>{unitLabel(mv.balloons_after, 'balón', 'balones')}</b></span>}
                            {mv.kind === 'BIDONS' && mv.bidons_after !== null && <span>Debe <b>{unitLabel(mv.bidons_after, 'bidón', 'bidones')}</b></span>}
                          </td>
                          <td>{mv.operation_number ? <span className="crp-op">{mv.operation_number}</span> : <span className="crp-sub">—</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <TablePagination pagination={data.pagination} onPageChange={setPage} itemLabel="movimientos" disabled={loading} />
          </section>
        </>
      )}
    </div>
  );
};

export default CollectionsReturnsReport;
