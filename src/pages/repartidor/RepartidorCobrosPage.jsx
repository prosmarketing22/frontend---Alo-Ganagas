// ============================================================
// COBROS (repartidor) — cobro de deuda y devolución de envases unificados (réplica de 6.png)
// Un solo botón por cliente abre "Cobro y Devolución": dinero, balones vacíos y bidones vacíos
// en una sola operación (cualquier combinación; lo que no se usa queda en cero).
// Pestaña "Historial de Cobros" (réplica de 1.png): los cobros propios y los de los demás
// repartidores, solo lectura (?vista=historial la abre directamente).
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { collectionService } from '../../services/collectionService';
import { CbIcon } from '../../components/repartidor/collection/CollectionIcons';
import { CollectionCustomerCard } from '../../components/repartidor/collection/CollectionCustomerCard';
import { CollectionModal } from '../../components/repartidor/collection/CollectionModal';
import { CollectionHistory } from '../../components/repartidor/collection/history/CollectionHistory';
import {
  formatDayLabel, formatTimeLima, fullAddress, initials, limaDateKey, methodLabel, money, unitLabel
} from '../../components/repartidor/collection/collectionUtils';
import '../../styles/components/collection.css';

/** Pestaña ↔ ?vista= en la URL (conserva la pestaña al volver a la página) */
const TAB_BY_VIEW = { pagados: 'paid', historial: 'history' };
const VIEW_BY_TAB = { paid: 'pagados', history: 'historial' };

const FILTERS = [
  { key: 'ALL', label: 'Todos' },
  { key: 'DEBT', label: 'Con deuda' },
  { key: 'BALLOONS', label: 'Con balones' },
  { key: 'BIDONS', label: 'Con bidones' },
  { key: 'MINE', label: 'Asignados a mí' }
];

const applyFilter = (list, filter, userId) => {
  switch (filter) {
    case 'DEBT': return list.filter((c) => c.pending_debt > 0);
    case 'BALLOONS': return list.filter((c) => c.balloons_pending > 0);
    case 'BIDONS': return list.filter((c) => c.bidons_pending > 0);
    case 'MINE': return list.filter((c) => c.assigned_to === userId);
    default: return list;
  }
};

// Una tarjeta por operación CD- o por registro de otro flujo (cobro de crédito anterior, cobro o
// devolución en la entrega de un pedido). En estos últimos solo se muestra el saldo que se guardó.
const OperationCard = ({ op }) => {
  const isLegacy = op.source === 'LEGACY';
  const after = [];
  if (op.debt_after !== null && op.debt_after !== undefined) after.push(<>Queda debiendo <b>{money(op.debt_after)}</b></>);
  if (op.balloons_after !== null && op.balloons_after !== undefined) after.push(unitLabel(op.balloons_after, 'balón', 'balones'));
  if (op.bidons_after !== null && op.bidons_after !== undefined) after.push(unitLabel(op.bidons_after, 'bidón', 'bidones'));

  return (
    <article className={`cb-op ${isLegacy ? 'cb-op--legacy' : ''}`}>
      <header className="cb-op__head">
        <span className="cb-avatar cb-avatar--sm" aria-hidden="true">{initials(op.customer_name)}</span>
        <div className="cb-op__who">
          <strong>{fullAddress(op.customer_address, op.customer_district) || 'Sin dirección'}</strong>
          <span>{op.customer_name}</span>
        </div>
        <div className="cb-op__meta">
          <span className="cb-op__time"><CbIcon name="clock" size={13} />{formatTimeLima(op.date_time_registration)}</span>
          {(op.operation_number || op.order_number) && (
            <span className={`cb-op__number ${isLegacy ? 'cb-op__number--legacy' : ''}`}>{op.operation_number || op.order_number}</span>
          )}
        </div>
      </header>
      <div className="cb-op__chips">
        {isLegacy && op.origin_label && <span className="cb-chip cb-chip--origin">{op.origin_label}</span>}
        {op.amount > 0 && <span className="cb-chip cb-chip--money"><CbIcon name="wallet" size={14} />{money(op.amount)} · {methodLabel(op.payment_method)}</span>}
        {op.balloons_returned > 0 && <span className="cb-chip cb-chip--balloon"><CbIcon name="balloon" size={14} />{unitLabel(op.balloons_returned, 'balón', 'balones')}</span>}
        {op.bidons_returned > 0 && <span className="cb-chip cb-chip--bidon"><CbIcon name="bidon" size={14} />{unitLabel(op.bidons_returned, 'bidón', 'bidones')}</span>}
      </div>
      {after.length > 0 && (
        <p className="cb-op__after">
          {after.map((part, i) => <span key={i}>{i > 0 && ' · '}{part}</span>)}
        </p>
      )}
    </article>
  );
};

