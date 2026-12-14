import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError, colorFor } from './ReportStates';
import {
  ChartCard, KpiCard, PeriodBarChart, DonutChart, RankingBars, CategoryBarChart,
  SERIES_COLORS, formatMoneyCompact
} from './ReportCharts';
import {
  PAYMENT_METHOD_LABELS,
  ORDER_STATUS_LABELS,
  formatCurrency,
  formatNumber
} from '../../utils/customerProfile';

const METHOD_ORDER = ['EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'MIXTO', 'VALE_FISE', 'FISE', 'CREDITO'];
const STATUS_ORDER = ['ENTREGADO', 'EN_CAMINO', 'ASIGNADO', 'CONFIRMADO', 'PENDIENTE', 'CANCELADO'];
const PRODUCT_TYPE_LABELS = { BALON_GAS: 'Balón de gas', BIDON_AGUA: 'Bidón de agua', ACCESORIO: 'Accesorio', LIMPIEZA_HOGAR: 'Limpieza del hogar' };

const formatMinutes = (minutes) => {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${minutes % 60} min`;
};

/**
 * Reporte de ventas y pedidos: ventas por periodo, métodos de pago,
 * productos más vendidos, repartidores, horas pico y estados.
 */
export const SalesReport = ({ range, refreshKey }) => {
  const { data, loading, error } = useReport(reportService.getSales, range, refreshKey);

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis } = data;
  const totalByStatus = data.by_status.reduce((s, item) => s + item.count, 0);

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      <div className="rp-kpis">
        <KpiCard icon="💰" tone="good" label="Ventas entregadas" value={formatCurrency(kpis.sales)}
          hint={`${formatNumber(kpis.delivered_orders)} pedido(s) · ${formatCurrency(kpis.ganagas_used)} pagado con Ganagas`} />
        <KpiCard icon="🧾" tone="info" label="Ticket promedio" value={formatCurrency(kpis.avg_ticket)} />
        <KpiCard icon="👥" tone="violet" label="Clientes atendidos" value={formatNumber(kpis.customers)} />
        <KpiCard icon="💳" tone="warning" label="Vendido a crédito" value={formatCurrency(kpis.credit_sales)} />
        <KpiCard icon="🚚" tone="info" label="Tiempo típico de entrega" value={formatMinutes(kpis.median_delivery_minutes)} hint="Mediana, pedidos inmediatos" />
        <KpiCard icon="❌" tone="critical" label="Pedidos cancelados" value={formatNumber(kpis.cancelled)}
          hint={kpis.cancellation_rate === null ? 'Sin pedidos' : `${formatNumber(kpis.cancellation_rate, 1)}% de ${formatNumber(kpis.orders)} pedidos`} />
      </div>

      <ChartCard title="Ventas por periodo" subtitle="Pedidos entregados, por fecha de entrega" empty={data.series.every((s) => s.sales === 0)}>
        <PeriodBarChart
          data={data.series}
          granularity={data.range.granularity}
          series={[{ key: 'sales', label: 'Ventas', color: SERIES_COLORS[0] }]}
          extraTooltip={(item) => [{ label: 'Pedidos', value: formatNumber(item.orders) }]}
        />
      </ChartCard>

      <div className="rp-grid">
        <ChartCard title="Ventas por método de pago" subtitle="Los pagos mixtos se reparten en sus métodos" empty={data.by_method.length === 0}>
          <DonutChart
            data={data.by_method.map((m) => ({
              key: m.method, label: PAYMENT_METHOD_LABELS[m.method] || m.method,
              value: m.amount, color: colorFor(m.method, METHOD_ORDER, SERIES_COLORS)
            }))}
            formatValue={formatCurrency}
            centerValue={formatMoneyCompact(data.by_method.reduce((s, m) => s + m.amount, 0))}
            centerLabel="cobrado"
          />
        </ChartCard>
        <ChartCard title="Productos más vendidos" subtitle="Por monto vendido" empty={data.top_products.length === 0}>
          <RankingBars
            data={data.top_products.map((p) => ({
              label: p.name, value: p.amount,
              sub: `${formatNumber(p.quantity, Number.isInteger(p.quantity) ? 0 : 2)} unid. · ${PRODUCT_TYPE_LABELS[p.product_type] || p.product_type}`
            }))}
            color={SERIES_COLORS[0]}
          />
        </ChartCard>
      </div>

      <div className="rp-grid">
        <ChartCard title="Pedidos por hora del día" subtitle="Hora en que el cliente hizo el pedido (Lima)" empty={data.by_hour.every((h) => h.orders === 0)}>
          <CategoryBarChart
            data={data.by_hour.map((h) => ({ label: `${h.hour}h`, tooltipTitle: `${h.hour}:00 – ${h.hour}:59`, value: h.orders }))}
            valueLabel="Pedidos"
            color={SERIES_COLORS[0]}
            tickInterval={2}
          />
        </ChartCard>
        <ChartCard title="Entregas por repartidor" empty={data.by_deliverer.length === 0}>
          <RankingBars
            data={data.by_deliverer.map((d) => ({ label: d.name, value: d.orders, sub: `Vendido ${formatCurrency(d.amount)}` }))}
            formatValue={(v) => `${formatNumber(v)} pedido(s)`}
            color={SERIES_COLORS[2]}
          />
        </ChartCard>
      </div>

      <ChartCard title="Pedidos registrados por estado" subtitle="Pedidos creados en el periodo y su estado actual" empty={totalByStatus === 0}>
        <DonutChart
          data={data.by_status.map((s) => ({
            key: s.status, label: ORDER_STATUS_LABELS[s.status] || s.status,
            value: s.count, color: colorFor(s.status, STATUS_ORDER, SERIES_COLORS)
          }))}
          centerValue={formatNumber(totalByStatus)}
          centerLabel="pedidos"
        />
      </ChartCard>
    </div>
  );
};
