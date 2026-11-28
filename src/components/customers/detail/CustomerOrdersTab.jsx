import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { customerService } from '../../../services/customerService';
import { DateRangePicker } from '../../common/DateRangePicker';
import { KpiCard } from '../../reports/ReportCharts';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  formatCurrency,
  formatDate,
  formatDay,
  formatTime
} from '../../../utils/customerProfile';

const PAGE_SIZE = 15;

const STATUS_TONES = {
  PENDIENTE: 'warning', CONFIRMADO: 'info', ASIGNADO: 'info', EN_CAMINO: 'violet', ENTREGADO: 'good', CANCELADO: 'critical'
};

const CreditStatus = ({ order }) => {
  if (!order.credit_amount) return null;
  const pending = parseFloat(order.credit_pending) || 0;
  if (pending <= 0) return <span className="cd-tag cd-tag--good">Crédito pagado</span>;
  return (
    <span className="cd-tag cd-tag--critical">
      Debe {formatCurrency(pending)}{order.credit_due_date ? ` · vence ${formatDay(order.credit_due_date)}` : ''}
    </span>
  );
};

/**
 * Pestaña "Pedidos": pedidos del cliente con filtros por estado y rango de fechas.
 */
export const CustomerOrdersTab = ({ customerId }) => {
  const [filters, setFilters] = useState({ status: '', date_from: '', date_to: '' });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  useEffect(() => {
    let active = true;
    customerService.getOrders(customerId, { ...filters, page, limit: PAGE_SIZE })
      .then((response) => { if (active) setResult(response); })
      .catch((err) => { if (active) setError(err.message || 'No se pudo cargar los pedidos'); });
    return () => { active = false; };
  }, [customerId, filters, page]);

  if (error) return <div className="cp-alert cp-alert--danger">⚠️ {error}</div>;

  const totals = result?.totals;
  const pagination = result?.pagination;

  return (
    <div className="cd-stack">
      <div className="cd-kpis">
        <KpiCard icon="📦" tone="info" label="Pedidos (filtro actual)" value={totals ? totals.total : '—'} />
        <KpiCard icon="✅" tone="good" label="Entregados" value={totals ? totals.delivered_count : '—'} />
        <KpiCard icon="💰" tone="violet" label="Monto entregado" value={totals ? formatCurrency(totals.delivered_amount) : '—'} />
      </div>

      <div className="cd-toolbar cd-toolbar--filters">
        <div className="cd-filter">
          <label>Estado</label>
          <select value={filters.status} onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}>
            <option value="">Todos los estados</option>
            {Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="cd-filter cd-filter--range">
          <label>Fecha del pedido</label>
          <DateRangePicker
            startDate={filters.date_from}
            endDate={filters.date_to}
            onChange={({ startDate, endDate }) => setFilters((prev) => ({ ...prev, date_from: startDate, date_to: endDate }))}
            placeholder="Desde – Hasta"
          />
        </div>
      </div>

      <div className="cd-table-wrap">
        <table className="cd-table">
          <thead>
            <tr>
              <th>N° pedido</th>
              <th>Fecha y hora</th>
              <th>Productos</th>
              <th className="cp-num">Total</th>
              <th>Pago</th>
              <th>Estado</th>
              <th>Repartidor</th>
            </tr>
          </thead>
          <tbody>
            {!result && <tr><td colSpan={7}><div className="cp-loading"><span className="cp-spinner" /> Cargando pedidos...</div></td></tr>}
            {result && result.data.length === 0 && (
              <tr><td colSpan={7} className="cd-table-empty">No hay pedidos con estos filtros.</td></tr>
            )}
            {result?.data.map((order) => (
              <tr key={order.id}>
                <td>
                  <Link to={`/orders/${order.id}`} className="cd-link">🧾 {order.order_number}</Link>
                  {order.scheduled_at && <span className="cp-cell-sub">📅 Programado: {formatDate(order.scheduled_at)} {formatTime(order.scheduled_at)}</span>}
                </td>
                <td>{formatDate(order.order_datetime)}<span className="cp-cell-sub">{formatTime(order.order_datetime)}</span></td>
                <td className="cd-items">{order.items || '—'}</td>
                <td className="cp-num"><strong>{formatCurrency(order.total)}</strong>
                  {parseFloat(order.ganagas_balance_used) > 0 && <span className="cp-cell-sub">Ganagas usado {formatCurrency(order.ganagas_balance_used)}</span>}
                </td>
                <td>
                  {PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method}
                  <div><CreditStatus order={order} /></div>
                </td>
                <td><span className={`cd-tag cd-tag--${STATUS_TONES[order.order_status] || 'info'}`}>{ORDER_STATUS_LABELS[order.order_status] || order.order_status}</span></td>
                <td>{order.deliverer_name || <span className="cp-muted">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="cd-pagination">
          <button type="button" className="customers-pagination-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span>Página {pagination.page} de {pagination.totalPages} · {pagination.total} pedidos</span>
          <button type="button" className="customers-pagination-btn" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Siguiente</button>
        </div>
      )}
    </div>
  );
};
