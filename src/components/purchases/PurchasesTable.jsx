import { Fragment } from 'react';
import { UiIcon, StatusBadge } from '../ui';
import { formatCurrency, formatDate, formatQuantity } from '../../utils/formatters';
import {
  DOCUMENT_TYPES,
  getPaymentStatusConfig,
  getPaymentMethodLabel,
  describeDue,
  isContainerProduct
} from '../../utils/purchaseLabels';

const methodLabel = (purchase) => {
  const methods = purchase.payment_methods || [];
  if (methods.length > 1) return 'Varios métodos';
  if (methods.length === 1) return getPaymentMethodLabel(methods[0]);
  return null;
};

/**
 * Historial de compras: una fila por producto; los datos de la compra (fecha, documento,
 * proveedor y pago) se agrupan con rowSpan para que se lea como el comprobante.
 */
export const PurchasesTable = ({ purchases = [], loading = false, totals = null, onView, onPay }) => {
  if (!loading && purchases.length === 0) {
    return (
      <div className="pt-empty">
        <UiIcon name="cart" size={34} />
        <p>No hay compras con los filtros seleccionados.</p>
      </div>
    );
  }

  return (
    <div className={`pt-wrap ${loading ? 'pt-wrap--loading' : ''}`}>
      <table className="pt-table pt-table--history">
        <thead>
          <tr>
            <th>Compra</th>
            <th>Proveedor</th>
            <th>Producto</th>
            <th className="is-num">Cant. llenos</th>
            <th className="is-num">Vacíos entregados</th>
            <th className="is-num">Stock ant. → nuevo</th>
            <th className="is-num">Total</th>
            <th>Condición de pago</th>
            <th className="is-num">Monto pagado</th>
            <th className="is-num">Saldo pendiente</th>
            <th>Estado</th>
            <th className="is-center pt-sticky">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {purchases.map((purchase, purchaseIndex) => {
            const items = purchase.items.length ? purchase.items : [null];
            const span = items.length;
            const status = getPaymentStatusConfig(purchase.payment_status);
            const balance = Number(purchase.balance);
            const annulled = purchase.status === 'ANULADA';
            const method = methodLabel(purchase);
            const rowClass = `${purchaseIndex % 2 ? 'is-alt' : ''} ${annulled ? 'is-annulled' : ''}`;

            return (
              <Fragment key={purchase.id}>
                {items.map((item, index) => {
                  const envase = item && isContainerProduct(item);
                  const first = index === 0;
                  const short = envase && Number(item.empties_given) < Number(item.quantity);
                  return (
                    <tr key={item ? item.id : `empty-${purchase.id}`} className={`${rowClass} ${first ? 'is-first' : 'is-sub'}`}>
                      {first && (
                        <>
                          <td rowSpan={span} className="pt-cell-purchase">
                            <strong className="pt-nowrap">{formatDate(purchase.purchase_date)}</strong>
                            <button type="button" className="pt-link" onClick={() => onView(purchase)}>{purchase.purchase_number}</button>
                            {purchase.document_type === 'SIN_DOCUMENTO'
                              ? <small>Sin documento</small>
                              : <small>{DOCUMENT_TYPES[purchase.document_type]} <span className="pt-nowrap">{purchase.document_number}</span></small>}
                          </td>
                          <td rowSpan={span} className="pt-cell-supplier">
                            <strong>{purchase.supplier_trade_name || purchase.supplier_name}</strong>
                            {purchase.supplier_ruc && <small>RUC {purchase.supplier_ruc}</small>}
                          </td>
                        </>
                      )}
                      <td className="pt-cell-product">
                        {item ? (
                          <>
                            <strong>{item.product_name}</strong>
                            <small>{formatCurrency(item.unit_cost)} c/u</small>
                          </>
                        ) : '—'}
                      </td>
                      <td className="is-num">
                        {item ? (
                          <strong>
                            {formatQuantity(item.quantity)}
                            {!envase && item.unit_abbreviation ? <small className="pt-inline">{item.unit_abbreviation}</small> : null}
                          </strong>
                        ) : '—'}
                      </td>
                      <td className="is-num">
                        {envase ? (
                          <span className={`pt-empties ${short ? 'pt-empties--short' : ''}`} title={short ? `Faltaron ${Number(item.quantity) - Number(item.empties_given)} vacíos: quedan como deuda de envases con el proveedor` : 'Intercambio completo'}>
                            {item.empties_given}
                          </span>
                        ) : <span className="pt-muted">—</span>}
                      </td>
                      <td className="is-num pt-cell-stock">
                        {item?.previous_stock != null ? (
                          <>
                            <span className="pt-muted">{formatQuantity(item.previous_stock)}</span>
                            <span className="pt-arrow">→</span>
                            <strong className="pt-inline-strong">{formatQuantity(item.new_stock)}</strong>
                          </>
                        ) : '—'}
                      </td>
                      {first && (
                        <>
                          <td rowSpan={span} className="is-num pt-cell-total">{formatCurrency(purchase.total)}</td>
                          <td rowSpan={span} className="pt-cell-condition">
                            {purchase.payment_condition === 'CREDITO' ? (
                              <>
                                <span className="pt-credit">Crédito · {purchase.credit_days} días</span>
                                {!annulled && balance > 0 && purchase.due_date && (
                                  <small className={purchase.is_overdue ? 'is-overdue' : (purchase.days_to_due <= 7 ? 'is-soon' : '')}>
                                    {describeDue(purchase.days_to_due)}
                                  </small>
                                )}
                                {(annulled || balance <= 0) && purchase.due_date && <small>Vencía {formatDate(purchase.due_date)}</small>}
                              </>
                            ) : <span className="pt-cash">Contado</span>}
                          </td>
                          <td rowSpan={span} className="is-num">
                            {formatCurrency(purchase.amount_paid)}
                            {method && <small>{method}</small>}
                          </td>
                          <td rowSpan={span} className="is-num">
                            {annulled ? <span className="pt-muted">—</span> : (
                              <span className={`pt-balance ${balance > 0 ? 'pt-balance--due' : 'pt-balance--ok'}`}>
                                {formatCurrency(balance)}
                              </span>
                            )}
                          </td>
                          <td rowSpan={span}>
                            <StatusBadge tone={status.tone} size="sm">{status.label}</StatusBadge>
                          </td>
                          <td rowSpan={span} className="is-center pt-sticky">
                            <div className="pt-actions">
                              <button type="button" className="pt-action" onClick={() => onView(purchase)} title="Ver detalle">
                                <UiIcon name="eye" size={16} />
                              </button>
                              {!annulled && balance > 0 && (
                                <button type="button" className="pt-action pt-action--pay" onClick={() => onPay(purchase)} title="Registrar pago">
                                  <UiIcon name="coins" size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
        {totals && (
          <tfoot>
            <tr>
              <td colSpan={3}>Totales · {totals.purchases_count} compra{totals.purchases_count === 1 ? '' : 's'} activa{totals.purchases_count === 1 ? '' : 's'}</td>
              <td className="is-num">{formatQuantity(totals.full_units)}</td>
              <td className="is-num">{formatQuantity(totals.empties_given)}</td>
              <td />
              <td className="is-num">{formatCurrency(totals.total_amount)}</td>
              <td />
              <td className="is-num">{formatCurrency(totals.paid_amount)}</td>
              <td className="is-num">{formatCurrency(totals.balance_amount)}</td>
              <td />
              <td className="pt-sticky" />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default PurchasesTable;
