import { useNavigate } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError, colorFor } from './ReportStates';
import {
  ChartCard, KpiCard, PeriodBarChart, DonutChart, RankingBars, CategoryBarChart,
  SERIES_COLORS, STATUS_COLORS
} from './ReportCharts';
import {
  PAYMENT_BEHAVIORS,
  CUSTOMER_TYPE_LABELS,
  LOYALTY_LABELS,
  ROLE_LABELS,
  formatNumber
} from '../../utils/customerProfile';

const BEHAVIOR_COLORS = { PUNTUAL: STATUS_COLORS.good, DEMORA: STATUS_COLORS.warning, RIESGO: STATUS_COLORS.critical };
const BEHAVIOR_ICONS = { PUNTUAL: '✅', DEMORA: '🕒', RIESGO: '⚠️' };
const TYPE_ORDER = ['PERSONA_NATURAL', 'NEGOCIO'];
const LEVEL_ORDER = ['BRONCE', 'PLATA', 'ORO'];
const CONDITION_ORDER = ['CONTADO', 'CREDITO'];

/**
 * Reporte de clientes: altas por periodo, quién registró a cada cliente,
 * composición de la cartera y mejores compradores.
 */
export const CustomersReport = ({ range, refreshKey }) => {
  const navigate = useNavigate();
  const { data, loading, error } = useReport(reportService.getCustomers, range, refreshKey);

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis } = data;
  const sum = (list) => list.reduce((s, item) => s + item.count, 0);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      <div className="rp-kpis">
        <KpiCard icon="👥" tone="info" label="Total clientes" value={formatNumber(kpis.total)} />
        <KpiCard icon="✅" tone="good" label="Activos" value={formatNumber(kpis.active)} hint={kpis.total ? `${Math.round((kpis.active / kpis.total) * 100)}% de la cartera` : ''} />
        <KpiCard icon="⏸️" tone="critical" label="Inactivos" value={formatNumber(kpis.inactive)} />
        <KpiCard icon="🆕" tone="violet" label="Nuevos en el periodo" value={formatNumber(kpis.new_customers)} />
        <KpiCard icon="💳" tone="info" label="Con crédito" value={formatNumber(kpis.with_credit)} />
        <KpiCard icon="💤" tone="warning" label="Sin compras en 30 días" value={formatNumber(kpis.without_recent_purchase)} hint={`${kpis.never_purchased} nunca compraron`} />
      </div>

      <div className="rp-grid rp-grid--wide">
        <ChartCard title="Clientes registrados por periodo" empty={data.series.every((s) => s.registered === 0)}>
          <PeriodBarChart
            data={data.series}
            granularity={data.range.granularity}
            series={[{ key: 'registered', label: 'Clientes registrados', color: SERIES_COLORS[0] }]}
            formatValue={(v) => `${formatNumber(v)} cliente(s)`}
            axisFormat={(v) => formatNumber(v)}
          />
        </ChartCard>
        <ChartCard title="Registros por usuario" subtitle="Cuántos clientes registró cada usuario en el periodo" empty={data.by_registrar.length === 0}>
          <RankingBars
            data={data.by_registrar.map((r) => ({
              label: r.user_id ? r.name : 'Auto-registro (app)',
              value: r.count,
              sub: ROLE_LABELS[r.role] || r.role
            }))}
            formatValue={(v) => `${formatNumber(v)} cliente(s)`}
            color={SERIES_COLORS[2]}
          />
        </ChartCard>
      </div>

      <div className="rp-grid rp-grid--4">
        <ChartCard title="Por comportamiento de pago">
          <DonutChart
            data={data.by_behavior.map((b) => ({ key: b.key, label: PAYMENT_BEHAVIORS[b.key]?.label || b.key, icon: BEHAVIOR_ICONS[b.key], value: b.count, color: BEHAVIOR_COLORS[b.key] }))}
            centerValue={formatNumber(sum(data.by_behavior))}
            centerLabel="clientes"
            height={170}
          />
        </ChartCard>
        <ChartCard title="Por condición de pago">
          <DonutChart
            data={data.by_condition.map((c) => ({ key: c.key, label: c.key === 'CREDITO' ? 'Crédito' : 'Contado', value: c.count, color: colorFor(c.key, CONDITION_ORDER, SERIES_COLORS) }))}
            centerValue={formatNumber(sum(data.by_condition))}
            centerLabel="clientes"
            height={170}
          />
        </ChartCard>
        <ChartCard title="Por tipo de cliente">
          <DonutChart
            data={data.by_type.map((t) => ({ key: t.key, label: CUSTOMER_TYPE_LABELS[t.key] || t.key, value: t.count, color: colorFor(t.key, TYPE_ORDER, SERIES_COLORS) }))}
            centerValue={formatNumber(sum(data.by_type))}
            centerLabel="clientes"
            height={170}
          />
        </ChartCard>
        <ChartCard title="Por nivel">
          <DonutChart
            data={data.by_level.map((l) => ({ key: l.key, label: LOYALTY_LABELS[l.key] || l.key, value: l.count, color: colorFor(l.key, LEVEL_ORDER, SERIES_COLORS) }))}
            centerValue={formatNumber(sum(data.by_level))}
            centerLabel="clientes"
            height={170}
          />
        </ChartCard>
      </div>

      <div className="rp-grid">
        <ChartCard title="Clientes por distrito" subtitle="Los 8 distritos con más clientes" empty={data.by_district.length === 0}>
          <CategoryBarChart
            data={data.by_district.map((d) => ({ label: d.key, value: d.count }))}
            valueLabel="Clientes"
            color={SERIES_COLORS[0]}
          />
        </ChartCard>
        <ChartCard title="Mejores clientes del periodo" subtitle="Por monto comprado (pedidos entregados)" empty={data.top_buyers.length === 0}>
          <RankingBars
            data={data.top_buyers.map((b) => ({
              id: b.id, label: b.full_name, value: b.amount,
              sub: `${b.orders} pedido(s) · ${PAYMENT_BEHAVIORS[b.payment_behavior]?.label || ''}`
            }))}
            color={SERIES_COLORS[1]}
            onSelect={(item) => navigate(`/customers/${item.id}`)}
          />
        </ChartCard>
      </div>

      <p className="rp-footnote">
        Clientes registrados en el periodo por rol: {data.by_role.map((r) => `${ROLE_LABELS[r.role] || r.role} ${formatNumber(r.count)}`).join(' · ') || 'sin registros'}
      </p>
    </div>
  );
};
