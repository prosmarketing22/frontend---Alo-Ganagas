import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KpiCard, KpiGrid, TablePagination, UiButton } from '../ui';
import { DateRangePicker } from '../common/DateRangePicker';
import { collectionService } from '../../services/collectionService';
import { orderService } from '../../services/orderService';
import { CbIcon } from '../repartidor/collection/CollectionIcons';
import {
  formatDayLabel, formatTimeLima, fullAddress, initials, limaDateKey, methodLabel, money, unitLabel
} from '../repartidor/collection/collectionUtils';

/**
 * PAGADOS (Gerencia/Base): todo lo cobrado y recibido — operaciones de cobro y devolución (CD-)
 * del repartidor o registradas desde aquí, y los cobros/devoluciones de otros flujos — agrupado
 * por día como en la pestaña Pagados del repartidor, con totales del periodo y por repartidor.
 */

const TYPES = [
  { key: 'ALL', label: 'Todos' },
  { key: 'MONEY', label: 'Cobros' },
  { key: 'BALLOONS', label: 'Balones' },
  { key: 'BIDONS', label: 'Bidones' }
];

const limaToday = () => limaDateKey(Date.now());

const PaidCard = ({ op }) => {
  const isLegacy = op.source === 'LEGACY';
  const after = [];
  if (op.debt_after !== null && op.debt_after !== undefined) after.push(<>Queda debiendo <b>{money(op.debt_after)}</b></>);
  if (op.balloons_after !== null && op.balloons_after !== undefined) after.push(unitLabel(op.balloons_after, 'balón', 'balones'));
  if (op.bidons_after !== null && op.bidons_after !== undefined) after.push(unitLabel(op.bidons_after, 'bidón', 'bidones'));
  const number = op.operation_number || op.order_number;

  return (
    <article className={`cb-op cc-op ${isLegacy ? 'cb-op--legacy' : ''}`}>
      <header className="cb-op__head">
        <span className="cb-avatar cb-avatar--sm" aria-hidden="true">{initials(op.customer_name)}</span>
        <div className="cb-op__who">
          <strong>{fullAddress(op.customer_address, op.customer_district) || 'Sin dirección'}</strong>
          <span>{op.customer_name}</span>
        </div>
        <div className="cb-op__meta">
          <span className="cb-op__time"><CbIcon name="clock" size={13} />{formatTimeLima(op.moved_at)}</span>
          {number && <span className={`cb-op__number ${isLegacy ? 'cb-op__number--legacy' : ''}`}>{number}</span>}
        </div>
      </header>
      <div className="cb-op__chips">
        {isLegacy && op.origin_label && <span className="cb-chip cb-chip--origin">{op.origin_label}</span>}
        {op.amount > 0 && <span className="cb-chip cb-chip--money"><CbIcon name="wallet" size={14} />{money(op.amount)} · {methodLabel(op.payment_method)}</span>}
        {op.balloons_returned > 0 && <span className="cb-chip cb-chip--balloon"><CbIcon name="balloon" size={14} />{unitLabel(op.balloons_returned, 'balón', 'balones')}</span>}
        {op.bidons_returned > 0 && <span className="cb-chip cb-chip--bidon"><CbIcon name="bidon" size={14} />{unitLabel(op.bidons_returned, 'bidón', 'bidones')}</span>}
      </div>
      <p className="cc-op__by">
        <CbIcon name="user" size={13} />
        <span><b>{op.user_name || 'Sin repartidor'}</b>{op.registered_by_other && op.registered_by_name && <> · registrado por {op.registered_by_name}</>}</span>
      </p>
      {after.length > 0 && (
        <p className="cb-op__after">
          {after.map((part, i) => <span key={i}>{i > 0 && ' · '}{part}</span>)}
        </p>
      )}
    </article>
  );
};

