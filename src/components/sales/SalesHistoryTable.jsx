import { SmartTooltip, StatusBadge, UiIcon } from '../ui';
import { formatCurrency, formatDate, formatQuantity, formatTime } from '../../utils/formatters';
import {
  PAYMENT_METHOD_LABELS,
  getEffectivePaymentMethod,
  getMixedPaymentDetail,
  getOrderStatusConfig,
  getSaleTypeConfig
} from '../../utils/orderLabels';
import { CustomerIdentity } from '../common/CustomerIdentity';
import '../../styles/components/salesHistory.css';

const COLUMN_COUNT = 15;

const sum = (items, key) => items.reduce((total, item) => total + (Number(item[key]) || 0), 0);
const unique = (values) => [...new Set(values.filter(Boolean))];

/**
 * Resume las líneas a mostrar de un pedido. Con filtro de producto / tipo de venta
 * solo se consideran las líneas que lo cumplen; la nube siempre lista todo el pedido.
 */
const summarizeItems = (sale) => {
  const allItems = Array.isArray(sale.items) ? sale.items : [];
  const matched = allItems.filter(item => item.matched);
  const items = matched.length > 0 ? matched : allItems;
  const brands = unique(items.map(item => item.brand_name));
  const types = unique(items.map(item => item.sale_type));
  const prices = unique(items.map(item => Number(item.unit_price).toFixed(2)));

  return {
    allItems,
    items,
    first: items[0] || null,
    brands,
    types,
    quantity: sum(items, 'quantity'),
    total: sum(items, 'total'),
    unitPrice: prices.length === 1 ? Number(prices[0]) : null
  };
};

