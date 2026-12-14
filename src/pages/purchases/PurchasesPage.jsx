import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  PageHeader,
  FilterPanel,
  FilterField,
  SelectField,
  UiButton,
  UiIcon,
  StatCard,
  StatGrid,
  DataCard,
  AppliedFilters,
  TablePagination,
  InfoBanner,
  BrandSlogan
} from '../../components/ui';
import { ComboBoxProducto } from '../../components/common/ComboBoxProducto';
import { DateRangePicker } from '../../components/common/DateRangePicker';
import { AlertToast } from '../../components/common/AlertToast';
import { PurchaseFormModal } from '../../components/purchases/PurchaseFormModal';
import { PurchaseDetailModal } from '../../components/purchases/PurchaseDetailModal';
import { PaymentModal } from '../../components/purchases/PaymentModal';
import { ReasonModal } from '../../components/purchases/ReasonModal';
import { PurchasesTable } from '../../components/purchases/PurchasesTable';
import { PayablesView } from '../../components/purchases/PayablesView';
import { PaymentsTable } from '../../components/purchases/PaymentsTable';
import { usePaymentVoucherActions } from '../../components/purchases/PaymentVoucher';
import { purchaseService } from '../../services/purchaseService';
import { supplierService } from '../../services/supplierService';
import { productService } from '../../services/productService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  PAYMENT_CONDITION_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  PURCHASE_STATUS_FILTER_OPTIONS,
  getPaymentMethodLabel
} from '../../utils/purchaseLabels';
import '../../styles/components/purchases.css';

const PAGE_SIZE = 15;
const TABS = [
  { id: 'historial', label: 'Historial de compras', short: 'Compras', icon: 'list' },
  { id: 'por-pagar', label: 'Cuentas por pagar', short: 'Por pagar', icon: 'coins' },
  { id: 'pagos', label: 'Pagos realizados', short: 'Pagos', icon: 'creditCard' }
];

const EMPTY_HISTORY = {
  supplier_id: '',
  product_id: null,
  start_date: '',
  end_date: '',
  payment_condition: '',
  payment_status: '',
  search: ''
};

const EMPTY_PAYMENTS = { supplier_id: '', start_date: '', end_date: '', payment_method: '', status: '' };

