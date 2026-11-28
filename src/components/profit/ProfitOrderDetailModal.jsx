import { useEffect, useState } from 'react';
import { CustomerIdentity } from '../common/CustomerIdentity';
import { StatusBadge, UiButton, UiIcon, UiModal } from '../ui';
import { formatCurrency, formatDate, formatQuantity, formatTime12 } from '../../utils/formatters';
import { PAYMENT_METHOD_LABELS, getOrderStatusConfig } from '../../utils/orderLabels';
import {
  WALLET_KIND_CONFIG,
  formatMargin,
  getAmountTone,
  getCostTypeConfig,
  getMarginTone,
  getRewardOriginConfig
} from '../../utils/profitLabels';
import { ProfitError } from './ProfitStates';

const CascadeRow = ({ sign, label, value, detail, tone = 'default', strong = false }) => (
  <div className={`profit-cascade__row profit-cascade__row--${tone} ${strong ? 'is-strong' : ''}`}>
    <span className="profit-cascade__sign">{sign}</span>
    <span className="profit-cascade__label">
      {label}
      {detail && <span className="profit-cascade__detail">{detail}</span>}
    </span>
    <span className="profit-cascade__value">{formatCurrency(value)}</span>
  </div>
);

/**
 * Desglose de la utilidad de un pedido: precio de venta, costo, utilidad bruta,
 * bonos generados por la operación, descuentos, otros costos, utilidad y margen.
 */