/** Nube con el detalle de todos los productos del pedido */
const ProductsTooltipContent = ({ sale, allItems, hasLineFilter }) => (
  <div className="sales-products-tip">
    <div className="sales-products-tip__head">
      <span>Pedido <strong>#{sale.order_number || sale.id}</strong></span>
      <span>{allItems.length} productos</span>
    </div>
    <table className="sales-products-tip__table ui-no-row-hover">
      <thead>
        <tr>
          <th>Producto</th>
          <th>Marca</th>
          <th>Tipo</th>
          <th className="is-num">Cant.</th>
          <th className="is-num">P. Unit.</th>
          <th className="is-num">Total</th>
        </tr>
      </thead>
      <tbody>
        {allItems.map(item => {
          const type = getSaleTypeConfig(item.sale_type);
          return (
            <tr key={item.id} className={hasLineFilter && item.matched ? 'is-match' : ''}>
              <td className="sales-products-tip__name">{item.product_name}</td>
              <td>{item.brand_name || '-'}</td>
              <td><StatusBadge tone={type.tone} size="sm">{type.label}</StatusBadge></td>
              <td className="is-num">{formatQuantity(item.quantity)}</td>
              <td className="is-num">{formatCurrency(item.unit_price)}</td>
              <td className="is-num"><strong>{formatCurrency(item.total)}</strong></td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3}>Total productos</td>
          <td className="is-num">{formatQuantity(sum(allItems, 'quantity'))}</td>
          <td />
          <td className="is-num">{formatCurrency(sum(allItems, 'total'))}</td>
        </tr>
      </tfoot>
    </table>
    {hasLineFilter && (
      <p className="sales-products-tip__note">Resaltados: productos que cumplen el filtro.</p>
    )}
  </div>
);

const PaymentCell = ({ sale }) => {
  const method = getEffectivePaymentMethod(sale);
  const isPendingDelivery = sale.order_status !== 'ENTREGADO';
  const label = method === 'PENDIENTE' && !isPendingDelivery ? '-' : (PAYMENT_METHOD_LABELS[method] || method || '-');
  const mixedDetail = method === 'MIXTO' ? getMixedPaymentDetail(sale) : null;

  let creditBadge = null;
  if (sale.credit_status) {
    creditBadge = sale.credit_status === 'PAGADO'
      ? <StatusBadge tone="green" size="sm">Pagado</StatusBadge>
      : <StatusBadge tone={sale.credit_status === 'PARCIAL' ? 'amber' : 'red'} size="sm">Debe {formatCurrency(sale.credit_pending)}</StatusBadge>;
  }

  return (
    <div className="sales-payment">
      <span>{label}</span>
      {mixedDetail && <small className="sales-payment__detail" title={mixedDetail}>{mixedDetail}</small>}
      {creditBadge}
    </div>
  );
};

/**
 * Tabla del historial: un registro por pedido con producto, marca, tipo de venta,
 * cantidad, precio unitario y total por producto; total del pedido, estado,
 * forma de pago, repartidor y acceso al detalle.
 */
export const SalesHistoryTable = ({
  sales = [],
  loading = false,
  onView,
  hasLineFilter = false,
  totals = null,
  totalsScope = 'DELIVERED',
  rowOffset = 0
}) => {
  if (loading && sales.length === 0) {
    return (
      <div className="sales-table-state">
        <span className="sales-table-state__spinner" />
        <span>Cargando historial de pedidos...</span>
      </div>
    );
  }

  if (!loading && sales.length === 0) {
    return (
      <div className="sales-table-state">
        <span className="sales-table-state__icon"><UiIcon name="table" size={34} strokeWidth={1.6} /></span>
        <strong>No se encontraron pedidos</strong>
        <span>Ajusta los filtros de búsqueda o prueba con otro rango de fechas.</span>
      </div>
    );
  }

  return (
    <div className={`sales-table-wrapper ${loading ? 'sales-table-wrapper--refreshing' : ''}`}>
      <table className="sales-table">
        <thead>
          <tr>
            <th className="is-center">#</th>
            <th>Orden</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Producto</th>
            <th>Marca</th>
            <th className="is-center">Tipo</th>
            <th className="is-center" title="Cantidad">Cant.</th>
            <th className="is-num" title="Precio unitario">P. Unit.</th>
            <th className="is-num" title="Total por producto">Total Prod.</th>
            <th className="is-num">Total</th>
            <th className="is-center">Estado</th>
            <th>Forma de Pago</th>
            <th>Repartidor</th>
            <th className="is-center sales-table__sticky">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale, index) => {
            const summary = summarizeItems(sale);
            const status = getOrderStatusConfig(sale.order_status);
            const type = summary.types.length === 1 ? getSaleTypeConfig(summary.types[0]) : null;
            const hasMany = summary.allItems.length > 1;

            return (
              <tr key={sale.id}>
                <td className="is-center sales-table__index">{rowOffset + index + 1}</td>
                <td>
                  <span className="sales-table__order">#{sale.order_number || sale.id}</span>
                </td>
                <td>
                  <div className="sales-table__date">
                    <span>{formatDate(sale.order_datetime)}</span>
                    <small>{formatTime(sale.order_datetime)}</small>
                  </div>
                </td>
                <td>
                  <CustomerIdentity
                    className="sales-table__customer"
                    size="sm"
                    address={sale.delivery_address}
                    name={<span className="sales-table__customer-name" title={sale.customer_name}>{sale.customer_name || '-'}</span>}
                  />
                </td>
                <td>
                  <div className="sales-table__product">
                    <span className="sales-table__product-name" title={summary.first?.product_name}>
                      {summary.first?.product_name || '-'}
                    </span>
                    {hasMany && (
                      <SmartTooltip
                        className="sales-table__product-count"
                        ariaLabel={`Ver los ${summary.allItems.length} productos del pedido`}
                        maxWidth={520}
                        content={(
                          <ProductsTooltipContent
                            sale={sale}
                            allItems={summary.allItems}
                            hasLineFilter={hasLineFilter}
                          />
                        )}
                      >
                        {summary.allItems.length}
                      </SmartTooltip>
                    )}
                  </div>
                </td>
                <td>
                  {summary.brands.length <= 1
                    ? <span className="sales-table__brand" title={summary.brands[0] || ''}>{summary.brands[0] || '-'}</span>
                    : <span className="sales-table__muted" title={summary.brands.join(', ')}>Varias ({summary.brands.length})</span>}
                </td>
                <td className="is-center">
                  {type ? (
                    <StatusBadge tone={type.tone} size="sm" title={type.description}>{type.label}</StatusBadge>
                  ) : summary.types.length > 1 ? (
                    <StatusBadge
                      tone="gray"
                      size="sm"
                      title={summary.types.map(t => getSaleTypeConfig(t).label).join(' + ')}
                    >
                      Mixto
                    </StatusBadge>
                  ) : '-'}
                </td>
                <td className="is-center sales-table__strong">{formatQuantity(summary.quantity)}</td>
                <td className="is-num">
                  {summary.unitPrice !== null
                    ? formatCurrency(summary.unitPrice)
                    : <span className="sales-table__muted" title="Productos con distintos precios">Varios</span>}
                </td>
                <td className="is-num">{formatCurrency(summary.total)}</td>
                <td className="is-num sales-table__total">{formatCurrency(sale.total)}</td>
                <td className="is-center">
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </td>
                <td><PaymentCell sale={sale} /></td>
                <td>
                  <span className="sales-table__deliverer" title={sale.deliverer_name || ''}>
                    {sale.deliverer_name || <span className="sales-table__muted">Sin asignar</span>}
                  </span>
                </td>
                <td className="is-center sales-table__sticky">
                  {onView && (
                    <button
                      type="button"
                      className="sales-table__view"
                      onClick={() => onView(sale)}
                      title="Ver detalle del pedido"
                      aria-label={`Ver detalle del pedido ${sale.order_number || sale.id}`}
                    >
                      <UiIcon name="eye" size={17} />
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        {totals && (
          <tfoot>
            <tr>
              <td colSpan={7}>
                Totales (del filtrado)
                {totalsScope === 'DELIVERED' && (
                  <span className="sales-table__foot-note">solo pedidos entregados</span>
                )}
              </td>
              <td className="is-center">{formatQuantity(totals.units)}</td>
              <td />
              <td className="is-num">{formatCurrency(totals.amount)}</td>
              <td className="is-num">{formatCurrency(totals.orders_amount)}</td>
              <td colSpan={COLUMN_COUNT - 12} />
              <td className="sales-table__sticky" />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default SalesHistoryTable;
