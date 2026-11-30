// ============================================================
// CRÉDITOS Y COBROS (Gerencia y Base) — réplica de 2.png
// Un solo módulo para deudas, balones vacíos y bidones vacíos de todos los clientes, con el mismo
// registro unificado que los Cobros del repartidor (operación CD-: dinero + envases, todo o nada).
// Cada cliente: Cobrar · Recojo de balón · Recojo de bidón · Ver detalle.
// ============================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../features/auth/useAuth';
import { useSocket } from '../../features/socket/SocketContext';
import { collectionService } from '../../services/collectionService';
import { useCustomerCreditApi } from '../../hooks/useApi/useCustomerCreditApi';
import { KpiCard, KpiGrid, PageHeader, TablePagination, UiButton } from '../../components/ui';
import { CbIcon } from '../../components/repartidor/collection/CollectionIcons';
import { CollectionModal } from '../../components/repartidor/collection/CollectionModal';
import { money } from '../../components/repartidor/collection/collectionUtils';
import { CreditCollectionCard } from '../../components/credits/CreditCollectionCard';
import { CustomerCollectionDetail } from '../../components/credits/CustomerCollectionDetail';
import { CreditsPaidTab } from '../../components/credits/CreditsPaidTab';
import { CreditsAdjustmentModal } from '../../components/credits/CreditsAdjustmentModal';
import { CreditsLimitModal } from '../../components/credits/CreditsLimitModal';
import { canEditPaymentBehavior } from '../../utils/customerProfile';
import '../../styles/components/collection.css';
import '../../styles/components/customerCredits.css'; // modales de ajuste manual y límite de crédito
import '../../styles/components/creditsCollections.css';

const FILTERS = [
  { key: 'ALL', label: 'Todos los pendientes' },
  { key: 'DEBT', label: 'Con deuda' },
  { key: 'OVERDUE', label: 'Deuda vencida' },
  { key: 'DUE_SOON', label: 'Por vencer (3 días)' },
  { key: 'BALLOONS', label: 'Con balones por devolver' },
  { key: 'BIDONS', label: 'Con bidones por devolver' },
  { key: 'RISK', label: 'Riesgo de cobranza' },
  { key: 'ASSIGNED', label: 'Con cobro asignado' }
];

const PAGE_SIZE = 24;

