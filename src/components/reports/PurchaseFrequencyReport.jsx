import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { subDays, format } from 'date-fns';
import { reportService } from '../../services/reportService';
import { useReport } from './useReport';
import { ReportLoading, ReportError } from './ReportStates';
import { ChartCard, KpiCard, DonutChart, CategoryBarChart, STATUS_COLORS, SERIES_COLORS } from './ReportCharts';
import { PaymentBehaviorBadge } from '../customers/PaymentBehaviorBadge';
import { ProductThumb, PurchaseRhythmBadge, PURCHASE_RHYTHM } from '../customers/PurchaseHabits';
import { CustomerAddress } from '../common/CustomerIdentity';
import { matchesCustomer } from '../../utils/textSearch';
import { formatDay, formatNumber } from '../../utils/customerProfile';
import '../../styles/components/ui.css'; // .ui-row-hover: resaltado de fila al pasar el mouse

const PAGE_SIZE = 15;
const RHYTHM_ORDER = ['ATRASADO', 'POR_COMPRAR', 'AL_DIA', 'SIN_DATOS'];
const RHYTHM_COLORS = {
  ATRASADO: STATUS_COLORS.critical,
  POR_COMPRAR: STATUS_COLORS.warning,
  AL_DIA: STATUS_COLORS.good,
  SIN_DATOS: '#a8b3c7'
};
const RHYTHM_ICONS = { ATRASADO: '⏰', POR_COMPRAR: '🔔', AL_DIA: '✅', SIN_DATOS: '1️⃣' };
const MIN_RECOMMENDED_DAYS = 90;

/**
 * Tiempo promedio entre compras de gas por cliente: cada cuánto se le termina
 * el gas, cuándo debería volver a comprar y quiénes ya se pasaron de su ritmo.
 */