export const PurchasesPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some(t => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'historial';
  const initialSupplier = searchParams.get('supplier_id') || '';

  // Catálogos
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);

  // Historial
  const [filters, setFilters] = useState({ ...EMPTY_HISTORY, supplier_id: initialSupplier });
  const [purchases, setPurchases] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [stats, setStats] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Cuentas por pagar
  const [payables, setPayables] = useState(null);
  const [loadingPayables, setLoadingPayables] = useState(false);

  // Pagos
  const [paymentFilters, setPaymentFilters] = useState({ ...EMPTY_PAYMENTS, supplier_id: initialSupplier });
  const [payments, setPayments] = useState([]);
  const [paymentsPagination, setPaymentsPagination] = useState(null);
  const [paymentsTotal, setPaymentsTotal] = useState(null);
  const [loadingPayments, setLoadingPayments] = useState(false);

  // Modales
  const [formOpen, setFormOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [payTarget, setPayTarget] = useState(null); // { mode, purchase?, supplier? }
  const [paymentToAnnul, setPaymentToAnnul] = useState(null);
  const [toast, setToast] = useState(null);

  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const paymentFiltersRef = useRef(paymentFilters);
  paymentFiltersRef.current = paymentFilters;
  const pageRef = useRef(1);
  const paymentsPageRef = useRef(1);

  const setTab = (id) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', id);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    supplierService.getAll({ limit: 500 }).then(res => setSuppliers(res.data || [])).catch(() => setSuppliers([]));
    productService.getAll({ limit: 1000 }).then(res => setProducts(res.data || [])).catch(() => setProducts([]));
  }, []);

  const supplierOptions = useMemo(
    () => suppliers.map(s => ({ value: String(s.id), label: s.trade_name || s.business_name })),
    [suppliers]
  );
  const supplierName = (id) => supplierOptions.find(o => o.value === String(id))?.label || `#${id}`;

  // ---------- Carga de datos ----------
  const loadHistory = useCallback(async (page = 1) => {
    pageRef.current = page;
    const current = filtersRef.current;
    setLoadingHistory(true);
    try {
      const [listRes, statsRes] = await Promise.all([
        purchaseService.getAll({ ...current, page, limit: PAGE_SIZE }),
        purchaseService.getStats(current)
      ]);
      setPurchases(listRes.data || []);
      setPagination(listRes.pagination || null);
      setStats(statsRes.data || null);
    } catch (err) {
      setToast({ type: 'error', title: 'Error', errors: [err.message || 'No se pudo cargar el historial de compras'] });
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const loadPayables = useCallback(async () => {
    setLoadingPayables(true);
    try {
      const res = await purchaseService.getPayables();
      setPayables(res.data || null);
    } catch (err) {
      setToast({ type: 'error', title: 'Error', errors: [err.message || 'No se pudieron cargar las cuentas por pagar'] });
    } finally {
      setLoadingPayables(false);
    }
  }, []);

  const loadPayments = useCallback(async (page = 1) => {
    paymentsPageRef.current = page;
    setLoadingPayments(true);
    try {
      const res = await purchaseService.getPayments({ ...paymentFiltersRef.current, page, limit: PAGE_SIZE });
      setPayments(res.data || []);
      setPaymentsPagination(res.pagination || null);
      setPaymentsTotal(res.totals || null);
    } catch (err) {
      setToast({ type: 'error', title: 'Error', errors: [err.message || 'No se pudieron cargar los pagos'] });
    } finally {
      setLoadingPayments(false);
    }
  }, []);

  // Los filtros se aplican al instante (con un pequeño retardo para cambios seguidos)
  const filtersKey = JSON.stringify(filters);
  useEffect(() => {
    const timeout = setTimeout(() => loadHistory(1), 250);
    return () => clearTimeout(timeout);
  }, [filtersKey, loadHistory]);

  const paymentFiltersKey = JSON.stringify(paymentFilters);
  useEffect(() => {
    if (tab !== 'pagos') return undefined;
    const timeout = setTimeout(() => loadPayments(1), 250);
    return () => clearTimeout(timeout);
  }, [paymentFiltersKey, loadPayments, tab]);

  // Las cuentas por pagar alimentan también el contador de la pestaña
  useEffect(() => { loadPayables(); }, [loadPayables]);

  const refreshAll = useCallback(() => {
    loadHistory(pageRef.current);
    loadPayables();
    if (tab === 'pagos') loadPayments(paymentsPageRef.current);
  }, [loadHistory, loadPayables, loadPayments, tab]);

  // ---------- Acciones ----------
  // Comprobantes del historial de pagos: ver en pantalla completa o adjuntar después
  const { viewVoucher, attachVoucher, voucherModals } = usePaymentVoucherActions((response, payment) => {
    setToast({
      type: 'success',
      title: response?.message || 'Comprobante adjuntado',
      errors: [response?.updated > 1
        ? `Quedó en las ${response.updated} compras que cubrió el pago ${payment.batch_code}.`
        : `Pago de ${formatCurrency(payment.amount)} (${payment.purchase_number}).`]
    });
    refreshAll();
  });

  const handleSaved = (purchase) => {
    setFormOpen(false);
    setToast({
      type: 'success',
      title: `Compra ${purchase.purchase_number} registrada`,
      errors: [
        `${formatCurrency(purchase.total)} · ${purchase.payment_condition === 'CREDITO' ? `Crédito ${purchase.credit_days} días (saldo ${formatCurrency(purchase.balance)})` : 'Contado'}`,
        'El stock y el saldo de envases con el proveedor ya se actualizaron.'
      ]
    });
    refreshAll();
  };

  const handlePaymentSaved = (result) => {
    const isSupplier = payTarget?.mode === 'supplier';
    setPayTarget(null);
    setToast({
      type: 'success',
      title: 'Pago registrado',
      errors: isSupplier && result?.allocations
        ? [`${formatCurrency(result.amount)} aplicado a: ${result.allocations.map(a => `${a.purchase_number} (${formatCurrency(a.amount)})`).join(', ')}`]
        : [`Saldo de la compra: ${formatCurrency(result?.balance)}`]
    });
    refreshAll();
  };

  // ---------- Chips de filtros ----------
  const selectedProduct = products.find(p => p.id === filters.product_id);
  const chips = useMemo(() => {
    const list = [];
    const remove = (patch) => () => setFilters(prev => ({ ...prev, ...patch }));
    if (filters.supplier_id) list.push({ key: 'sup', label: `Proveedor: ${supplierName(filters.supplier_id)}`, onRemove: remove({ supplier_id: '' }) });
    if (selectedProduct) list.push({ key: 'prod', label: `Producto: ${selectedProduct.name}`, onRemove: remove({ product_id: null }) });
    if (filters.start_date || filters.end_date) {
      list.push({
        key: 'dates',
        label: `Fechas: ${filters.start_date ? formatDate(filters.start_date) : '…'} – ${filters.end_date ? formatDate(filters.end_date) : '…'}`,
        onRemove: remove({ start_date: '', end_date: '' })
      });
    }
    if (filters.payment_condition) list.push({ key: 'cond', label: `Condición: ${filters.payment_condition === 'CREDITO' ? 'Crédito' : 'Contado'}`, onRemove: remove({ payment_condition: '' }) });
    if (filters.payment_status) {
      const option = PURCHASE_STATUS_FILTER_OPTIONS.find(o => o.value === filters.payment_status);
      list.push({ key: 'status', label: `Estado: ${option?.label || filters.payment_status}`, onRemove: remove({ payment_status: '' }) });
    }
    if (filters.search) list.push({ key: 'search', label: `Buscar: "${filters.search}"`, onRemove: remove({ search: '' }) });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, selectedProduct, supplierOptions]);

  const overdueCount = payables?.summary?.overdue_count || 0;
  const pendingSuppliers = payables?.summary?.suppliers_count || 0;

  return (
    <div className="purchases-page">
      <PageHeader
        icon="cart"
        title="Compras a Proveedores"
        subtitle="Registra cada compra con sus envases, su forma de pago y controla lo que se le debe a cada proveedor."
        actions={(
          <UiButton icon="plus" onClick={() => setFormOpen(true)}>Registrar compra</UiButton>
        )}
      />

      <nav className="ui-tabs" role="tablist" aria-label="Secciones de compras">
        {TABS.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`ui-tabs__tab ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            <UiIcon name={item.icon} size={16} />
            <span className="ui-tabs__label">{item.label}</span>
            <span className="ui-tabs__short">{item.short}</span>
            {item.id === 'por-pagar' && pendingSuppliers > 0 && (
              <span className={`ui-tabs__badge ${overdueCount > 0 ? 'is-danger' : ''}`} title={overdueCount > 0 ? `${overdueCount} compras vencidas` : `${pendingSuppliers} proveedores con deuda`}>
                {overdueCount > 0 ? overdueCount : pendingSuppliers}
              </span>
            )}
          </button>
        ))}
      </nav>

      {tab === 'historial' && (
        <>
          <FilterPanel
            template="minmax(0,1.2fr) minmax(0,1.4fr) minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.15fr) minmax(0,1.2fr)"
            actions={(
              <>
                <UiButton variant="outline" icon="refresh" onClick={() => setFilters(EMPTY_HISTORY)}>Limpiar Filtros</UiButton>
                <UiButton icon="search" onClick={() => loadHistory(1)} loading={loadingHistory}>Buscar</UiButton>
              </>
            )}
          >
            <FilterField label="Proveedor" icon="truck">
              <SelectField
                value={filters.supplier_id}
                onChange={(v) => setFilters(f => ({ ...f, supplier_id: v }))}
                placeholder="Todos"
                options={supplierOptions}
              />
            </FilterField>
            <FilterField label="Producto" icon="box">
              <ComboBoxProducto
                productos={products}
                value={filters.product_id}
                onChange={(id) => setFilters(f => ({ ...f, product_id: id || null }))}
                placeholder="Todos los productos"
                size="sm"
                icon="box"
              />
            </FilterField>
            <FilterField label="Rango de fechas" icon="calendar">
              <DateRangePicker
                startDate={filters.start_date}
                endDate={filters.end_date}
                onChange={({ startDate, endDate }) => setFilters(f => ({ ...f, start_date: startDate, end_date: endDate }))}
                placeholder="Desde – Hasta"
              />
            </FilterField>
            <FilterField label="Condición" icon="creditCard">
              <SelectField
                value={filters.payment_condition}
                onChange={(v) => setFilters(f => ({ ...f, payment_condition: v }))}
                placeholder="Todas"
                options={PAYMENT_CONDITION_OPTIONS}
              />
            </FilterField>
            <FilterField label="Estado de pago" icon="status">
              <SelectField
                value={filters.payment_status}
                onChange={(v) => setFilters(f => ({ ...f, payment_status: v }))}
                placeholder="Todos"
                options={PURCHASE_STATUS_FILTER_OPTIONS}
              />
            </FilterField>
            <FilterField label="N° compra / documento" icon="search">
              <div className="ui-control">
                <input
                  className="ui-control__input"
                  value={filters.search}
                  onChange={(e) => setFilters(f => ({ ...f, search: e.target.value }))}
                  placeholder="Ej: F001-12345"
                />
              </div>
            </FilterField>
          </FilterPanel>

          <StatGrid>
            <StatCard tone="blue" icon="cart" label="Total comprado" value={formatCurrency(stats?.total_amount)}
              caption={stats ? `${stats.purchases_count} compra${stats.purchases_count === 1 ? '' : 's'} · ${stats.cash_count} contado / ${stats.credit_count} crédito` : ''}
              loading={loadingHistory && !stats} />
            <StatCard tone="green" icon="checkCircle" label="Pagado" value={formatCurrency(stats?.paid_amount)} loading={loadingHistory && !stats} />
            <StatCard tone="amber" icon="coins" label="Saldo por pagar" value={formatCurrency(stats?.balance_amount)} loading={loadingHistory && !stats} />
            <StatCard tone="red" icon="clock" label="Vencido" value={formatCurrency(stats?.overdue_amount)}
              caption={stats?.overdue_count ? `${stats.overdue_count} compra${stats.overdue_count === 1 ? '' : 's'}` : 'Sin compras vencidas'}
              loading={loadingHistory && !stats} />
            <StatCard tone="violet" icon="cylinder" label="Envases" value={`${stats?.full_units ?? 0} llenos`}
              caption={stats ? `${stats.empties_given} vacíos entregados` : ''} loading={loadingHistory && !stats} />
          </StatGrid>

          <AppliedFilters chips={chips} emptyText="Ninguno (mostrando todas las compras)" />

          <DataCard
            icon="table"
            title="Historial de Compras"
            count={pagination?.total ?? 0}
            footer={<TablePagination pagination={pagination} onPageChange={(page) => loadHistory(page)} itemLabel="compras" disabled={loadingHistory} />}
          >
            <PurchasesTable
              purchases={purchases}
              loading={loadingHistory}
              totals={stats}
              onView={(p) => setDetailId(p.id)}
              onPay={(p) => setPayTarget({ mode: 'purchase', purchase: p })}
            />
          </DataCard>
        </>
      )}

      {tab === 'por-pagar' && (
        <PayablesView
          data={payables}
          loading={loadingPayables}
          onPaySupplier={(supplier) => setPayTarget({ mode: 'supplier', supplier })}
          onPayPurchase={(purchase) => setPayTarget({ mode: 'purchase', purchase })}
          onView={(purchase) => setDetailId(purchase.id)}
        />
      )}

      {tab === 'pagos' && (
        <>
          <FilterPanel
            template="minmax(0,1.3fr) minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr)"
            actions={(
              <>
                <UiButton variant="outline" icon="refresh" onClick={() => setPaymentFilters(EMPTY_PAYMENTS)}>Limpiar Filtros</UiButton>
                <UiButton icon="search" onClick={() => loadPayments(1)} loading={loadingPayments}>Buscar</UiButton>
              </>
            )}
          >
            <FilterField label="Proveedor" icon="truck">
              <SelectField
                value={paymentFilters.supplier_id}
                onChange={(v) => setPaymentFilters(f => ({ ...f, supplier_id: v }))}
                placeholder="Todos"
                options={supplierOptions}
              />
            </FilterField>
            <FilterField label="Rango de fechas" icon="calendar">
              <DateRangePicker
                startDate={paymentFilters.start_date}
                endDate={paymentFilters.end_date}
                onChange={({ startDate, endDate }) => setPaymentFilters(f => ({ ...f, start_date: startDate, end_date: endDate }))}
                placeholder="Desde – Hasta"
              />
            </FilterField>
            <FilterField label="Método de pago" icon="creditCard">
              <SelectField
                value={paymentFilters.payment_method}
                onChange={(v) => setPaymentFilters(f => ({ ...f, payment_method: v }))}
                placeholder="Todos"
                options={PAYMENT_METHOD_OPTIONS}
              />
            </FilterField>
            <FilterField label="Estado" icon="status">
              <SelectField
                value={paymentFilters.status}
                onChange={(v) => setPaymentFilters(f => ({ ...f, status: v }))}
                placeholder="Vigentes"
                options={[{ value: 'all', label: 'Todos' }, { value: 'annulled', label: 'Anulados' }]}
              />
            </FilterField>
          </FilterPanel>

          <DataCard
            icon="coins"
            title="Pagos a proveedores"
            count={paymentsPagination?.total ?? 0}
            actions={paymentFilters.payment_method ? <span className="pt-muted">{getPaymentMethodLabel(paymentFilters.payment_method)}</span> : null}
            footer={<TablePagination pagination={paymentsPagination} onPageChange={(page) => loadPayments(page)} itemLabel="pagos" disabled={loadingPayments} />}
          >
            <PaymentsTable
              payments={payments}
              loading={loadingPayments}
              total={paymentsTotal}
              onViewPurchase={(payment) => setDetailId(payment.purchase_id)}
              onAnnul={(payment) => setPaymentToAnnul(payment)}
              onViewVoucher={viewVoucher}
              onAttachVoucher={attachVoucher}
            />
          </DataCard>
        </>
      )}

      <InfoBanner aside={<BrandSlogan />}>
        Cada compra ingresa al inventario (Inventario › Movimientos, filtro "Compras"), descuenta los vacíos entregados
        y actualiza el saldo de envases con el proveedor (Préstamos Proveedores). Lo pagado y lo pendiente salen siempre de los pagos registrados.
      </InfoBanner>

      <PurchaseFormModal
        open={formOpen}
        defaultSupplierId={filters.supplier_id || null}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <PurchaseDetailModal
        open={Boolean(detailId)}
        purchaseId={detailId}
        onClose={() => setDetailId(null)}
        onChanged={refreshAll}
      />

      {payTarget && (
        <PaymentModal
          open
          mode={payTarget.mode}
          purchase={payTarget.purchase}
          supplier={payTarget.supplier}
          onClose={() => setPayTarget(null)}
          onSaved={handlePaymentSaved}
        />
      )}

      {voucherModals}

      {paymentToAnnul && (
        <ReasonModal
          open
          onClose={() => setPaymentToAnnul(null)}
          title="Anular pago"
          description={`Pago de ${formatCurrency(paymentToAnnul.amount)} a ${paymentToAnnul.supplier_trade_name || paymentToAnnul.supplier_name} (${paymentToAnnul.purchase_number}). El monto vuelve al saldo pendiente de la compra.`}
          confirmText="Anular pago"
          placeholder="Ej: Pago duplicado"
          onConfirm={async (reason) => {
            await purchaseService.annulPayment(paymentToAnnul.id, reason);
            setPaymentToAnnul(null);
            setToast({ type: 'success', title: 'Pago anulado', errors: ['El monto volvió al saldo pendiente de la compra.'] });
            refreshAll();
          }}
        />
      )}

      {toast && (
        <AlertToast
          isOpen
          type={toast.type}
          title={toast.title}
          errors={toast.errors}
          duration={toast.type === 'success' ? 5000 : 6000}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
};

export default PurchasesPage;
