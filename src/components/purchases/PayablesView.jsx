import { useState } from 'react';
import { UiButton, UiIcon, StatusBadge, StatCard, StatGrid } from '../ui';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getDocumentLabel, getPaymentStatusConfig, describeDue } from '../../utils/purchaseLabels';

/**
 * Cuentas por pagar: indicadores + una tarjeta por proveedor con sus compras pendientes.
 */
export const PayablesView = ({ data, loading, onPaySupplier, onPayPurchase, onView }) => {
  const [collapsed, setCollapsed] = useState({});
  const summary = data?.summary;
  const suppliers = data?.suppliers || [];

  return (
    <div className="pay-view">
      <StatGrid className="pay-stats">
        <StatCard tone="blue" icon="coins" label="Total por pagar" value={formatCurrency(summary?.total_balance)}
          caption={summary ? `${summary.pending_count} compra${summary.pending_count === 1 ? '' : 's'} con saldo` : ''} loading={loading && !summary} />
        <StatCard tone="red" icon="clock" label="Vencido" value={formatCurrency(summary?.overdue_amount)}
          caption={summary ? `${summary.overdue_count} compra${summary.overdue_count === 1 ? '' : 's'} vencida${summary.overdue_count === 1 ? '' : 's'}` : ''} loading={loading && !summary} />
        <StatCard tone="amber" icon="calendar" label="Vence en 7 días" value={formatCurrency(summary?.due_soon_amount)}
          caption="Incluye lo que vence hoy" loading={loading && !summary} />
        <StatCard tone="violet" icon="truck" label="Proveedores con deuda" value={summary?.suppliers_count ?? 0} loading={loading && !summary} />
        <StatCard tone="green" icon="checkCircle" label="Pagado este mes" value={formatCurrency(summary?.paid_this_month)}
          caption={summary ? `${summary.paid_this_month_count} pago${summary.paid_this_month_count === 1 ? '' : 's'}` : ''} loading={loading && !summary} />
      </StatGrid>

      {!loading && suppliers.length === 0 && (
        <div className="pt-empty pt-empty--ok">
          <UiIcon name="checkCircle" size={34} />
          <p>No hay deudas pendientes con proveedores.</p>
        </div>
      )}

      <div className="pay-list">
        {suppliers.map(supplier => {
          const isCollapsed = collapsed[supplier.supplier_id] ?? false;
          return (
            <article key={supplier.supplier_id} className={`pay-card ${supplier.overdue_amount > 0 ? 'pay-card--overdue' : ''}`}>
              <header className="pay-card__head">
                <button
                  type="button"
                  className="pay-card__toggle"
                  onClick={() => setCollapsed(prev => ({ ...prev, [supplier.supplier_id]: !isCollapsed }))}
                  aria-expanded={!isCollapsed}
                >
                  <UiIcon name="chevronRight" size={16} className={isCollapsed ? '' : 'is-open'} />
                </button>
                <div className="pay-card__supplier">
                  <strong>{supplier.supplier_trade_name || supplier.supplier_name}</strong>
                  <small>
                    {supplier.supplier_ruc ? `RUC ${supplier.supplier_ruc}` : supplier.supplier_name}
                    {supplier.supplier_phone && <> · <a href={`tel:${supplier.supplier_phone}`}>{supplier.supplier_phone}</a></>}
                  </small>
                </div>
                <div className="pay-card__figures">
                  <div>
                    <span>Saldo</span>
                    <strong className="is-due">{formatCurrency(supplier.balance)}</strong>
                  </div>
                  <div>
                    <span>Vencido</span>
                    <strong className={supplier.overdue_amount > 0 ? 'is-overdue' : 'is-muted'}>{formatCurrency(supplier.overdue_amount)}</strong>
                  </div>
                  <div>
                    <span>Próximo vencimiento</span>
                    <strong className="is-muted">{supplier.next_due_date ? formatDate(supplier.next_due_date) : '—'}</strong>
                  </div>
                </div>
                <UiButton size="sm" icon="coins" onClick={() => onPaySupplier(supplier)}>Registrar pago</UiButton>
              </header>

              {!isCollapsed && (
                <div className="pay-card__body">
                  <table className="pay-table">
                    <thead>
                      <tr>
                        <th>Compra</th>
                        <th>Documento</th>
                        <th>Productos</th>
                        <th>Vencimiento</th>
                        <th className="is-num">Total</th>
                        <th className="is-num">Pagado</th>
                        <th className="is-num">Saldo</th>
                        <th>Estado</th>
                        <th className="is-center">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supplier.purchases.map(purchase => {
                        const status = getPaymentStatusConfig(purchase.payment_status);
                        const products = purchase.items.map(i => `${Number(i.quantity)} ${i.product_name}`).join(', ');
                        return (
                          <tr key={purchase.id}>
                            <td>
                              <button type="button" className="pt-link" onClick={() => onView(purchase)}>{purchase.purchase_number}</button>
                              <small>{formatDate(purchase.purchase_date)}</small>
                            </td>
                            <td>{getDocumentLabel(purchase.document_type, purchase.document_number)}</td>
                            <td className="pay-table__products" title={products}>{products}</td>
                            <td>
                              {purchase.due_date ? (
                                <>
                                  <span>{formatDate(purchase.due_date)}</span>
                                  <small className={purchase.is_overdue ? 'is-overdue' : (purchase.days_to_due <= 7 ? 'is-soon' : '')}>
                                    {describeDue(purchase.days_to_due)}
                                  </small>
                                </>
                              ) : <span className="pt-muted">Contado</span>}
                            </td>
                            <td className="is-num">{formatCurrency(purchase.total)}</td>
                            <td className="is-num">{formatCurrency(purchase.amount_paid)}</td>
                            <td className="is-num"><strong className="is-due">{formatCurrency(purchase.balance)}</strong></td>
                            <td><StatusBadge tone={status.tone} size="sm">{status.label}</StatusBadge></td>
                            <td className="is-center">
                              <div className="pt-actions">
                                <button type="button" className="pt-action" onClick={() => onView(purchase)} title="Ver detalle">
                                  <UiIcon name="eye" size={17} />
                                </button>
                                <button type="button" className="pt-action pt-action--pay" onClick={() => onPayPurchase(purchase)} title="Pagar esta compra">
                                  <UiIcon name="coins" size={17} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default PayablesView;