export const PurchaseFrequencyReport = ({ range, refreshKey, onRangeChange }) => {
  const [rhythm, setRhythm] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, error } = useReport(reportService.getPurchaseFrequency, range, refreshKey);

  const rows = useMemo(() => {
    let list = data?.rows || [];
    if (rhythm) list = list.filter((r) => r.status === rhythm);
    // Búsqueda universal (sin tildes ni mayúsculas, palabras en cualquier orden), igual que Clientes
    return list.filter((r) => matchesCustomer(r, search));
  }, [data, rhythm, search]);

  if (error) return <ReportError message={error} />;
  if (!data) return <ReportLoading />;

  const { kpis, distribution } = data;
  const totalPages = Math.max(Math.ceil(rows.length / PAGE_SIZE), 1);
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const shortRange = data.range.days < MIN_RECOMMENDED_DAYS;
  const rhythmCounts = { ATRASADO: kpis.overdue, POR_COMPRAR: kpis.due, AL_DIA: kpis.on_track, SIN_DATOS: kpis.single_purchase };

  const useSixMonths = () => {
    const today = new Date();
    onRangeChange?.({ date_from: format(subDays(today, 179), 'yyyy-MM-dd'), date_to: format(today, 'yyyy-MM-dd') });
  };

  return (
    <div className={`rp-report ${loading ? 'rp-report--refreshing' : ''}`}>
      {shortRange && (
        <div className="rp-hint">
          <span>
            💡 El periodo tiene {data.range.days} días. Para medir cada cuánto compran conviene un periodo amplio:
            con pocos días casi todos los clientes tienen una sola compra.
          </span>
          {onRangeChange && (
            <button type="button" className="cp-btn cp-btn--outline" onClick={useSixMonths}>Usar últimos 6 meses</button>
          )}
        </div>
      )}

      <div className="rp-chips">
        <button type="button" className={`cd-chip-btn ${rhythm === '' ? 'is-active' : ''}`} onClick={() => { setRhythm(''); setPage(1); }}>
          Todos los clientes
        </button>
        {RHYTHM_ORDER.map((key) => (
          <button key={key} type="button" className={`cd-chip-btn ${rhythm === key ? 'is-active' : ''}`}
            onClick={() => { setRhythm(key); setPage(1); }}>
            {RHYTHM_ICONS[key]} {key === 'SIN_DATOS' ? 'Una sola compra' : PURCHASE_RHYTHM[key].label} ({rhythmCounts[key]})
          </button>
        ))}
      </div>

      <div className="rp-kpis">
        <KpiCard icon="⏱️" tone="info" label="Promedio entre compras"
          value={kpis.avg_days === null ? '—' : `${formatNumber(kpis.avg_days, 1)} días`}
          hint="Promedio de los clientes con 2+ compras" />
        <KpiCard icon="📏" tone="violet" label="Mediana"
          value={kpis.median_days === null ? '—' : `${formatNumber(kpis.median_days, 1)} días`}
          hint="La mitad compra con esta frecuencia o más seguido" />
        <KpiCard icon="👥" tone="neutral" label="Clientes medidos" value={`${kpis.measurable} de ${kpis.customers}`}
          hint={`${kpis.single_purchase} con una sola compra en el periodo`} />
        <KpiCard icon="⏰" tone="critical" label="Atrasados" value={formatNumber(kpis.overdue)}
          hint="Pasaron más de lo habitual sin comprar" />
        <KpiCard icon="🔔" tone="warning" label="Les toca comprar" value={formatNumber(kpis.due)}
          hint="Dentro de su intervalo habitual" />
        <KpiCard icon="✅" tone="good" label="Al día" value={formatNumber(kpis.on_track)} hint="Aún no les toca" />
      </div>

      <div className="rp-grid">
        <ChartCard title="¿Cada cuánto compran gas?" subtitle="Clientes según su tiempo promedio entre compras"
          empty={distribution.every((d) => d.count === 0)} emptyText="Ningún cliente tiene 2 compras en el periodo">
          <CategoryBarChart
            data={distribution.map((d) => ({ label: d.label, value: d.count, tooltipTitle: d.label }))}
            color={SERIES_COLORS[0]}
            formatValue={(v) => `${formatNumber(v)} cliente(s)`}
            valueLabel="Clientes"
          />
        </ChartCard>
        <ChartCard title="Ritmo de compra hoy" subtitle="Días sin comprar comparados con su propio promedio" empty={kpis.customers === 0}>
          <DonutChart
            data={RHYTHM_ORDER.map((key) => ({
              key,
              label: key === 'SIN_DATOS' ? 'Una sola compra' : PURCHASE_RHYTHM[key].label,
              icon: RHYTHM_ICONS[key],
              value: rhythmCounts[key],
              color: RHYTHM_COLORS[key]
            }))}
            centerValue={formatNumber(kpis.customers)}
            centerLabel="clientes"
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Detalle por cliente"
        subtitle={`Compras de gas entregadas · días sin comprar al ${formatDay(data.reference_date)} · primero los atrasados`}
        actions={(
          <input className="rp-search" type="search" placeholder="Buscar cliente, dirección o teléfono..." value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        )}
        empty={rows.length === 0}
        emptyText="No hay clientes con compras de gas para estos filtros"
      >
        <div className="cd-table-wrap">
          <table className="cd-table ui-row-hover">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Balón habitual</th>
                <th className="cp-num">Compras</th>
                <th className="cp-num">Promedio</th>
                <th className="cp-num">Más corto / largo</th>
                <th>Última compra</th>
                <th className="cp-num">Días sin comprar</th>
                <th>Próxima estimada</th>
                <th>Ritmo</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.customer_id}>
                  <td className="rp-customer-cell">
                    <CustomerAddress address={row.address} district={row.district} />
                    <Link to={`/customers/${row.customer_id}`} className="cd-link">{row.full_name}</Link>
                    <span className="rp-customer-meta">
                      {row.phone && <span className="cp-cell-sub">{row.phone}</span>}
                      {row.payment_behavior !== 'PUNTUAL' && <PaymentBehaviorBadge behavior={row.payment_behavior} size="sm" short />}
                    </span>
                  </td>
                  <td>
                    {row.habitual_product ? (
                      <span className="rp-product-cell">
                        <ProductThumb imagePath={row.habitual_product.image_path} name={row.habitual_product.name} size="sm" />
                        {row.habitual_product.name}
                      </span>
                    ) : '—'}
                  </td>
                  <td className="cp-num">{row.purchase_days}</td>
                  <td className="cp-num"><strong>{row.avg_days === null ? '—' : `${formatNumber(row.avg_days, 1)} d`}</strong></td>
                  <td className="cp-num">{row.avg_days === null ? '—' : `${row.min_days} / ${row.max_days} d`}</td>
                  <td>{formatDay(row.last_day)}</td>
                  <td className="cp-num">{row.days_since_last}</td>
                  <td>{row.next_purchase_date ? formatDay(row.next_purchase_date) : <span className="cp-muted">—</span>}</td>
                  <td><PurchaseRhythmBadge status={row.status} /></td>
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
