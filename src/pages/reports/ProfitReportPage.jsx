import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format, startOfMonth } from 'date-fns';
import { useProfitReportApi } from '../../hooks/useApi/useProfitReportApi';
import { useCustomerApi } from '../../hooks/useApi/useCustomerApi';
import { productService } from '../../services/productService';
import { LineTabs, UiButton, UiIcon } from '../../components/ui';
import { AlertToast } from '../../components/common/AlertToast';
import { ProfitFilters } from '../../components/profit/ProfitFilters';
import { ProfitSummaryCards } from '../../components/profit/ProfitSummaryCards';
import { ProfitByProductTable } from '../../components/profit/ProfitByProductTable';
import { ProfitOrdersTable } from '../../components/profit/ProfitOrdersTable';
import { ProfitBonusesPanel } from '../../components/profit/ProfitBonusesPanel';
import { ProfitExpensesPanel } from '../../components/profit/ProfitExpensesPanel';
import { ProfitActivitiesTable } from '../../components/profit/ProfitActivitiesTable';
import { ProfitOrderDetailModal } from '../../components/profit/ProfitOrderDetailModal';
import { ProfitError } from '../../components/profit/ProfitStates';
import { exportProfitReport } from '../../components/profit/exportProfitReport';
import { formatDate, pluralize } from '../../utils/formatters';
import { PRODUCT_TYPE_CONFIG, PROFIT_ORDER_STATUS_OPTIONS } from '../../utils/profitLabels';
import '../../styles/components/profitReport.css';

const PAGE_SIZE = 10;

const TABS = [
  { value: 'general', label: 'Utilidad General', short: 'General' },
  { value: 'products', label: 'Utilidad por Producto', short: 'Productos' },
  { value: 'orders', label: 'Detalle de Ventas', short: 'Ventas' },
  { value: 'bonuses', label: 'Bonos Ganagas', short: 'Bonos' },
  { value: 'expenses', label: 'Otros Costos y Gastos', short: 'Gastos' }
];

/** Período por defecto: el mes en curso hasta hoy */
const buildDefaultFilters = () => {
  const today = new Date();
  return {
    date_from: format(startOfMonth(today), 'yyyy-MM-dd'),
    date_to: format(today, 'yyyy-MM-dd'),
    product_type: '',
    brand_id: '',
    product_ids: [],
    balloon_type: '',
    customer_id: null,
    staff_id: '',
    order_status: '',
    bonus_concept: '',
    reward_origin: ''
  };
};

