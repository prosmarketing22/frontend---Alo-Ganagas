import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { useSalesHistoryApi } from '../../hooks/useApi/useSalesHistoryApi';
import { useCustomerApi } from '../../hooks/useApi/useCustomerApi';
import { productService } from '../../services/productService';
import { SalesHistoryFilters } from '../../components/sales/SalesHistoryFilters';
import { SalesCustomerSummary } from '../../components/sales/SalesCustomerSummary';
import { SalesSummaryCard } from '../../components/sales/SalesSummaryCard';
import { SalesHistoryTable } from '../../components/sales/SalesHistoryTable';
import {
  PageHeader,
  AppliedFilters,
  DataCard,
  UiButton,
  InfoBanner,
  BrandSlogan,
  TablePagination
} from '../../components/ui';
import { AlertToast } from '../../components/common/AlertToast';
import { formatDate } from '../../utils/formatters';
import { getOrderStatusConfig, getSaleTypeConfig, PAYMENT_STATUS_OPTIONS } from '../../utils/orderLabels';
import '../../styles/components/salesHistory.css';

const PAGE_SIZE = 10;

const DEFAULT_FILTERS = {
  customer_id: null,
  product_ids: [],
  start_date: '',
  end_date: '',
  status: '',
  payment_status: '',
  sale_type: ''
};

const EXPORT_COLUMN_WIDTHS = [
  14, 17, 17, 26, 11, 12, 40, 18, 22, 10, 11, 14, 11, 13, 12, 12, 14, 30, 10, 20, 40
].map(wch => ({ wch }));

const sanitizeFileName = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_');

