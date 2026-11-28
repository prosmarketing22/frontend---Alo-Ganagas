import { useMemo } from 'react';
import { formatCurrency, formatQuantity } from '../../utils/formatters';
import { formatMargin, getAmountTone, getMarginTone, getProductTypeConfig } from '../../utils/profitLabels';
import { computeMetrics } from './profitMath';
import { ProfitEmpty, SkeletonRows } from './ProfitStates';

const COLUMN_COUNT = 12;

/** Agrupa las filas por producto en marca o tipo de producto */
const groupRows = (rows, keyOf, labelOf) => {
  const groups = new Map();
  rows.forEach(row => {
    const key = keyOf(row);
    const current = groups.get(key) || {
      key,
      label: labelOf(row),
      products: 0,
      units: 0,
      sales: 0,
      discount: 0,
      cost: 0,
      bonus: 0,
      variable_cost: 0,
      operating_cost: 0
    };
    current.products += 1;
    ['units', 'sales', 'discount', 'cost', 'bonus', 'variable_cost', 'operating_cost'].forEach(field => {
      current[field] += Number(row[field]) || 0;
    });
    groups.set(key, current);
  });
  return [...groups.values()]
    .map(group => ({ ...group, ...computeMetrics(group) }))
    .sort((a, b) => b.profit - a.profit);
};