export const CustomerCreditsPage = () => {
  const { user, getUserRole } = useAuth();
  const canRateBehavior = canEditPaymentBehavior(getUserRole());
  const { socket } = useSocket();
  const [tab, setTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [collect, setCollect] = useState(null); // { id, focus }
  const [detailId, setDetailId] = useState(null);
  const [limitCustomer, setLimitCustomer] = useState(null);
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const requestRef = useRef(0);
  const filterRef = useRef(null);
  const { loading: adjusting, registerAdjustment } = useCustomerCreditApi();

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  // Búsqueda en el servidor con una pausa breve (aplica a Pendientes y Pagados)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, search ? 350 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const changeFilter = (key) => {
    setFilter(key);
    setPage(1);
  };

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const response = await collectionService.listStaffCustomers({ search: debouncedSearch, filter, page, limit: PAGE_SIZE });
      if (id === requestRef.current) setData(response.data);
    } catch (err) {
      if (id === requestRef.current) setError(err.message || 'No se pudo cargar la lista de clientes');
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, [debouncedSearch, filter, page]);

  useEffect(() => { load(); }, [load, refreshKey]);

  // Un repartidor (u otro usuario de Gerencia/Base) registró un cobro o devolución
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('customer_collection_registered', refresh);
    return () => socket.off('customer_collection_registered', refresh);
  }, [socket, refresh]);

  // Cerrar el menú de filtros al tocar fuera
  useEffect(() => {
    if (!filterOpen) return undefined;
    const onDown = (e) => { if (filterRef.current && !filterRef.current.contains(e.target)) setFilterOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [filterOpen]);

  const handleAction = useCallback((action, customer) => {
    if (action === 'detail') setDetailId(customer.id);
    else setCollect({ id: customer.id, focus: action });
  }, []);

  const handleAdjustmentSubmit = async (adjustmentData) => {
    try {
      await registerAdjustment(adjustmentData);
      setShowAdjustment(false);
      refresh();
      alert('Ajuste registrado exitosamente');
    } catch (err) {
      alert('Error: ' + err.message);
    }
  };

  const kpis = data?.kpis;
  const summary = data?.summary;
  const customers = useMemo(() => data?.customers || [], [data]);
  const activeFilter = FILTERS.find((f) => f.key === filter);

  return (
    <div className="cc-page cb-scope">
      <PageHeader
        className="cc-header"
        icon="creditCard"
        title="Créditos y Cobros"
        subtitle="Gestiona créditos, cobranzas y el recojo de balones y bidones vacíos de todos los clientes."
        actions={(
          <>
            <UiButton variant="outline" icon="refresh" onClick={refresh} disabled={loading}>Actualizar</UiButton>
            <UiButton variant="outline" icon="sliders" onClick={() => setShowAdjustment(true)}>Ajuste manual</UiButton>
          </>
        )}
      />

      <KpiGrid className="cc-kpis">
        <KpiCard
          tone="red"
          icon="coins"
          label="Deuda total pendiente"
          value={money(kpis?.debt)}
          valueTone="red"
          loading={!kpis}
          caption={kpis && (
            <>
              {kpis.debt_customers} {kpis.debt_customers === 1 ? 'cliente' : 'clientes'} con deuda
              {kpis.overdue_debt > 0 && <span className="cc-kpi-alert">{money(kpis.overdue_debt)} vencido · {kpis.overdue_customers} {kpis.overdue_customers === 1 ? 'cliente' : 'clientes'}</span>}
            </>
          )}
        />
        <KpiCard
          tone="blue"
          icon="users"
          label="Clientes con crédito"
          value={kpis?.credit_customers ?? 0}
          loading={!kpis}
          caption={kpis && `${kpis.credit_customers_with_debt} con deuda activa`}
        />
        <KpiCard
          tone="orange"
          icon={<CbIcon name="balloon" size={26} strokeWidth={1.8} />}
          label="Balones vacíos (total)"
          value={kpis?.balloons ?? 0}
          loading={!kpis}
          caption={kpis && `Por devolver · ${kpis.balloon_customers} ${kpis.balloon_customers === 1 ? 'cliente' : 'clientes'}`}
        />
        <KpiCard
          tone="sky"
          icon={<CbIcon name="bidon" size={26} strokeWidth={1.8} />}
          label="Bidones vacíos (total)"
          value={kpis?.bidons ?? 0}
          loading={!kpis}
          caption={kpis && `Por devolver · ${kpis.bidon_customers} ${kpis.bidon_customers === 1 ? 'cliente' : 'clientes'}`}
        />
      </KpiGrid>

      <div className="cb-toolbar cc-toolbar">
        <label className="cb-search">
          <CbIcon name="search" size={20} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, DNI, teléfono o dirección..."
            aria-label="Buscar cliente por nombre, DNI, teléfono o dirección"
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
            title="Filtrar clientes"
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
                  onClick={() => { changeFilter(f.key); setFilterOpen(false); setTab('pending'); }}
                >
                  {f.label}
                  {filter === f.key && <CbIcon name="check" size={16} strokeWidth={2.6} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="cb-tabs cc-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'is-on' : ''} onClick={() => setTab('pending')}>
          Pendientes{data ? ` (${data.pagination.total})` : ''}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'paid'} className={tab === 'paid' ? 'is-on' : ''} onClick={() => setTab('paid')}>
          Pagados
        </button>
      </div>

      {tab === 'pending' && (
        <>
          {summary && (
            <div className="cb-totals">
              <span><b>{summary.customers}</b> {summary.customers === 1 ? 'cliente' : 'clientes'}</span>
              <span className="cb-totals__debt"><b>{money(summary.debt)}</b> por cobrar</span>
              <span className="cb-totals__balloon"><CbIcon name="balloon" size={15} /><b>{summary.balloons}</b> balones</span>
              <span className="cb-totals__bidon"><CbIcon name="bidon" size={15} /><b>{summary.bidons}</b> bidones</span>
              {filter !== 'ALL' && (
                <button type="button" className="cb-totals__filter" onClick={() => changeFilter('ALL')}>
                  {activeFilter?.label} <CbIcon name="close" size={13} />
                </button>
              )}
            </div>
          )}

          {error ? (
            <div className="cb-state">
              <CbIcon name="alert" size={30} />
              <p>{error}</p>
              <button type="button" className="cb-btn-soft" onClick={load}><CbIcon name="refresh" size={16} /> Reintentar</button>
            </div>
          ) : loading && !data ? (
            <div className="cc-grid">
              <div className="cb-list">
                {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="cb-card cb-card--skeleton cc-card--skeleton" />)}
              </div>
            </div>
          ) : customers.length === 0 ? (
            <div className="cb-state">
              <span className="cb-state__ok"><CbIcon name="checkCircle" size={34} /></span>
              <p>{debouncedSearch || filter !== 'ALL' ? 'Ningún cliente coincide con la búsqueda o el filtro.' : 'No hay deudas ni envases pendientes. ¡Todo al día!'}</p>
            </div>
          ) : (
            <div className="cc-grid">
              <div className={`cb-list ${loading ? 'cb-list--loading' : ''}`}>
                {customers.map((customer) => (
                  <CreditCollectionCard key={customer.id} customer={customer} onAction={handleAction} />
                ))}
              </div>
              <TablePagination pagination={data.pagination} onPageChange={setPage} itemLabel="clientes" disabled={loading} />
            </div>
          )}
        </>
      )}

      {tab === 'paid' && <CreditsPaidTab search={debouncedSearch} refreshKey={refreshKey} />}

      {detailId && (
        <CustomerCollectionDetail
          customerId={detailId}
          refreshKey={refreshKey}
          onClose={() => setDetailId(null)}
          onAction={handleAction}
          onEditLimit={(customer) => setLimitCustomer(customer)}
        />
      )}

      {collect && (
        <CollectionModal
          staff
          customerId={collect.id}
          focus={collect.focus}
          currentUserId={user?.id}
          canRateBehavior={canRateBehavior}
          onClose={() => setCollect(null)}
          onRegistered={refresh}
        />
      )}

      {limitCustomer && (
        <CreditsLimitModal
          customer={limitCustomer}
          onClose={() => setLimitCustomer(null)}
          onSubmit={() => { setLimitCustomer(null); refresh(); }}
        />
      )}

      {showAdjustment && (
        <CreditsAdjustmentModal
          onSubmit={handleAdjustmentSubmit}
          onClose={() => setShowAdjustment(false)}
          loading={adjusting}
        />
      )}
    </div>
  );
};

export default CustomerCreditsPage;