export const SalesHistoryPage = () => {
  const navigate = useNavigate();
  const {
    data,
    stats,
    loading,
    loadingStats,
    pagination,
    fetchSales,
    fetchStats,
    exportToExcel
  } = useSalesHistoryApi();
  const { getCustomerList } = useCustomerApi();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  // Catálogos de los combobox (incluye clientes y productos inactivos: es un historial)
  useEffect(() => {
    getCustomerList({ include_inactive: true })
      .then(list => setClientes(list || []))
      .catch(() => setClientes([]));
    productService.getAll({ limit: 1000 })
      .then(response => setProductos(response.data || []))
      .catch(() => setProductos([]));
  }, [getCustomerList]);

  const loadData = useCallback((currentFilters, page = 1) => {
    const params = { ...currentFilters, page, limit: PAGE_SIZE };
    fetchSales(params).catch(err => console.error('Error al cargar el historial de ventas:', err));
    if (page === 1) {
      fetchStats(currentFilters).catch(err => console.error('Error al cargar los totales del historial:', err));
    }
  }, [fetchSales, fetchStats]);

  // Los filtros se aplican al instante (con un pequeño retardo para cambios seguidos)
  const filtersKey = JSON.stringify(filters);
  useEffect(() => {
    const timeout = setTimeout(() => loadData(filtersRef.current, 1), 250);
    return () => clearTimeout(timeout);
  }, [filtersKey, loadData]);

  const handleReset = () => setFilters(DEFAULT_FILTERS);
  const handleSearch = () => loadData(filters, 1);
  const handlePageChange = (page) => {
    fetchSales({ ...filters, page, limit: PAGE_SIZE })
      .catch(err => console.error('Error al cambiar de página:', err));
  };
  const handleViewSale = (sale) => navigate(`/orders/${sale.id}`);

  const selectedCustomer = useMemo(
    () => clientes.find(c => c.id === filters.customer_id) || null,
    [clientes, filters.customer_id]
  );

  const selectedProducts = useMemo(
    () => filters.product_ids.map(id => productos.find(p => p.id === id)).filter(Boolean),
    [productos, filters.product_ids]
  );

  // Texto del filtro de producto / tipo de venta para las tarjetas 4 y 5
  const lineFilter = useMemo(() => {
    const typeLabel = filters.sale_type ? getSaleTypeConfig(filters.sale_type).label : '';
    if (selectedProducts.length > 0) {
      const names = selectedProducts.map(p => p.name);
      const productText = names.length === 1 ? names[0] : `${names.length} productos`;
      return {
        kind: 'product',
        text: typeLabel ? `${productText} · ${typeLabel}` : productText,
        title: [names.join(', '), typeLabel].filter(Boolean).join(' · ')
      };
    }
    if (typeLabel) {
      return { kind: 'type', text: getSaleTypeConfig(filters.sale_type).description, title: typeLabel };
    }
    return { kind: 'product', text: '', title: '' };
  }, [selectedProducts, filters.sale_type]);

  const hasLineFilter = Boolean(lineFilter.text);
  const customerSummary = filters.customer_id && stats?.customer?.id === filters.customer_id ? stats.customer : null;

  // Chips de "Filtros aplicados"
  const chips = useMemo(() => {
    const list = [];
    const remove = (patch) => () => setFilters(prev => ({ ...prev, ...patch }));

    if (filters.customer_id) {
      list.push({
        key: 'customer',
        label: `Cliente: ${selectedCustomer?.full_name || customerSummary?.full_name || filters.customer_id}`,
        onRemove: remove({ customer_id: null })
      });
    }
    selectedProducts.forEach(product => {
      list.push({
        key: `product-${product.id}`,
        label: `Producto: ${product.name}`,
        onRemove: () => setFilters(prev => ({
          ...prev,
          product_ids: prev.product_ids.filter(id => id !== product.id)
        }))
      });
    });
    if (filters.start_date || filters.end_date) {
      const from = filters.start_date ? formatDate(filters.start_date) : '…';
      const to = filters.end_date ? formatDate(filters.end_date) : '…';
      list.push({ key: 'dates', label: `Fechas: ${from} – ${to}`, onRemove: remove({ start_date: '', end_date: '' }) });
    }
    if (filters.status) {
      list.push({ key: 'status', label: `Estado: ${getOrderStatusConfig(filters.status).label}`, onRemove: remove({ status: '' }) });
    }
    if (filters.payment_status) {
      const option = PAYMENT_STATUS_OPTIONS.find(o => o.value === filters.payment_status);
      list.push({ key: 'payment', label: `Pago: ${option?.label || filters.payment_status}`, onRemove: remove({ payment_status: '' }) });
    }
    if (filters.sale_type) {
      list.push({ key: 'type', label: `Tipo: ${getSaleTypeConfig(filters.sale_type).label}`, onRemove: remove({ sale_type: '' }) });
    }
    return list;
  }, [filters, selectedCustomer, selectedProducts, customerSummary]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await exportToExcel(filters);
      const rows = response.data || [];
      if (rows.length === 0) {
        setToast({ type: 'warning', title: 'Sin datos', errors: ['No hay ventas para exportar con los filtros seleccionados.'] });
        return;
      }

      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet['!cols'] = EXPORT_COLUMN_WIDTHS;
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Historial de Ventas');

      const dateStr = new Date().toLocaleDateString('en-CA');
      const customerPart = selectedCustomer ? `_${sanitizeFileName(selectedCustomer.full_name)}` : '';
      XLSX.writeFile(workbook, `Historial_Ventas${customerPart}_${dateStr}.xlsx`);
    } catch (error) {
      setToast({ type: 'error', title: 'Error al exportar', errors: [error.message || 'No se pudo generar el archivo.'] });
    } finally {
      setExporting(false);
    }
  };

  const totals = stats ? stats.filtered : null;

  return (
    <div className="sales-page">
      <PageHeader
        icon="barChart"
        title="Historial de Ventas"
        subtitle="Consulta y analiza el historial completo de ventas y cobros realizados."
      />

      <SalesHistoryFilters
        filters={filters}
        onChange={setFilters}
        onReset={handleReset}
        onSearch={handleSearch}
        clientes={clientes}
        productos={productos}
        searching={loading}
      />

      {filters.customer_id && (
        <SalesCustomerSummary customer={customerSummary} loading={loadingStats} />
      )}

      <SalesSummaryCard
        stats={stats}
        loading={loadingStats}
        hasCustomer={Boolean(filters.customer_id)}
        lineFilterText={lineFilter.text}
        lineFilterTitle={lineFilter.title}
        lineFilterKind={lineFilter.kind}
      />

      <AppliedFilters
        chips={chips}
        emptyText="Ninguno (mostrando todas las ventas)"
        actions={(
          <UiButton variant="outline" icon="download" onClick={handleExport} loading={exporting} disabled={loading}>
            {exporting ? 'Exportando...' : 'Exportar Excel'}
          </UiButton>
        )}
      />

      <DataCard
        icon="table"
        title={filters.customer_id ? 'Historial de Compras del Cliente' : 'Historial de Pedidos'}
        count={pagination?.total ?? 0}
        footer={(
          <TablePagination
            pagination={pagination}
            onPageChange={handlePageChange}
            itemLabel="pedidos"
            disabled={loading}
          />
        )}
      >
        <SalesHistoryTable
          sales={data}
          loading={loading}
          onView={handleViewSale}
          hasLineFilter={hasLineFilter}
          totals={totals}
          totalsScope={stats?.scope}
          rowOffset={((pagination?.page || 1) - 1) * (pagination?.limit || PAGE_SIZE)}
        />
      </DataCard>

      <InfoBanner aside={<BrandSlogan />}>
        Puedes filtrar por cliente y/o producto para ver el total de unidades, el total de dinero de sus compras
        y la duración entre su compra anterior y su última compra.
      </InfoBanner>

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

export default SalesHistoryPage;