export const RepartidorCobrosPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTabState] = useState(() => TAB_BY_VIEW[searchParams.get('vista')] || 'pending');
  // El historial queda montado al cambiar de pestaña: conserva búsqueda, filtros y páginas cargadas
  const [historyVisited, setHistoryVisited] = useState(tab === 'history');
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [filterOpen, setFilterOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [operations, setOperations] = useState([]);
  const [opsLoading, setOpsLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const requestRef = useRef(0);
  const filterRef = useRef(null);

  const setTab = useCallback((next) => {
    setTabState(next);
    if (next === 'history') setHistoryVisited(true);
    setSearchParams(VIEW_BY_TAB[next] ? { vista: VIEW_BY_TAB[next] } : {}, { replace: true });
  }, [setSearchParams]);

  const loadCustomers = useCallback(async (term = '') => {
    const id = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await collectionService.listCustomers(term);
      if (id === requestRef.current) setCustomers(response.data?.customers || []);
    } catch (err) {
      if (id === requestRef.current) setError(err.message || 'No se pudo cargar la lista de cobros');
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, []);

  const loadOperations = useCallback(async () => {
    setOpsLoading(true);
    try {
      const response = await collectionService.listMine(7);
      setOperations(response.data || []);
    } catch {
      setOperations([]);
    } finally {
      setOpsLoading(false);
    }
  }, []);

  // Búsqueda en el servidor con una pausa breve
  useEffect(() => {
    const timer = setTimeout(() => loadCustomers(search.trim()), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [search, loadCustomers]);

  useEffect(() => { if (tab === 'paid') loadOperations(); }, [tab, loadOperations]);

  // Cerrar el menú de filtros al tocar fuera
  useEffect(() => {
    if (!filterOpen) return undefined;
    const onDown = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [filterOpen]);

  const visible = useMemo(() => applyFilter(customers, filter, user?.id), [customers, filter, user?.id]);
  const totals = useMemo(() => visible.reduce((acc, c) => ({
    debt: acc.debt + c.pending_debt,
    balloons: acc.balloons + c.balloons_pending,
    bidons: acc.bidons + c.bidons_pending
  }), { debt: 0, balloons: 0, bidons: 0 }), [visible]);

  const groupedOps = useMemo(() => {
    const map = new Map();
    operations.forEach((op) => {
      const key = limaDateKey(op.date_time_registration);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(op);
    });
    return [...map.entries()];
  }, [operations]);

  const handleRegistered = () => {
    loadCustomers(search.trim());
    loadOperations();
    setHistoryRefreshKey((k) => k + 1);
  };

  return (
    <div className="cb-page">
      <header className="cb-hero">
        <span className="cb-hero__icon" aria-hidden="true"><CbIcon name="wallet" size={30} strokeWidth={1.8} /></span>
        <div className="cb-hero__text">
          <h1>Cobros</h1>
          <p>Gestiona cobros y devoluciones de dinero, balones vacíos y bidones de agua.</p>
        </div>
        <button
          type="button"
          className={`cb-hero__history ${tab === 'history' ? 'is-on' : ''}`}
          onClick={() => setTab('history')}
          aria-label="Abrir el historial de cobros"
        >
          <CbIcon name="note" size={24} strokeWidth={1.9} />
          <span>
            <b>Historial de Cobros</b>
            <small>Consulta todos los cobros realizados.</small>
          </span>
        </button>
      </header>

      {tab !== 'history' && (
      <div className="cb-toolbar">
        <label className="cb-search">
          <CbIcon name="search" size={20} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente..."
            aria-label="Buscar cliente por nombre, celular o dirección"
          />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Limpiar búsqueda"><CbIcon name="close" size={16} /></button>}
        </label>
        <div className="cb-filter" ref={filterRef}>
          <button
            type="button"
            className={`cb-filter__btn ${filter !== 'ALL' ? 'is-active' : ''}`}
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            aria-label="Filtrar clientes"
          >
            <CbIcon name="filter" size={20} strokeWidth={2.2} />
            {filter !== 'ALL' && <span className="cb-filter__dot" />}
          </button>
          {filterOpen && (
            <div className="cb-filter__menu" role="menu">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={filter === f.key}
                  className={filter === f.key ? 'is-on' : ''}
                  onClick={() => { setFilter(f.key); setFilterOpen(false); setTab('pending'); }}
                >
                  {f.label}
                  {filter === f.key && <CbIcon name="check" size={16} strokeWidth={2.6} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      <div className="cb-tabs cb-tabs--3" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'is-on' : ''} onClick={() => setTab('pending')}>
          Pendientes ({visible.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'paid'} className={tab === 'paid' ? 'is-on' : ''} onClick={() => setTab('paid')}>
          Pagados
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={`cb-tabs__history ${tab === 'history' ? 'is-on' : ''}`} onClick={() => setTab('history')}>
          <CbIcon name="history" size={18} strokeWidth={2.2} />
          <span>Historial<span className="cb-tabs__long"> de Cobros</span></span>
        </button>
      </div>

      {tab === 'pending' && (
        <>
          {!loading && visible.length > 0 && (
            <div className="cb-totals">
              <span><b>{visible.length}</b> {visible.length === 1 ? 'cliente' : 'clientes'}</span>
              <span className="cb-totals__debt"><b>{money(totals.debt)}</b> por cobrar</span>
              <span className="cb-totals__balloon"><CbIcon name="balloon" size={15} /><b>{totals.balloons}</b> balones</span>
              <span className="cb-totals__bidon"><CbIcon name="bidon" size={15} /><b>{totals.bidons}</b> bidones</span>
              {filter !== 'ALL' && (
                <button type="button" className="cb-totals__filter" onClick={() => setFilter('ALL')}>
                  {FILTERS.find((f) => f.key === filter)?.label} <CbIcon name="close" size={13} />
                </button>
              )}
            </div>
          )}

          {error ? (
            <div className="cb-state">
              <CbIcon name="alert" size={30} />
              <p>{error}</p>
              <button type="button" className="cb-btn-soft" onClick={() => loadCustomers(search.trim())}><CbIcon name="refresh" size={16} /> Reintentar</button>
            </div>
          ) : loading && customers.length === 0 ? (
            <div className="cb-list">
              {[0, 1, 2].map((i) => <div key={i} className="cb-card cb-card--skeleton" />)}
            </div>
          ) : visible.length === 0 ? (
            <div className="cb-state">
              <span className="cb-state__ok"><CbIcon name="checkCircle" size={34} /></span>
              <p>{search || filter !== 'ALL' ? 'Ningún cliente coincide con la búsqueda o el filtro.' : 'No hay cobros ni envases pendientes. ¡Todo al día!'}</p>
            </div>
          ) : (
            <div className={`cb-list ${loading ? 'cb-list--loading' : ''}`}>
              {visible.map((customer) => (
                <CollectionCustomerCard key={customer.id} customer={customer} currentUserId={user?.id} onOpen={(c) => setSelectedId(c.id)} />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'paid' && (
        opsLoading && operations.length === 0 ? (
          <div className="cb-state"><span className="cb-spinner" /><p>Cargando tus cobros…</p></div>
        ) : operations.length === 0 ? (
          <div className="cb-state">
            <CbIcon name="wallet" size={32} />
            <p>Aún no registras cobros ni devoluciones en los últimos 7 días.</p>
          </div>
        ) : (
          <div className="cb-paid">
            {groupedOps.map(([day, ops]) => {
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
                    {ops.map((op) => <OperationCard key={`${op.source || 'OPERATION'}-${op.id}`} op={op} />)}
                  </div>
                </section>
              );
            })}
          </div>
        )
      )}

      {/* Historial de Cobros: Mis cobros / Todos los cobros (solo lectura) */}
      {historyVisited && (
        <div hidden={tab !== 'history'}>
          <CollectionHistory refreshKey={historyRefreshKey} />
        </div>
      )}

      {selectedId && (
        <CollectionModal
          customerId={selectedId}
          currentUserId={user?.id}
          onClose={() => setSelectedId(null)}
          onRegistered={handleRegistered}
        />
      )}
    </div>
  );
};

export default RepartidorCobrosPage;
