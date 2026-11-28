import { CustomerIdentity } from '../common/CustomerIdentity';
import { SelectField, StatusBadge, TablePagination, UiIcon } from '../ui';
import { formatCurrency, formatDate, formatTime12 } from '../../utils/formatters';
import { getOrderStatusConfig } from '../../utils/orderLabels';
import {
  PROFIT_ORDER_SORT_OPTIONS,
  formatMargin,
  getAmountTone,
  getMarginTone
} from '../../utils/profitLabels';
import { ProfitEmpty, SkeletonRows } from './ProfitStates';

const COLUMN_COUNT = 12;

/**
 * Detalle de ventas: utilidad de cada pedido. Permite ordenar para encontrar las
 * operaciones con mayor utilidad y las de margen reducido; clic = desglose del pedido.
 */
export const ProfitOrdersTable = ({
  rows = [],
  pagination,
  loading = false,
  sort,
  onSortChange,
  onPageChange,
  onOpenOrder
}) => {
  const showSkeleton = loading && rows.length === 0;

  return (
    <>
      <div className="profit-toolbar">
        <div className="profit-toolbar__sort">
          <UiIcon name="arrowUpDown" size={14} />
          <label htmlFor="profit-orders-sort">Ordenar por</label>
          <SelectField
            id="profit-orders-sort"
            value={sort}
            onChange={onSortChange}
            options={PROFIT_ORDER_SORT_OPTIONS}
          />
        </div>
        <div className="profit-legend" aria-label="Leyenda del margen">
          <span className="profit-legend__item profit-legend__item--positive">Margen sano</span>
          <span className="profit-legend__item profit-legend__item--low">Margen reducido (&lt; 10%)</span>
          <span className="profit-legend__item profit-legend__item--negative">Pérdida</span>
        </div>
      </div>

      <div className={`profit-table-wrap ${loading && rows.length > 0 ? 'is-refreshing' : ''}`}>
        <table className="profit-table profit-table--orders">
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th>Productos</th>
              <th className="is-num">Ventas</th>
              <th className="is-num">Descuentos</th>
              <th className="is-num">Costo</th>
              <th className="is-num">Utilidad<br />bruta</th>
              <th className="is-num">Bonos<br />Ganagas</th>
              <th className="is-num">Otros<br />costos</th>
              <th className="is-num">Utilidad real</th>
              <th className="is-num">Margen</th>
              <th className="is-center">Ver</th>
            </tr>
          </thead>
          <tbody>
            {showSkeleton && <SkeletonRows columns={COLUMN_COUNT} />}
            {!showSkeleton && rows.length === 0 && (
              <tr>
                <td colSpan={COLUMN_COUNT}>
                  <ProfitEmpty text="No hay pedidos con los filtros seleccionados." icon="receipt" />
                </td>
              </tr>
            )}
            {rows.map(row => {
              const marginTone = getMarginTone(row.margin);
              const status = getOrderStatusConfig(row.order_status === 'DELETED' ? 'CANCELADO' : row.order_status);
              return (
                <tr
                  key={row.order_id}
                  className={`profit-table__row--clickable profit-table__row--${row.recognized ? marginTone : 'muted'}`}
                  onClick={() => onOpenOrder(row)}
                >
                  <td>
                    <span className="profit-table__order">#{row.order_number}</span>
                    <span className="profit-table__sub">
                      {formatDate(row.sold_at)} · {formatTime12(row.sold_at)}
                    </span>
                    {!row.recognized && (
                      <StatusBadge tone={status.tone} size="sm" className="profit-table__status">
                        {row.order_status === 'DELETED' ? 'Eliminado' : status.label} · no es venta
                      </StatusBadge>
                    )}
                  </td>
                  <td className="profit-table__customer">
                    <CustomerIdentity
                      address={row.customer_address}
                      district={row.customer_district}
                      name={row.customer_name}
                      details={[row.deliverer_name ? `Repartidor: ${row.deliverer_name}` : null]}
                      size="sm"
                    />
                  </td>
                  <td className="profit-table__products" title={row.products_summary}>
                    <span className="profit-clamp">{row.products_summary || '-'}</span>
                  </td>
                  <td className="is-num">{formatCurrency(row.sales)}</td>
                  <td className="is-num">{formatCurrency(row.discount)}</td>
                  <td className="is-num">{formatCurrency(row.cost)}</td>
                  <td className="is-num">{formatCurrency(row.gross_profit)}</td>
                  <td className="is-num">{formatCurrency(row.bonus)}</td>
                  <td className="is-num">{formatCurrency(row.other_costs)}</td>
                  <td className={`is-num profit-real profit-real--${getAmountTone(row.profit)}`}>
                    {formatCurrency(row.profit)}
                  </td>
                  <td className={`is-num profit-margin profit-margin--${marginTone}`}>
                    {formatMargin(row.margin, '—')}
                  </td>
                  <td className="is-center">
                    <button
                      type="button"
                      className="profit-icon-btn"
                      onClick={(event) => { event.stopPropagation(); onOpenOrder(row); }}
                      aria-label={`Ver la utilidad del pedido ${row.order_number}`}
                      title="Ver desglose"
                    >
                      <UiIcon name="eye" size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TablePagination
        pagination={pagination}
        onPageChange={onPageChange}
        itemLabel="pedidos"
        disabled={loading}
      />
    </>
  );
};

export default ProfitOrdersTable;
