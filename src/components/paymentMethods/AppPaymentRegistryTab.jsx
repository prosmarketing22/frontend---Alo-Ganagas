import { useCallback, useEffect, useRef, useState } from 'react';
import '../../styles/components/appPayments.css';
import { appPaymentService } from '../../services/appPaymentService';
import { useSocket } from '../../features/socket';
import { getUploadUrl } from '../../config/api.config';
import {
  FilterPanel, FilterField, SelectField, StatCard, StatGrid, DataCard,
  TablePagination, UiButton, UiIcon, StatusBadge
} from '../ui';
import { DateRangePicker } from '../common/DateRangePicker';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { PaymentBrandIcon } from '../common/PaymentBrandIcon';
import { AppPaymentReviewModal } from './AppPaymentReviewModal';
import { formatCurrency, formatDate, formatTime12, pluralize } from '../../utils/formatters';
import { getOrderStatusConfig } from '../../utils/orderLabels';
import {
  getAppPaymentStatus,
  APP_PAYMENT_STATUS_OPTIONS,
  APP_PAYMENT_METHOD_OPTIONS
} from '../../utils/appPaymentLabels';

const EMPTY_FILTERS = { search: '', status: '', payment_method: '', date_from: '', date_to: '' };
const FILTERS_TEMPLATE = 'minmax(220px, 1.6fr) minmax(180px, 1.2fr) minmax(150px, 1fr) minmax(210px, 1.3fr)';
const isPdf = (path) => /\.pdf($|\?)/i.test(path || '');

/**
 * Registro de pagos recibidos desde la App del cliente: filtros por cliente,
 * pedido, estado, método y fecha; revisión del comprobante y confirmación.
 * Se actualiza solo cuando un cliente envía o corrige un pago.
 */