export const ProfitOrderDetailModal = ({ order, onClose, loadDetail }) => {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const orderId = order?.order_id;

  useEffect(() => {
    if (!orderId) return undefined;
    let cancelled = false;
    setDetail(null);
    setError(null);
    setLoading(true);
    loadDetail(orderId)
      .then(data => { if (!cancelled) setDetail(data); })
      .catch(err => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [orderId, loadDetail]);

  const o = detail?.order;
  const register = detail?.cash_register;
  const bonuses = detail?.bonuses || [];
  const status = o ? getOrderStatusConfig(o.order_status === 'DELETED' ? 'CANCELADO' : o.order_status) : null;

  return (
    <UiModal
      open={Boolean(order)}
      onClose={onClose}
      size="xl"
      icon="chartColumns"
      title={`Utilidad del pedido #${order?.order_number || ''}`}
      subtitle="Precio de venta, costo, bonos generados, descuentos y otros costos de la operación"
      footer={<UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>}
    >
      {loading && <div className="profit-detail__loading"><span className="ui-btn__spinner" /> Cargando desglose…</div>}
      {error && <ProfitError message={error} />}

      {o && (
        <div className="profit-detail">
          <div className="profit-detail__top">
            <div className="profit-detail__customer">
              <CustomerIdentity
                address={o.customer_address}
                district={o.customer_district}
                name={o.customer_name}
                details={[
                  o.deliverer_name ? `Repartidor: ${o.deliverer_name}` : null,
                  `Entregado: ${formatDate(o.sold_at)} ${formatTime12(o.sold_at)}`
                ]}
              />
            </div>
            <div className="profit-detail__meta">
              <StatusBadge tone={status.tone}>{o.order_status === 'DELETED' ? 'Eliminado' : status.label}</StatusBadge>
              <span>Pago: <strong>{o.is_credit ? 'Crédito' : (PAYMENT_METHOD_LABELS[o.payment_method] || o.payment_method || '-')}</strong></span>
              <span>Total cobrado: <strong>{formatCurrency(o.order_total)}</strong></span>
              {!o.recognized && (
                <span className="profit-detail__warn">
                  <UiIcon name="alert" size={14} /> El pedido no está entregado: no se reconoce como venta.
                </span>
              )}
            </div>
          </div>

          <div className="profit-detail__grid">
            <section className="profit-cascade" aria-label="Cálculo de la utilidad">
              <h4 className="profit-detail__title">Cálculo de la utilidad</h4>
              <CascadeRow sign="" label="Precio de venta" value={o.sales} />
              <CascadeRow sign="−" label="Descuentos aplicados" value={o.discount} tone="minus" />
              <CascadeRow sign="=" label="Ventas netas" value={o.net_sales} strong />
              <CascadeRow sign="−" label="Costo del producto" value={o.cost} tone="minus" />
              <CascadeRow
                sign="="
                label="Utilidad bruta"
                value={o.gross_profit}
                detail={o.gross_margin !== null ? `Margen bruto ${formatMargin(o.gross_margin)}` : null}
                tone={o.gross_profit < 0 ? 'minus' : 'green'}
                strong
              />
              <CascadeRow
                sign="−"
                label="Bonos generados por esta operación"
                value={o.bonus}
                detail={bonuses.filter(b => b.kind === 'BONO').length > 0 ? `${bonuses.filter(b => b.kind === 'BONO').length} en la billetera` : 'Sin bonos'}
                tone="purple"
              />
              <CascadeRow
                sign="−"
                label="Costos variables"
                value={o.variable_cost}
                detail={register ? `Caja ${register.register_number}: ${formatCurrency(register.variable_amount)} ÷ ${register.delivered_orders} pedidos` : 'Sin caja asociada'}
                tone="minus"
              />
              <CascadeRow
                sign="−"
                label="Gastos operativos"
                value={o.operating_cost}
                detail={register ? `${formatCurrency(register.operating_amount)} ÷ ${register.delivered_orders} pedidos` : null}
                tone="minus"
              />
              <div className={`profit-cascade__result profit-cascade__result--${getAmountTone(o.profit)}`}>
                <span>Utilidad después de bonos</span>
                <strong>{formatCurrency(o.profit)}</strong>
              </div>
              <div className={`profit-cascade__margin profit-margin--${getMarginTone(o.margin)}`}>
                <span>Margen de utilidad real</span>
                <strong>{formatMargin(o.margin)}</strong>
              </div>

              {(o.ganagas_used > 0 || o.container_sales > 0) && (
                <ul className="profit-detail__notes">
                  {o.ganagas_used > 0 && (
                    <li>
                      <UiIcon name="wallet" size={14} />
                      El cliente canjeó <strong>{formatCurrency(o.ganagas_used)}</strong> de saldo Ganagas. No se
                      descuenta de la utilidad: ese bono ya se costeó cuando se otorgó.
                    </li>
                  )}
                  {o.container_sales > 0 && (
                    <li>
                      <UiIcon name="cylinder" size={14} />
                      Venta de envase por <strong>{formatCurrency(o.container_sales)}</strong> no incluida (sin costo registrado).
                    </li>
                  )}
                </ul>
              )}
            </section>

            <div className="profit-detail__side">
              <section>
                <h4 className="profit-detail__title">Productos</h4>
                <div className="profit-table-wrap">
                  <table className="profit-table profit-table--compact">
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th className="is-num">Cant.</th>
                        <th className="is-num">P. venta</th>
                        <th className="is-num">Costo</th>
                        <th className="is-num">Bonos</th>
                        <th className="is-num">Otros</th>
                        <th className="is-num">Utilidad</th>
                        <th className="is-num">Margen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.lines.map(line => (
                        <tr key={line.line_id}>
                          <td>
                            <span className="profit-table__name">{line.product_name}</span>
                            <span className="profit-table__sub">
                              {formatCurrency(line.unit_price)} c/u · costo {formatCurrency(line.unit_cost)}
                            </span>
                          </td>
                          <td className="is-num">{formatQuantity(line.quantity)}</td>
                          <td className="is-num">{formatCurrency(line.sales)}</td>
                          <td className="is-num">{formatCurrency(line.cost)}</td>
                          <td className="is-num">{formatCurrency(line.bonus)}</td>
                          <td className="is-num">{formatCurrency(line.other_costs)}</td>
                          <td className={`is-num profit-amount profit-amount--${getAmountTone(line.profit)}`}>{formatCurrency(line.profit)}</td>
                          <td className={`is-num profit-margin profit-margin--${getMarginTone(line.margin)}`}>{formatMargin(line.margin, '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section>
                <h4 className="profit-detail__title">Movimientos de la billetera Ganagas</h4>
                {bonuses.length === 0 ? (
                  <p className="profit-detail__empty">Este pedido no generó bonos ni usó saldo Ganagas.</p>
                ) : (
                  <ul className="profit-detail__bonuses">
                    {bonuses.map(bonus => {
                      const kind = WALLET_KIND_CONFIG[bonus.kind] || WALLET_KIND_CONFIG.BONO;
                      const origin = bonus.origin ? getRewardOriginConfig(bonus.origin) : null;
                      const isCustomer = bonus.beneficiary_id === o.customer_id;
                      return (
                        <li key={bonus.id} className={!bonus.active ? 'is-muted' : ''}>
                          <div>
                            <span className="profit-table__name">{bonus.concept_label}</span>
                            <span className="profit-table__sub">
                              {isCustomer ? 'Para el cliente' : `Para ${bonus.beneficiary_name || 'otro cliente'} (patrocinador)`}
                              {' · '}{formatDate(bonus.registered_at)}
                              {!bonus.active && ' · Anulado'}
                            </span>
                          </div>
                          <div className="profit-detail__bonus-tags">
                            {origin && <StatusBadge tone={origin.tone} size="sm">{origin.label}</StatusBadge>}
                            <StatusBadge tone={kind.tone} size="sm" variant="outline">{kind.label}</StatusBadge>
                          </div>
                          <strong className={`profit-amount profit-amount--${bonus.amount < 0 ? 'negative' : 'purple'}`}>
                            {bonus.amount > 0 ? '+' : ''}{formatCurrency(bonus.amount)}
                          </strong>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {register && register.expenses.length > 0 && (
                <section>
                  <h4 className="profit-detail__title">
                    Gastos de la caja {register.register_number} ({register.delivered_orders} pedidos entregados)
                  </h4>
                  <ul className="profit-detail__expenses">
                    {register.expenses.map(expense => {
                      const type = getCostTypeConfig(expense.cost_type);
                      return (
                        <li key={expense.id}>
                          <span>
                            <span className="profit-table__name">{expense.category_name}</span>
                            <span className="profit-table__sub">{expense.description || formatDate(expense.expense_date)}</span>
                          </span>
                          <StatusBadge tone={type.tone} size="sm">{type.short}</StatusBadge>
                          <span className="is-num">{formatCurrency(expense.amount)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </UiModal>
  );
};

export default ProfitOrderDetailModal;
