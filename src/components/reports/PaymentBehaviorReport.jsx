import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError } from './ReportStates';
import {
  ChartCard, KpiCard, PeriodBarChart, DonutChart, CategoryBarChart,
  STATUS_COLORS, SERIES_COLORS, formatMoneyCompact
} from './ReportCharts';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { matchesCustomer } from '../../utils/textSearch';
import {
  PAYMENT_BEHAVIORS,
  PAYMENT_BEHAVIOR_OPTIONS,
  formatCurrency,
  formatDate,
  formatNumber
} from '../../utils/customerProfile';
import '../../styles/components/ui.css'; // .ui-row-hover: resaltado de fila al pasar el mouse

const BEHAVIOR_COLORS = { PUNTUAL: STATUS_COLORS.good, DEMORA: STATUS_COLORS.warning, RIESGO: STATUS_COLORS.critical };
const BEHAVIOR_ICONS = { PUNTUAL: '✅', DEMORA: '🕒', RIESGO: '⚠️' };
const PAGE_SIZE = 15;

/**
 * Reporte de cobranza y comportamiento de pago:
 * cuántas veces pagó puntual / con retraso, días promedio de demora,
 * deuda pendiente y vencida, antigüedad de la deuda.
 */
export const PaymentBehaviorReport = ({ range, refreshKey }) => {
  const [behavior, setBehavior] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error } = useReport(reportService.getPaymentBehavior, { ...range, payment_behavior: behavior }, refreshKey);

  const rows = useMemo(() => {
    // Búsqueda universal (sin tildes ni mayúsculas, palabras en cualquier orden), igual que Clientes
    const list = data?.customers || [];
    return list.filter((r) => matchesCustomer(r, search));
  }, [data, search]);

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis, series, distribution, aging } = data;
  const totalPages = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasPayments = series.some((s) => s.on_time + s.late > 0);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      <div className="rp-chips">
        <button type="button" className={`cd-chip-btn ${behavior === '' ? 'is-active' : ''}`} onClick={() => { setBehavior(''); setPage(1); }}>
          Todos los clientes
        </button>
        {PAYMENT_BEHAVIOR_OPTIONS.map((option) => (
          <button key={option.value} type="button" className={`cd-chip-btn ${behavior === option.value ? 'is-active' : ''}`}
            onClick={() => { setBehavior(option.value); setPage(1); }}>
            {BEHAVIOR_ICONS[option.value]} {option.label}
          </button>
        ))}
      </div>

      <div className="rp-kpis">
        <KpiCard icon="💰" tone="info" label="Deuda pendiente (hoy)" value={formatCurrency(kpis.pending_debt)} hint={`${kpis.customers_with_debt} cliente(s) con deuda`} />
        <KpiCard icon="⚠️" tone="critical" label="Deuda vencida (hoy)" value={formatCurrency(kpis.overdue_debt)} hint={`${kpis.customers_overdue} cliente(s) con vencidos`} />
        <KpiCard icon="✅" tone="good" label="Veces que pagaron puntual" value={formatNumber(kpis.paid_on_time)} hint="Créditos cancelados en el periodo" />
        <KpiCard icon="🕒" tone="warning" label="Veces que pagaron con retraso" value={formatNumber(kpis.paid_late)} hint="Créditos cancelados en el periodo" />
        <KpiCard icon="🎯" tone="violet" label="Puntualidad" value={kpis.on_time_rate === null ? '—' : `${formatNumber(kpis.on_time_rate, 1)}%`} hint="Pagados a tiempo / pagados" />
        <KpiCard icon="⏳" tone="warning" label="Días promedio de retraso" value={formatNumber(kpis.avg_days_late, 1)} hint={`Pagan en ${formatNumber(kpis.avg_days_to_pay, 1)} días en promedio`} />
      </div>

      <div className="rp-grid rp-grid--wide">
        <ChartCard title="Pagos puntuales vs con retraso" subtitle="Créditos cancelados en cada periodo, según su fecha de vencimiento" empty={!hasPayments}>
          <PeriodBarChart
            data={series}
            granularity={data.range.granularity}
            series={[
              { key: 'on_time', label: '✅ Puntuales', color: STATUS_COLORS.good },
              { key: 'late', label: '🕒 Con retraso', color: STATUS_COLORS.serious }
            ]}
            formatValue={(v) => `${formatNumber(v)} crédito(s)`}
            axisFormat={(v) => formatNumber(v)}
            extraTooltip={(item) => (item.late > 0 ? [{ label: 'Días prom. de retraso', value: formatNumber(item.avg_days_late, 1) }] : [])}
          />
        </ChartCard>
        <ChartCard title="Clientes por comportamiento de pago" subtitle="Calificación vigente de cada cliente">
          <DonutChart
            data={distribution.map((d) => ({
              key: d.behavior, label: PAYMENT_BEHAVIORS[d.behavior].label, icon: BEHAVIOR_ICONS[d.behavior],
              value: d.customers, color: BEHAVIOR_COLORS[d.behavior]
            }))}
            centerValue={formatNumber(distribution.reduce((s, d) => s + d.customers, 0))}
            centerLabel="clientes"
          />
        </ChartCard>
      </div>

      <div className="rp-grid">
        <ChartCard title="Antigüedad de la deuda pendiente" subtitle="Monto pendiente según días de atraso (estado actual)" empty={aging.every((a) => a.amount === 0)}>
          <CategoryBarChart
            data={aging.map((a) => ({ label: a.label, value: a.amount, tooltipTitle: `${a.label} · ${a.count} crédito(s)` }))}
            color={SERIES_COLORS[0]}
            formatValue={formatCurrency}
            axisFormat={formatMoneyCompact}
            valueLabel="Pendiente"
          />
        </ChartCard>
        <ChartCard title="Deuda pendiente por comportamiento" subtitle="Cuánto deben hoy los clientes de cada calificación" empty={distribution.every((d) => d.debt === 0)}>
          <DonutChart
            data={distribution.map((d) => ({
              key: d.behavior, label: PAYMENT_BEHAVIORS[d.behavior].label, icon: BEHAVIOR_ICONS[d.behavior],
              value: d.debt, color: BEHAVIOR_COLORS[d.behavior]
            }))}
            formatValue={formatCurrency}
            centerValue={formatMoneyCompact(distribution.reduce((s, d) => s + d.debt, 0))}
            centerLabel="deuda"
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Detalle por cliente"
        subtitle="Clientes con pagos en el periodo o deuda actual · ordenados por deuda vencida"
        actions={(
          <input className="rp-search" type="search" placeholder="Buscar cliente o teléfono..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        )}
        empty={rows.length === 0}
        emptyText="No hay clientes con créditos para estos filtros"
      >
        <div className="cd-table-wrap">
          <table className="cd-table ui-row-hover">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Comportamiento</th>
                <th>Condición</th>
                <th className="cp-num">Pagó puntual</th>
                <th className="cp-num">Pagó con retraso</th>
                <th className="cp-num">Días prom. retraso</th>
                <th className="cp-num">Deuda actual</th>
                <th className="cp-num">Vencido</th>
                <th className="cp-num">Mayor atraso</th>
                <th>Último pago</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link to={`/customers/${row.id}?tab=credit`} className="cd-link">{row.full_name}</Link>
                    {row.phone && <span className="cp-cell-sub">{row.phone}</span>}
                  </td>
                  <td><PaymentBehaviorBadge behavior={row.payment_behavior} size="sm" /></td>
                  <td>{row.payment_condition === 'CREDITO' ? `Crédito · ${row.credit_days} días` : 'Contado'}</td>
                  <td className="cp-num">{row.paid_on_time}</td>
                  <td className="cp-num">{row.paid_late}</td>
                  <td className="cp-num">{row.paid_late > 0 ? formatNumber(row.avg_days_late, 1) : '—'}</td>
                  <td className="cp-num"><strong>{formatCurrency(row.pending_debt)}</strong></td>
                  <td className="cp-num">{row.overdue_debt > 0 ? <strong className="cd-amount--out">{formatCurrency(row.overdue_debt)}</strong> : <span className="cp-muted">—</span>}</td>
                  <td className="cp-num">{row.max_days_overdue > 0 ? `${row.max_days_overdue} días` : '—'}</td>
                  <td>{row.last_payment_date ? formatDate(row.last_payment_date) : <span className="cp-muted">Sin pagos</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="cd-pagination">
            <button type="button" className="customers-pagination-btn" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>Anterior</button>
            <span>Página {currentPage} de {totalPages} · {rows.length} clientes</span>
            <button type="button" className="customers-pagination-btn" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>Siguiente</button>
          </div>
        )}
      </ChartCard>
    </div>
  );
};