export const AppPaymentRegistryTab = ({ onPendingChange }) => {
  const { socket } = useSocket();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reviewId, setReviewId] = useState(null);
  const [voucher, setVoucher] = useState(null);
  const requestRef = useRef(0);

  // La búsqueda de texto espera a que el usuario deje de escribir
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters(prev => (prev.search === search.trim() ? prev : { ...prev, search: search.trim() }));
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const { status, ...statFilters } = filters;
      const [listResponse, statsResponse] = await Promise.all([
        appPaymentService.list({ ...filters, page, limit: 15 }),
        appPaymentService.stats(statFilters)
      ]);
      if (requestId !== requestRef.current) return;
      setRows(listResponse.data || []);
      setPagination(listResponse.pagination || null);
      setStats(statsResponse.data);
      onPendingChange?.(statsResponse.data?.EN_VERIFICACION?.count ?? 0);
    } catch (err) {
      if (requestId === requestRef.current) setError(err.message);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [filters, page, onPendingChange]);

  useEffect(() => { load(); }, [load]);

  // Tiempo real: un cliente envió/corrigió un pago u otro gerente lo revisó
  useEffect(() => {
    if (!socket) return undefined;
    let timer = null;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(load, 400);
    };
    socket.on('app_payment_update', refresh);
    return () => {
      clearTimeout(timer);
      socket.off('app_payment_update', refresh);
    };
  }, [socket, load]);

  const update = (patch) => {
    setFilters(prev => ({ ...prev, ...patch }));
    setPage(1);
  };

  const reset = () => {
    setSearch('');
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const pair = (key) => stats?.[key] || { count: 0, amount: 0 };

  return (
    <div className="app-pay-registry">
      <StatGrid className="app-pay-registry__stats">
        <StatCard
          tone="amber"
          icon="search"
          label="Por verificar"
          value={pair('EN_VERIFICACION').count}
          caption={formatCurrency(pair('EN_VERIFICACION').amount)}
          loading={!stats}
        />
        <StatCard
          tone="red"
          icon="alert"
          label="Observados"
          sublabel="(esperan al cliente)"
          value={pair('OBSERVADO').count}
          caption={formatCurrency(pair('OBSERVADO').amount)}
          loading={!stats}
        />
        <StatCard
          tone="green"
          icon="checkCircle"
          label="Pagados"
          sublabel="(dinero verificado)"
          value={formatCurrency(pair('PAGADO').amount)}
          caption={pluralize(pair('PAGADO').count, 'pago')}
          loading={!stats}
        />
        <StatCard
          tone="gray"
          icon="clock"
          label="Pendientes"
          sublabel="(sin comprobante)"
          value={pair('PENDIENTE').count}
          caption={formatCurrency(pair('PENDIENTE').amount)}
          loading={!stats}
        />
      </StatGrid>

      {stats?.needs_refund_count > 0 && (
        <div className="app-pay-alert app-pay-alert--red">
          <UiIcon name="alert" size={18} />
          <span>
            Hay {pluralize(stats.needs_refund_count, 'pago abierto', 'pagos abiertos')} de pedidos que ya se <b>cancelaron o se cobraron en la entrega</b>.
            Revísalos: si el dinero ingresó, devuélvelo al cliente y anula el pago.
          </span>
        </div>
      )}

      <FilterPanel
        className="app-pay-registry__filters"
        template={FILTERS_TEMPLATE}
        actions={(
          <>
            <UiButton variant="outline" icon="refresh" onClick={reset}>Limpiar Filtros</UiButton>
            <UiButton icon="search" onClick={load} loading={loading}>Buscar</UiButton>
          </>
        )}
      >
        <FilterField label="Buscar" icon="search" htmlFor="app-pay-search">
          <div className="ui-search-field">
            <UiIcon name="search" size={16} className="ui-search-field__icon" />
            <input
              id="app-pay-search"
              className="app-pay-input ui-search-field__input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cliente, dirección, N° de pedido u operación"
              autoComplete="off"
            />
            {search && (
              <button type="button" className="ui-search-field__clear" onClick={() => setSearch('')} aria-label="Limpiar búsqueda">
                <UiIcon name="close" size={14} />
              </button>
            )}
          </div>
        </FilterField>
        <FilterField label="Estado" icon="status" htmlFor="app-pay-status">
          <SelectField
            id="app-pay-status"
            value={filters.status}
            onChange={(value) => update({ status: value })}
            placeholder="Todos los estados"
            options={APP_PAYMENT_STATUS_OPTIONS}
          />
        </FilterField>
        <FilterField label="Método" icon="creditCard" htmlFor="app-pay-method">
          <SelectField
            id="app-pay-method"
            value={filters.payment_method}
            onChange={(value) => update({ payment_method: value })}
            placeholder="Todos"
            options={APP_PAYMENT_METHOD_OPTIONS}
          />
        </FilterField>
        <FilterField label="Rango de fechas" icon="calendar">
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => update({ date_from: startDate || '', date_to: endDate || '' })}
            placeholder="Desde – Hasta"
            align="right"
          />
        </FilterField>
      </FilterPanel>

      <DataCard icon="list" title="Pagos recibidos desde la App" count={pagination?.total ?? null}>
        {error && <div className="app-pay-alert app-pay-alert--red"><UiIcon name="alert" size={18} /><span>{error}</span></div>}
        {!error && loading && rows.length === 0 && (
          <div className="app-pay-table-state"><span className="app-pay-spinner" /> Cargando pagos...</div>
        )}
        {!error && !loading && rows.length === 0 && (
          <div className="app-pay-table-state">
            <UiIcon name="creditCard" size={34} strokeWidth={1.6} />
            <strong>No hay pagos con estos filtros</strong>
            <span>Cuando un cliente pague su pedido desde la App, aparecerá aquí al instante.</span>
          </div>
        )}
        {rows.length > 0 && (
          <div className={`app-pay-table-wrap ${loading ? 'is-refreshing' : ''}`}>
            <table className="app-pay-table ui-row-hover">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Pedido</th>
                  <th>Método / Operación</th>
                  <th className="is-num">Monto</th>
                  <th className="is-center">Comprobante</th>
                  <th className="is-center">Estado</th>
                  <th>Enviado</th>
                  <th className="is-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const status = getAppPaymentStatus(row.status);
                  const orderStatus = getOrderStatusConfig(row.order_status);
                  const voucherUrl = row.voucher_path ? getUploadUrl(row.voucher_path) : null;
                  const flagged = row.duplicate_operation || row.duplicate_voucher;
                  return (
                    <tr key={row.id} className={row.status === 'EN_VERIFICACION' ? 'is-attention' : ''}>
                      <td className="app-pay-table__customer">
                        <CustomerIdentity
                          address={row.customer_address}
                          district={row.customer_district}
                          name={row.customer_name}
                          details={[row.customer_phone && `Cel. ${row.customer_phone}`]}
                          size="sm"
                        />
                      </td>
                      <td>
                        <span className="app-pay-table__order">{row.order_number}</span>
                        <StatusBadge tone={orderStatus.tone} size="sm">{orderStatus.label}</StatusBadge>
                      </td>
                      <td>
                        <div className="app-pay-table__method">
                          <PaymentBrandIcon method={row.payment_method} size="sm" />
                          <div>
                            <span>{row.method_label}</span>
                            <small>{row.verified_operation_number || row.operation_number ? `N° ${row.verified_operation_number || row.operation_number}` : 'Sin N° de operación'}</small>
                          </div>
                        </div>
                      </td>
                      <td className="is-num">
                        <strong>{formatCurrency(row.amount)}</strong>
                        {row.amount_mismatch && row.status !== 'ANULADO' && (
                          <small className="app-pay-table__warn" title={`Total del pedido: ${formatCurrency(row.order_total)}`}>No cuadra con el pedido</small>
                        )}
                      </td>
                      <td className="is-center">
                        {voucherUrl ? (
                          <button type="button" className="app-pay-thumb" onClick={() => setVoucher(row)} title="Ver comprobante">
                            {isPdf(row.voucher_path)
                              ? <UiIcon name="fileText" size={20} />
                              : <img src={voucherUrl} alt="" loading="lazy" />}
                          </button>
                        ) : <span className="app-pay-muted">—</span>}
                      </td>
                      <td className="is-center">
                        <div className="app-pay-table__status">
                          <StatusBadge tone={status.tone} icon={status.icon} size="sm">{status.label}</StatusBadge>
                          {flagged && row.status !== 'ANULADO' && <small className="app-pay-table__flag"><UiIcon name="alert" size={12} /> Posible repetido</small>}
                          {row.needs_refund && <small className="app-pay-table__flag"><UiIcon name="alert" size={12} /> Revisar devolución</small>}
                          {row.applied_at && <small className="app-pay-muted">Aplicado en entrega</small>}
                        </div>
                      </td>
                      <td className="app-pay-table__date">
                        {row.submitted_at ? (
                          <>
                            <span>{formatDate(row.submitted_at)}</span>
                            <small>{formatTime12(row.submitted_at)}</small>
                          </>
                        ) : <span className="app-pay-muted">No enviado</span>}
                      </td>
                      <td className="is-center">
                        <UiButton
                          size="sm"
                          variant={row.status === 'EN_VERIFICACION' ? 'primary' : 'outline'}
                          icon={row.status === 'EN_VERIFICACION' ? 'checkCircle' : 'eye'}
                          onClick={() => setReviewId(row.id)}
                        >
                          {row.status === 'EN_VERIFICACION' ? 'Verificar' : 'Ver'}
                        </UiButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pagination && pagination.total > 0 && (
          <TablePagination pagination={pagination} onPageChange={setPage} itemLabel="pagos" disabled={loading} />
        )}
      </DataCard>

      <AppPaymentReviewModal
        paymentId={reviewId}
        open={Boolean(reviewId)}
        onClose={() => setReviewId(null)}
        onChanged={load}
      />

      {voucher && (
        <FilePreviewModal
          isOpen
          onClose={() => setVoucher(null)}
          fileUrl={getUploadUrl(voucher.voucher_path)}
          fileName={voucher.voucher_path.split('/').pop()}
          title={`Comprobante ${voucher.code}`}
          description={`Pedido ${voucher.order_number} · ${voucher.customer_name} · ${formatCurrency(voucher.amount)}`}
        />
      )}
    </div>
  );
};

export default AppPaymentRegistryTab;