export const ProfitReportPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some(t => t.value === searchParams.get('tab')) ? searchParams.get('tab') : 'products';

  const { summary, byProduct, orders, bonuses, expenses, activities, options, getOrderDetail, getExport } = useProfitReportApi();
  const { getCustomerList } = useCustomerApi();

  const [draft, setDraft] = useState(buildDefaultFilters);
  const [applied, setApplied] = useState(draft);
  const [tab, setTab] = useState(initialTab);
  const [ordersSort, setOrdersSort] = useState('recent');
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const loadedTabs = useRef({});

  const appliedKey = JSON.stringify(applied);

  // Catálogos (incluye clientes inactivos: es un análisis histórico)
  useEffect(() => {
    options.load();
    getCustomerList({ include_inactive: true })
      .then(list => setClientes(list || []))
      .catch(() => setClientes([]));
    productService.getAll({ limit: 1000 })
      .then(response => setProductos(response.data || []))
      .catch(() => setProductos([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getCustomerList]);

  const loadTab = useCallback((tabValue, params, { page = 1, sort = ordersSort } = {}) => {
    loadedTabs.current[tabValue] = JSON.stringify(params) + refreshKey;
    if (tabValue === 'orders') return orders.load({ ...params, page, limit: PAGE_SIZE, sort });
    if (tabValue === 'bonuses') return bonuses.load({ ...params, page, limit: PAGE_SIZE });
    if (tabValue === 'expenses') return expenses.load(params);
    if (tabValue === 'general') return activities.load(params);
    return null; // 'products' se carga siempre junto con las tarjetas
  }, [orders, bonuses, expenses, activities, ordersSort, refreshKey]);

  // Tarjetas + utilidad por producto + pestaña activa al aplicar filtros o actualizar
  useEffect(() => {
    const params = JSON.parse(appliedKey);
    loadedTabs.current = {};
    summary.load(params);
    byProduct.load(params);
    if (tab !== 'products') loadTab(tab, params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedKey, refreshKey]);

  // Al cambiar de pestaña, cargar sus datos si no están al día con los filtros
  useEffect(() => {
    if (tab === 'products') return;
    if (loadedTabs.current[tab] !== appliedKey + refreshKey) loadTab(tab, applied);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleTabChange = (value) => {
    setTab(value);
    const next = new URLSearchParams(searchParams);
    if (value === 'products') next.delete('tab'); else next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  const handleApply = () => {
    if (JSON.stringify(draft) === appliedKey) {
      setRefreshKey(key => key + 1);
    } else {
      setApplied(draft);
    }
  };

  const handleClear = () => {
    const defaults = buildDefaultFilters();
    setDraft(defaults);
    setApplied(defaults);
  };

  const handleRefresh = () => {
    options.load();
    setRefreshKey(key => key + 1);
  };

  const handleSortChange = (sort) => {
    setOrdersSort(sort);
    orders.load({ ...applied, page: 1, limit: PAGE_SIZE, sort });
  };

  // Textos de los filtros aplicados (tarjeta de bonos y Excel)
  const filterLabels = useMemo(() => {
    const opts = options.data || {};
    const lines = [];
    if (applied.product_type) lines.push(`Tipo de producto: ${PRODUCT_TYPE_CONFIG[applied.product_type]?.label || applied.product_type}`);
    if (applied.brand_id) lines.push(`Marca: ${opts.brands?.find(b => String(b.id) === String(applied.brand_id))?.name || applied.brand_id}`);
    if (applied.product_ids.length > 0) {
      const names = applied.product_ids.map(id => productos.find(p => p.id === id)?.name || id);
      lines.push(`Productos: ${names.join(', ')}`);
    }
    if (applied.balloon_type) lines.push(`Tipo de balón: ${applied.balloon_type}`);
    if (applied.customer_id) lines.push(`Cliente: ${clientes.find(c => c.id === applied.customer_id)?.full_name || applied.customer_id}`);
    if (applied.staff_id) lines.push(`Base / repartidor: ${opts.staff?.find(u => String(u.id) === String(applied.staff_id))?.full_name || applied.staff_id}`);
    if (applied.order_status) lines.push(`Estado del pedido: ${PROFIT_ORDER_STATUS_OPTIONS.find(o => o.value === applied.order_status)?.label || applied.order_status}`);
    const concept = applied.bonus_concept ? opts.bonus_concepts?.find(c => c.value === applied.bonus_concept)?.label : null;
    const origin = applied.reward_origin ? opts.reward_origins?.find(o => o.value === applied.reward_origin)?.label : null;
    if (concept) lines.push(`Tipo de bono: ${concept}`);
    if (origin) lines.push(`Origen de la recompensa: ${origin}`);
    return { lines, bonus: [concept, origin].filter(Boolean).join(' · ') };
  }, [applied, options.data, productos, clientes]);

  const periodLabel = applied.date_from || applied.date_to
    ? `${applied.date_from ? formatDate(applied.date_from) : '…'} – ${applied.date_to ? formatDate(applied.date_to) : '…'}`
    : '';

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await getExport(applied);
      exportProfitReport(data, { periodLabel, filterLines: filterLabels.lines });
    } catch (error) {
      setToast({ type: 'error', title: 'Error al exportar', errors: [error.message || 'No se pudo generar el archivo.'] });
    } finally {
      setExporting(false);
    }
  };

  const countLabel = (() => {
    if (tab === 'orders') return pluralize(orders.pagination?.total || 0, 'pedido');
    if (tab === 'bonuses') return pluralize(bonuses.pagination?.total || 0, 'movimiento');
    if (tab === 'expenses') return pluralize(expenses.data?.totals?.registers || 0, 'caja');
    if (tab === 'general') return pluralize((activities.data?.rows || []).filter(r => r.group !== 'AJUSTES').length, 'actividad', 'actividades');
    return pluralize(byProduct.data.length, 'producto');
  })();

  const activeSection = { general: activities, products: byProduct, orders, bonuses, expenses }[tab];
  const openOrder = useCallback((row) => setSelectedOrder(row), []);

  return (
    <div className="profit-page">
      <header className="profit-page__header">
        <div className="profit-page__heading">
          <span className="profit-page__badge">Gerencia</span>
          <h1 className="profit-page__title">Reportes de Utilidad</h1>
          <p className="profit-page__subtitle">
            Análisis de rentabilidad por producto, marca y categoría (incluye bonos Ganagas)
          </p>
        </div>
        <UiButton
          variant="outline"
          icon="refresh"
          className="profit-page__refresh"
          onClick={handleRefresh}
          loading={summary.loading && !!summary.data}
        >
          Actualizar
        </UiButton>
      </header>

      <ProfitFilters
        draft={draft}
        onChange={setDraft}
        onApply={handleApply}
        onClear={handleClear}
        options={options.data}
        productos={productos}
        clientes={clientes}
        applying={summary.loading}
        dirty={JSON.stringify(draft) !== appliedKey}
      />

      {summary.error && <ProfitError message={summary.error} onRetry={handleRefresh} />}

      <ProfitSummaryCards
        summary={summary.data}
        loading={summary.loading}
        bonusFilterLabel={filterLabels.bonus}
      />

      <section className="profit-panel">
        <LineTabs
          tabs={TABS}
          value={tab}
          onChange={handleTabChange}
          ariaLabel="Secciones del reporte de utilidad"
          actions={(
            <>
              <span className="profit-panel__count">{countLabel}</span>
              <UiButton
                variant="outline"
                className="profit-panel__export"
                onClick={handleExport}
                loading={exporting}
                disabled={summary.loading}
              >
                {!exporting && <UiIcon name="fileSpreadsheet" size={16} />}
                {exporting ? 'Exportando...' : 'Exportar Excel'}
              </UiButton>
            </>
          )}
        />

        <div className="profit-panel__body">
          {activeSection?.error && (
            <ProfitError message={activeSection.error} onRetry={() => (tab === 'products' ? byProduct.load(applied) : loadTab(tab, applied))} />
          )}

          {tab === 'general' && (
            <ProfitActivitiesTable data={activities.data} loading={activities.loading} />
          )}

          {tab === 'products' && (
            <ProfitByProductTable rows={byProduct.data} summary={summary.data} loading={byProduct.loading} />
          )}

          {tab === 'orders' && (
            <ProfitOrdersTable
              rows={orders.data}
              pagination={orders.pagination}
              loading={orders.loading}
              sort={ordersSort}
              onSortChange={handleSortChange}
              onPageChange={(page) => orders.load({ ...applied, page, limit: PAGE_SIZE, sort: ordersSort })}
              onOpenOrder={openOrder}
            />
          )}

          {tab === 'bonuses' && (
            <ProfitBonusesPanel
              data={bonuses.data}
              pagination={bonuses.pagination}
              loading={bonuses.loading}
              onPageChange={(page) => bonuses.load({ ...applied, page, limit: PAGE_SIZE })}
              onOpenOrder={openOrder}
            />
          )}

          {tab === 'expenses' && (
            <ProfitExpensesPanel data={expenses.data} loading={expenses.loading} />
          )}
        </div>
      </section>

      <ProfitOrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        loadDetail={getOrderDetail}
      />

      {toast && (
        <AlertToast
          isOpen
          type={toast.type}
          title={toast.title}
          errors={toast.errors}
          duration={5000}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default ProfitReportPage;
