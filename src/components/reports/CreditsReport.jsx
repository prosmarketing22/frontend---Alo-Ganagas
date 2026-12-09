import { useState } from 'react';
import { Link } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError, ReportPager, colorFor } from './ReportStates';
import { ChartCard, KpiCard, PeriodBarChart, DonutChart, RankingBars, SERIES_COLORS, formatMoneyCompact } from './ReportCharts';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { useDebounce } from '../../hooks/useDebounce';
import {
  PAYMENT_METHOD_LABELS,
  ROLE_LABELS,
  formatCurrency,
  formatDate,
  formatDay,
  formatNumber,
  formatTime
} from '../../utils/customerProfile';
import '../../styles/components/ui.css'; // .ui-row-hover: resaltado de fila al pasar el mouse

const METHOD_ORDER = ['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'MIXTO', 'VALE_FISE', 'FISE', 'CREDITO'];

const ORIGIN_LABELS = {
  VENTA_CREDITO: 'Venta a crédito',
  PAGO_MIXTO: 'Pago mixto (parte a crédito)',
  AJUSTE_MANUAL: 'Ajuste manual',
  PAGO_PARCIAL: 'Pago parcial',
  PAGO_TOTAL: 'Pago total'
};

/**
 * Reporte de créditos y pagos: créditos otorgados vs cobrados, métodos de pago,
 * cobranza por cobrador e historial completo de movimientos.
 */
export const CreditsReport = ({ range, refreshKey }) => {
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);
  const { data, loading, error } = useReport(
    reportService.getCredits,
    { ...range, transaction_type: type, search: debouncedSearch, page, limit: 15 },
    refreshKey
  );

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis, series, by_method: byMethod, by_collector: byCollector, transactions } = data;
  const hasActivity = series.some((s) => s.charged + s.paid > 0);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      <div className="rp-kpis">
        <KpiCard icon="🧾" tone="info" label="Créditos otorgados" value={formatCurrency(kpis.charged)} hint={`${kpis.charged_count} crédito(s)`} />
        <KpiCard icon="💵" tone="good" label="Pagos cobrados" value={formatCurrency(kpis.paid)} hint={`${kpis.paid_count} pago(s)`} />
        <KpiCard icon="🎯" tone="violet" label="Tasa de cobranza" value={kpis.collection_rate === null ? '—' : `${formatNumber(kpis.collection_rate, 1)}%`} hint="Cobrado / otorgado en el periodo" />
        <KpiCard icon="📊" tone={kpis.net_change > 0 ? 'critical' : 'good'} label="Variación de la deuda" value={`${kpis.net_change > 0 ? '+' : ''}${formatCurrency(kpis.net_change)}`} hint={kpis.net_change > 0 ? 'La deuda creció' : 'La deuda bajó'} />
        <KpiCard icon="⚙️" tone="warning" label="Ajustes manuales" value={formatCurrency(kpis.adjustments_down + kpis.adjustments_up)} hint={`− ${formatCurrency(kpis.adjustments_down)} · + ${formatCurrency(kpis.adjustments_up)}`} />
        <KpiCard icon="👥" tone="info" label="Clientes con movimientos" value={formatNumber(kpis.customers)} />
      </div>

      <ChartCard title="Créditos otorgados vs pagos cobrados" subtitle="Montos por periodo" empty={!hasActivity}>
        <PeriodBarChart
          data={series}
          granularity={data.range.granularity}
          series={[
            { key: 'charged', label: 'Créditos otorgados', color: SERIES_COLORS[0] },
            { key: 'paid', label: 'Pagos cobrados', color: SERIES_COLORS[1] }
          ]}
        />
      </ChartCard>

      <div className="rp-grid">
        <ChartCard title="Pagos por método" subtitle="Cómo pagan sus créditos los clientes" empty={byMethod.length === 0}>
          <DonutChart
            data={byMethod.map((m) => ({
              key: m.method, label: `${PAYMENT_METHOD_LABELS[m.method] || m.method} (${m.count})`,
              value: m.amount, color: colorFor(m.method, METHOD_ORDER, SERIES_COLORS)
            }))}
            formatValue={formatCurrency}
            centerValue={formatMoneyCompact(kpis.paid)}
            centerLabel="cobrado"
          />
        </ChartCard>
        <ChartCard title="Cobranza por cobrador" subtitle="Quién registró o cobró los pagos" empty={byCollector.length === 0}>
          <RankingBars
            data={byCollector.map((c) => ({ label: c.name, value: c.amount, sub: `${c.count} cobro(s) · ${ROLE_LABELS[c.role] || c.role || ''}` }))}
            color={SERIES_COLORS[1]}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Historial de créditos y pagos"
        subtitle="Cada movimiento del libro de créditos en el periodo"
        actions={(
          <div className="rp-table-filters">
            <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
              <option value="">Créditos y pagos</option>
              <option value="CARGO">Solo créditos</option>
              <option value="ABONO">Solo pagos</option>
            </select>
            <input className="rp-search" type="search" placeholder="Cliente o N° pedido..." value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
        )}
      >
        <div className="cd-table-wrap">
          <table className="cd-table ui-row-hover">
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Cliente</th>
                <th>Movimiento</th>
                <th>Pedido</th>
                <th className="cp-num">Monto</th>
                <th className="cp-num">Deuda después</th>
                <th>Vence / Método</th>
                <th>Calificación</th>
                <th>Usuario</th>
              </tr>
            </thead>
            <tbody>
              {transactions.data.length === 0 && <tr><td colSpan={9} className="cd-table-empty">Sin movimientos para estos filtros.</td></tr>}
              {transactions.data.map((tx) => {
                const isCharge = tx.transaction_type === 'CARGO';
                return (
                  <tr key={tx.id}>
                    <td>{formatDate(tx.date_time_registration)}<span className="cp-cell-sub">{formatTime(tx.date_time_registration)}</span></td>
                    <td><Link to={`/customers/${tx.customer_id}?tab=credits`} className="cd-link">{tx.customer_name}</Link></td>
                    <td>
                      <span className={`cd-tag cd-tag--${isCharge ? 'info' : 'good'}`}>{isCharge ? 'Crédito' : 'Pago'}</span>
                      <span className="cp-cell-sub">{ORIGIN_LABELS[tx.origin] || tx.origin}</span>
                    </td>
                    <td>{tx.order_id ? <Link to={`/orders/${tx.order_id}`} className="cd-link">🧾 {tx.order_number}</Link> : <span className="cp-muted">—</span>}</td>
                    <td className="cp-num"><strong className={isCharge ? 'cd-amount--out' : 'cd-amount--in'}>{isCharge ? '+' : '−'} {formatCurrency(tx.amount)}</strong></td>
                    <td className="cp-num">{formatCurrency(tx.new_debt)}</td>
                    <td>{isCharge ? (tx.due_date ? `📅 ${formatDay(tx.due_date)}` : '—') : (PAYMENT_METHOD_LABELS[tx.payment_method] || tx.payment_method || '—')}</td>
                    <td>{tx.payment_behavior ? <PaymentBehaviorBadge behavior={tx.payment_behavior} size="sm" short /> : <span className="cp-muted">—</span>}</td>
                    <td>{tx.user_name || <span className="cp-muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <ReportPager pagination={transactions.pagination} onPage={setPage} label="movimientos" />
      </ChartCard>
    </div>
  );
};
