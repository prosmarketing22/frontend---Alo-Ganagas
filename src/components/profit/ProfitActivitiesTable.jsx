import { formatCurrency, formatQuantity } from '../../utils/formatters';
import { formatMargin, getAmountTone, getMarginTone } from '../../utils/profitLabels';
import { ProfitEmpty, SkeletonRows } from './ProfitStates';

const COLUMN_COUNT = 9;
const GROUP_LABELS = {
  PRODUCTOS: 'Venta de productos',
  SERVICIOS: 'Servicios a domicilio',
  AJUSTES: 'Ajustes del período'
};

const countText = (row) => {
  if (row.group === 'SERVICIOS') return `${row.count} ${row.count === 1 ? 'servicio finalizado' : 'servicios finalizados'}`;
  if (row.group === 'PRODUCTOS') {
    const units = row.units !== null && row.units !== undefined ? `${formatQuantity(row.units)} unid.` : '';
    return [`${row.count} ${row.count === 1 ? 'pedido' : 'pedidos'}`, units].filter(Boolean).join(' · ');
  }
  return '';
};

const detailText = (row) => {
  const d = row.detail || {};
  if (row.group === 'SERVICIOS') {
    const parts = [];
    if (d.collected) parts.push(`Cobrado ${formatCurrency(d.collected)}`);
    if (d.pending > 0.004) parts.push(`Por cobrar ${formatCurrency(d.pending)}`);
    return parts.join(' · ');
  }
  if (row.group === 'PRODUCTOS') {
    const parts = [];
    if (d.discount) parts.push(`Desc. ${formatCurrency(d.discount)}`);
    if (d.bonus) parts.push(`Bonos ${formatCurrency(d.bonus)}`);
    return parts.join(' · ');
  }
  if (row.key === 'NO_ASIGNADOS') return `Bonos ${formatCurrency(d.bonus)} · Gastos de caja ${formatCurrency(d.expenses)}`;
  return '';
};

/**
 * Utilidad General: venta de GLP, agua, accesorios, productos de limpieza y los servicios
 * (mantenimiento y reparación, lavado de cocina) con un total consolidado.
 * Productos: ingreso = ventas netas; otros costos = bonos + gastos de caja prorrateados.
 * Servicios: ingreso = precio de los servicios finalizados; costo de productos e insumos +
 * mano de obra + otros costos. Los productos usados en un servicio se cuentan solo en el servicio.
 */
export const ProfitActivitiesTable = ({ data, loading = false }) => {
  const rows = data?.rows || [];
  const total = data?.total;
  const showSkeleton = loading && rows.length === 0;
  let lastGroup = null;

  return (
    <>
      <div className={`profit-table-wrap ${loading && rows.length > 0 ? 'is-refreshing' : ''}`}>
        <table className="profit-table profit-activities">
          <thead>
            <tr>
              <th>Actividad</th>
              <th className="is-num">Ingresos</th>
              <th className="is-num">Costo de<br />productos</th>
              <th className="is-num">Mano de<br />obra</th>
              <th className="is-num">Otros costos<br />y bonos</th>
              <th className="is-num">Costo total</th>
              <th className="is-num">Utilidad</th>
              <th className="is-num">Margen</th>
              <th className="is-num">% de los<br />ingresos</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton && <SkeletonRows columns={COLUMN_COUNT} rows={6} />}
            {!showSkeleton && rows.length === 0 && (
              <tr><td colSpan={COLUMN_COUNT}><ProfitEmpty text="No hay actividad en el período seleccionado." /></td></tr>
            )}
            {rows.flatMap((row) => {
              const out = [];
              if (row.group !== lastGroup) {
                lastGroup = row.group;
                out.push(
                  <tr key={`group-${row.group}`} className="profit-activities__group ui-no-row-hover">
                    <td colSpan={COLUMN_COUNT}>{GROUP_LABELS[row.group] || row.group}</td>
                  </tr>
                );
              }
              const detail = detailText(row);
              const count = countText(row);
              out.push(
                <tr key={row.key} className={row.group === 'AJUSTES' ? 'profit-table__unlinked' : ''}>
                  <td>
                    <span className="profit-table__name">{row.label}</span>
                    {(count || detail) && <span className="profit-table__sub">{[count, detail].filter(Boolean).join(' · ')}</span>}
                  </td>
                  <td className="is-num">{row.group === 'AJUSTES' ? '—' : formatCurrency(row.income)}</td>
                  <td className="is-num">{row.group === 'AJUSTES' ? '—' : formatCurrency(row.product_cost)}</td>
                  <td className="is-num">{row.group === 'SERVICIOS' ? formatCurrency(row.labor_cost) : '—'}</td>
                  <td className="is-num">{formatCurrency(row.other_costs)}</td>
                  <td className="is-num">{formatCurrency(row.total_cost)}</td>
                  <td className={`is-num profit-amount profit-amount--${getAmountTone(row.profit)}`}>{formatCurrency(row.profit)}</td>
                  <td className={`is-num profit-margin profit-margin--${getMarginTone(row.margin)}`}>{formatMargin(row.margin, '—')}</td>
                  <td className="is-num">{row.income_share === null || row.income_share === undefined || row.group === 'AJUSTES' ? '—' : `${Number(row.income_share).toFixed(1)}%`}</td>
                </tr>
              );
              return out;
            })}
          </tbody>
          {total && rows.length > 0 && (
            <tfoot>
              <tr className="profit-table__total">
                <td>
                  Utilidad general del período
                  <span className="profit-table__sub">
                    {total.order_count} {total.order_count === 1 ? 'pedido' : 'pedidos'} · {total.service_count} {total.service_count === 1 ? 'servicio' : 'servicios'}
                  </span>
                </td>
                <td className="is-num">{formatCurrency(total.income)}</td>
                <td className="is-num">{formatCurrency(total.product_cost)}</td>
                <td className="is-num">{formatCurrency(total.labor_cost)}</td>
                <td className="is-num">{formatCurrency(total.other_costs)}</td>
                <td className="is-num">{formatCurrency(total.total_cost)}</td>
                <td className="is-num">{formatCurrency(total.profit)}</td>
                <td className="is-num">{formatMargin(total.margin, '—')}</td>
                <td className="is-num">100%</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {data?.scope && !data.scope.includes_services && (
        <p className="profit-hint">
          Los servicios no se incluyen con los filtros de producto, marca, tipo de balón o estado del pedido. Quita esos filtros para verlos en el total.
        </p>
      )}
      {data?.scope?.includes_services && (
        <p className="profit-hint">
          Los productos del inventario usados en un servicio se cuentan una sola vez, como costo del servicio. Detalle por servicio en «Servicios · Reporte de servicios».
        </p>
      )}
    </>
  );
};

export default ProfitActivitiesTable;