export const CreditsPaidTab = ({ search = '', refreshKey = 0 }) => {
  const today = limaToday();
  const [filters, setFilters] = useState({ date_from: `${today.slice(0, 7)}-01`, date_to: today, user_id: '', type: 'ALL' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deliverers, setDeliverers] = useState([]);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await collectionService.listStaffOperations({ ...filters, search: search.trim(), page, limit: 30 });
      if (id === requestRef.current) setData(response.data);
    } catch (err) {
      if (id === requestRef.current) setError(err.message || 'No se pudieron cargar los cobros');
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, [filters, search, page]);

  useEffect(() => { load(); }, [load, refreshKey]);
  useEffect(() => { setPage(1); }, [search]);

  useEffect(() => {
    orderService.getDeliverers().then((r) => setDeliverers(r.data || [])).catch(() => setDeliverers([]));
  }, []);

  const setFilter = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  const groups = useMemo(() => {
    const map = new Map();
    (data?.operations || []).forEach((op) => {
      const key = limaDateKey(op.moved_at);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(op);
    });
    return [...map.entries()];
  }, [data]);

  const t = data?.totals;

  return (
    <div className={`cc-paid ${loading ? 'cc-paid--loading' : ''}`}>
      <div className="cc-paid__filters">
        <div className="cc-paid__date">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => setFilter({ date_from: startDate, date_to: endDate })}
            placeholder="Todo el historial"
          />
        </div>
        <span className="cb-select cb-select--sm cc-paid__user">
          <select value={filters.user_id} onChange={(e) => setFilter({ user_id: e.target.value })} aria-label="Repartidor">
            <option value="">Todos los repartidores</option>
            {deliverers.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}
          </select>
          <CbIcon name="chevronDown" size={16} />
        </span>
        <div className="cc-chips" role="radiogroup" aria-label="Tipo de registro">
          {TYPES.map((x) => (
            <button
              key={x.key}
              type="button"
              role="radio"
              aria-checked={filters.type === x.key}
              className={filters.type === x.key ? 'is-on' : ''}
              onClick={() => setFilter({ type: x.key })}
            >
              {x.label}
            </button>
          ))}
        </div>
        <UiButton variant="ghost" size="sm" icon="refresh" onClick={load} disabled={loading}>Actualizar</UiButton>
      </div>

      {error && <div className="cb-alert cb-alert--amber"><CbIcon name="alert" size={18} /><span>{error}</span></div>}

      {t && (
        <KpiGrid className="cc-paid__kpis">
          <KpiCard
            tone="green"
            icon={<CbIcon name="wallet" size={24} />}
            label="Cobrado en el periodo"
            value={money(t.amount)}
            valueTone="green"
            caption={(
              <>
                {t.collections} cobro(s) · {t.money_customers} cliente(s)
                {t.by_method.length > 0 && (
                  <span className="cc-methods">
                    {t.by_method.map((m) => <span key={m.method}>{methodLabel(m.method)} <b>{money(m.total)}</b></span>)}
                  </span>
                )}
              </>
            )}
          />
          <KpiCard tone="orange" icon={<CbIcon name="balloon" size={24} />} label="Balones recibidos" value={t.balloons} caption={`${t.balloon_customers} cliente(s)`} />
          <KpiCard tone="blue" icon={<CbIcon name="bidon" size={24} />} label="Bidones recibidos" value={t.bidons} caption={`${t.bidon_customers} cliente(s)`} />
          <KpiCard tone="violet" icon={<CbIcon name="note" size={24} />} label="Registros" value={t.records} caption="Cobros y devoluciones" />
        </KpiGrid>
      )}

      {data?.by_user?.length > 0 && (
        <section className="cc-card-box">
          <header className="cc-card-box__head"><CbIcon name="user" size={17} /><h3>Por repartidor</h3></header>
          <div className="cc-table-wrap">
            <table className="cc-table">
              <thead>
                <tr>
                  <th>Repartidor / usuario</th>
                  <th className="num">Cobros</th>
                  <th className="num">Monto cobrado</th>
                  <th className="num">Balones</th>
                  <th className="num">Bidones</th>
                  <th className="num">Clientes</th>
                  <th>Último registro</th>
                </tr>
              </thead>
              <tbody>
                {data.by_user.map((u) => (
                  <tr key={u.user_id || 'none'}>
                    <td><strong>{u.user_name || 'Sin repartidor'}</strong></td>
                    <td className="num">{u.collections}</td>
                    <td className="num"><b className="cc-green">{money(u.amount)}</b></td>
                    <td className="num"><b className="cc-orange">{u.balloons}</b></td>
                    <td className="num"><b className="cc-blue">{u.bidons}</b></td>
                    <td className="num">{u.customers}</td>
                    <td className="nowrap">{u.last_movement_at ? `${formatDayLabel(limaDateKey(u.last_movement_at))} · ${formatTimeLima(u.last_movement_at)}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {loading && !data ? (
        <div className="cb-state"><span className="cb-spinner" /><p>Cargando cobros y devoluciones…</p></div>
      ) : data && data.operations.length === 0 ? (
        <div className="cb-state">
          <CbIcon name="wallet" size={32} />
          <p>{search ? 'Ningún cobro o devolución coincide con la búsqueda.' : 'No hay cobros ni devoluciones con estos filtros.'}</p>
        </div>
      ) : data && (
        <div className="cb-paid">
          {groups.map(([day, ops]) => {
            const dayMoney = ops.reduce((s, o) => s + o.amount, 0);
            const dayBalloons = ops.reduce((s, o) => s + o.balloons_returned, 0);
            const dayBidons = ops.reduce((s, o) => s + o.bidons_returned, 0);
            return (
              <section key={day} className="cb-day">
                <header className="cb-day__head">
                  <h3>{formatDayLabel(day)}</h3>
                  <span>{money(dayMoney)} · {unitLabel(dayBalloons, 'balón', 'balones')} · {unitLabel(dayBidons, 'bidón', 'bidones')}</span>
                </header>
                <div className="cb-list">
                  {ops.map((op) => <PaidCard key={`${op.source}-${op.ref}`} op={op} />)}
                </div>
              </section>
            );
          })}
          <TablePagination pagination={data.pagination} onPageChange={setPage} itemLabel="registros" disabled={loading} />
        </div>
      )}
    </div>
  );
};

export default CreditsPaidTab;
