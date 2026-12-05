// ============================================================
// COBROS (repartidor) — cobro de deuda y devolución de envases unificados (réplica de 6.png)
// Un solo botón por cliente abre "Cobro y Devolución": dinero, balones vacíos y bidones vacíos
// en una sola operación (cualquier combinación; lo que no se usa queda en cero).
// Dos pestañas: Pendientes | Historial de Pagos (réplica de 1.png). El historial une lo que
// antes eran "Pagados" (Mis cobros) e "Historial" (Todos los cobros), solo lectura.
// ?vista=historial lo abre directamente; ?vista=pagados (enlace anterior) lo abre en "Mis cobros".
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../features/auth/useAuth';
import { collectionService } from '../../services/collectionService';
import { CbIcon } from '../../components/repartidor/collection/CollectionIcons';
import { CollectionCustomerCard } from '../../components/repartidor/collection/CollectionCustomerCard';
import { CollectionModal } from '../../components/repartidor/collection/CollectionModal';
import { CollectionHistory } from '../../components/repartidor/collection/history/CollectionHistory';
import { money } from '../../components/repartidor/collection/collectionUtils';
import '../../styles/components/collection.css';

/** Pestaña ↔ ?vista= en la URL (conserva la pestaña al volver a la página) */
const TAB_BY_VIEW = { pagados: 'history', historial: 'history' };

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

export const RepartidorCobrosPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTabState] = useState(() => TAB_BY_VIEW[searchParams.get('vista')] || 'pending');
  // El enlace anterior a "Pagados" (?vista=pagados) abre el historial en "Mis cobros"
  const [historyScope] = useState(() => (searchParams.get('vista') === 'pagados' ? 'mine' : 'all'));
  // El historial queda montado al cambiar de pestaña: conserva búsqueda, filtros y páginas cargadas
  const [historyVisited, setHistoryVisited] = useState(tab === 'history');
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [filterOpen, setFilterOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const requestRef = useRef(0);
  const filterRef = useRef(null);

  const setTab = useCallback((next) => {
    setTabState(next);
    if (next === 'history') setHistoryVisited(true);
    setSearchParams(next === 'history' ? { vista: 'historial' } : {}, { replace: true });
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

  // Búsqueda en el servidor con una pausa breve
  useEffect(() => {
    const timer = setTimeout(() => loadCustomers(search.trim()), search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [search, loadCustomers]);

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

  const handleRegistered = () => {
    loadCustomers(search.trim());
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
          aria-label="Abrir el historial de pagos"
        >
          <CbIcon name="note" size={24} strokeWidth={1.9} />
          <span>
            <b>Historial de Pagos</b>
            <small>Pagos, devoluciones y envases.</small>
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

      <div className="cb-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'is-on' : ''} onClick={() => setTab('pending')}>
          Pendientes ({visible.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'history'} className={`cb-tabs__history ${tab === 'history' ? 'is-on' : ''}`} onClick={() => setTab('history')}>
          <CbIcon name="history" size={18} strokeWidth={2.2} />
          <span>Historial de Pagos</span>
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

      {/* Historial de Pagos: pagos, devoluciones y envases (Todos / Mis cobros), solo lectura */}
      {historyVisited && (
        <div hidden={tab !== 'history'}>
          <CollectionHistory
            refreshKey={historyRefreshKey}
            initialScope={historyScope}
            onBack={() => setTab('pending')}
          />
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