const GroupTable = ({ title, rows, labelHeader }) => (
  <div className="profit-group">
    <h3 className="profit-group__title">{title}</h3>
    <div className="profit-table-wrap">
      <table className="profit-table profit-table--compact">
        <thead>
          <tr>
            <th>{labelHeader}</th>
            <th className="is-num">Ventas</th>
            <th className="is-num">Bonos</th>
            <th className="is-num">Utilidad real</th>
            <th className="is-num">Margen</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row.key}>
              <td>
                <span className="profit-table__name">{row.label}</span>
                <span className="profit-table__sub">{row.products} {row.products === 1 ? 'producto' : 'productos'}</span>
              </td>
              <td className="is-num">{formatCurrency(row.sales)}</td>
              <td className="is-num">{formatCurrency(row.bonus)}</td>
              <td className={`is-num profit-amount profit-amount--${getAmountTone(row.profit)}`}>
                {formatCurrency(row.profit)}
              </td>
              <td className={`is-num profit-margin profit-margin--${getMarginTone(row.margin)}`}>
                {formatMargin(row.margin, '—')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/**
 * Utilidad por producto (tabla principal de 2.png) + resumen por marca y por tipo.
 * Las filas de "no asociados" y el total cuadran la tabla con las tarjetas.
 */
export const ProfitByProductTable = ({ rows = [], summary, loading = false }) => {
  const breakdown = summary?.breakdown || {};
  const unattributedBonus = Number(breakdown.unattributed_bonus) || 0;
  const unallocatedCosts = (Number(breakdown.unallocated_variable_cost) || 0)
    + (Number(breakdown.unallocated_operating_cost) || 0);
  const hasUnlinked = unattributedBonus !== 0 || unallocatedCosts !== 0;

  const byBrand = useMemo(
    () => groupRows(rows, row => row.brand_id || 0, row => row.brand_name || 'Sin marca'),
    [rows]
  );
  const byType = useMemo(
    () => groupRows(rows, row => row.product_type || '-', row => getProductTypeConfig(row.product_type).label),
    [rows]
  );

  const showSkeleton = loading && rows.length === 0;

  return (
    <>
      <div className="profit-table-wrap">
        <table className="profit-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Marca</th>
              <th>Tipo</th>
              <th className="is-num">Unidades</th>
              <th className="is-num">Ventas</th>
              <th className="is-num">Descuentos</th>
              <th className="is-num">Costo</th>
              <th className="is-num">Utilidad<br />bruta</th>
              <th className="is-num">Bonos<br />Ganagas</th>
              <th className="is-num">Otros<br />costos</th>
              <th className="is-num">Utilidad real</th>
              <th className="is-num">Margen</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton && <SkeletonRows columns={COLUMN_COUNT} />}
            {!showSkeleton && rows.length === 0 && (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <ProfitEmpty text="No hay ventas entregadas con los filtros seleccionados." />
                </td>
              </tr>
            )}
            {rows.map(row => {
              const type = getProductTypeConfig(row.product_type);
              return (
                <tr key={row.product_id}>
                  <td>
                    <span className="profit-table__product" title={row.product_code}>{row.product_name}</span>
                  </td>
                  <td>
                    <span className="profit-pill profit-pill--brand">{row.brand_name || 'Sin marca'}</span>
                  </td>
                  <td>
                    <span className={`profit-pill profit-pill--${type.tone}`}>{type.label}</span>
                  </td>
                  <td className="is-num">{formatQuantity(row.units)}</td>
                  <td className="is-num">{formatCurrency(row.sales)}</td>
                  <td className="is-num">{formatCurrency(row.discount)}</td>
                  <td className="is-num">{formatCurrency(row.cost)}</td>
                  <td className="is-num">{formatCurrency(row.gross_profit)}</td>
                  <td className="is-num">{formatCurrency(row.bonus)}</td>
                  <td className="is-num" title={`Variables ${formatCurrency(row.variable_cost)} · Operativos ${formatCurrency(row.operating_cost)}`}>
                    {formatCurrency(row.other_costs)}
                  </td>
                  <td className={`is-num profit-real profit-real--${getAmountTone(row.profit)}`}>
                    {formatCurrency(row.profit)}
                  </td>
                  <td className={`is-num profit-margin profit-margin--${getMarginTone(row.margin)}`}>
                    {formatMargin(row.margin, '—')}
                  </td>
                </tr>
              );
            })}
          </tbody>
          {rows.length > 0 && summary && (
            <tfoot>
              {hasUnlinked && (
                <tr className="profit-table__unlinked">
                  <td colSpan={3}>
                    <span className="profit-table__name">No asociados a una venta del período</span>
                    <span className="profit-table__sub">
                      Bonos sin pedido (cumpleaños, ajustes, promociones) o de pedidos de otros períodos;
                      gastos de cajas sin pedidos entregados
                    </span>
                  </td>
                  <td className="is-num">—</td>
                  <td className="is-num">—</td>
                  <td className="is-num">—</td>
                  <td className="is-num">—</td>
                  <td className="is-num">—</td>
                  <td className="is-num">{formatCurrency(unattributedBonus)}</td>
                  <td className="is-num">{formatCurrency(unallocatedCosts)}</td>
                  <td className="is-num profit-real profit-real--negative">
                    {formatCurrency(-(unattributedBonus + unallocatedCosts))}
                  </td>
                  <td className="is-num">—</td>
                </tr>
              )}
              <tr className="profit-table__total">
                <td colSpan={3}>Total del período</td>
                <td className="is-num">{formatQuantity(summary.units)}</td>
                <td className="is-num">{formatCurrency(summary.sales)}</td>
                <td className="is-num">{formatCurrency(summary.discount)}</td>
                <td className="is-num">{formatCurrency(summary.cost)}</td>
                <td className="is-num">{formatCurrency(summary.gross_profit)}</td>
                <td className="is-num">{formatCurrency(summary.bonus)}</td>
                <td className="is-num">{formatCurrency(summary.other_costs)}</td>
                <td className={`is-num profit-real profit-real--${getAmountTone(summary.profit)}`}>
                  {formatCurrency(summary.profit)}
                </td>
                <td className={`is-num profit-margin profit-margin--${getMarginTone(summary.margin)}`}>
                  {formatMargin(summary.margin, '—')}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {rows.length > 0 && (
        <div className="profit-groups">
          <GroupTable title="Utilidad por marca" labelHeader="Marca" rows={byBrand} />
          <GroupTable title="Utilidad por tipo de producto" labelHeader="Tipo" rows={byType} />
        </div>
      )}
    </>
  );
};

export default ProfitByProductTable;
