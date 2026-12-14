import { useCallback, useEffect, useState } from 'react';
import { UiModal, UiButton, UiIcon, StatusBadge, SelectField } from '../ui';
import { PaymentModal } from './PaymentModal';
import { ReasonModal } from './ReasonModal';
import { PaymentVoucherCell, usePaymentVoucherActions } from './PaymentVoucher';
import { purchaseService } from '../../services/purchaseService';
import { formatCurrency, formatDate, formatQuantity, formatTime } from '../../utils/formatters';
import {
  DOCUMENT_TYPE_OPTIONS,
  MAX_CREDIT_DAYS,
  PAYMENT_CONDITIONS,
  getPaymentStatusConfig,
  getPaymentMethodLabel,
  describePaymentBatch,
  getDocumentLabel,
  describeDue,
  isContainerProduct,
  summarizeContainerTotals,
  supplierDisplayName
} from '../../utils/purchaseLabels';
import '../../styles/components/purchases.css';

const InfoItem = ({ icon, label, children }) => (
  <div className="pd-info__item">
    <span className="pd-info__label">{icon && <UiIcon name={icon} size={13} />} {label}</span>
    <span className="pd-info__value">{children}</span>
  </div>
);

/**
 * Detalle de una compra: datos, productos con su movimiento de inventario, pagos y acciones
 * (registrar pago, editar documento, anular pago, anular compra).
 */
export const PurchaseDetailModal = ({ open, purchaseId, onClose, onChanged }) => {
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [annulOpen, setAnnulOpen] = useState(false);
  const [paymentToAnnul, setPaymentToAnnul] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ document_type: '', document_number: '', credit_days: '', notes: '' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const load = useCallback(async () => {
    if (!purchaseId) return;
    setLoading(true);
    setError('');
    try {
      const response = await purchaseService.getById(purchaseId);
      setPurchase(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo cargar la compra');
    } finally {
      setLoading(false);
    }
  }, [purchaseId]);

  useEffect(() => {
    if (open && purchaseId) {
      setPurchase(null);
      setEditing(false);
      load();
    }
  }, [open, purchaseId, load]);

  const applyChange = (updated) => {
    if (updated) setPurchase(updated);
    onChanged?.(updated);
  };

  const { viewVoucher, attachVoucher, voucherModals } = usePaymentVoucherActions((response) => applyChange(response.data));

  const startEdit = () => {
    setEditForm({
      document_type: purchase.document_type,
      document_number: purchase.document_number || '',
      credit_days: String(purchase.credit_days || ''),
      notes: purchase.notes || ''
    });
    setEditError('');
    setEditing(true);
  };

  const saveEdit = async () => {
    setSavingEdit(true);
    setEditError('');
    try {
      const payload = {
        document_type: editForm.document_type,
        document_number: editForm.document_type === 'SIN_DOCUMENTO' ? null : editForm.document_number,
        notes: editForm.notes
      };
      if (purchase.payment_condition === 'CREDITO') payload.credit_days = Number(editForm.credit_days);
      const response = await purchaseService.update(purchase.id, payload);
      applyChange(response.data);
      setEditing(false);
    } catch (err) {
      setEditError(err.message || 'No se pudo guardar');
    } finally {
      setSavingEdit(false);
    }
  };

  const statusConfig = purchase ? getPaymentStatusConfig(purchase.payment_status) : null;
  const isActive = purchase?.status === 'ACTIVA';
  const balance = Number(purchase?.balance || 0);
  const activePayments = (purchase?.payments || []).filter(p => p.status === 'active');
  const paidTotal = activePayments.reduce((sum, p) => sum + Number(p.amount), 0);
  // Fila "Total" de productos: llenos y vacíos entregados (solo envases, igual que al registrar)
  const containerTotals = summarizeContainerTotals(purchase?.items || []);

  return (
    <>
      <UiModal
        open={open}
        onClose={onClose}
        size="xl"
        icon="fileText"
        title={purchase ? `Compra ${purchase.purchase_number}` : 'Detalle de la compra'}
        subtitle={purchase ? `${supplierDisplayName(purchase)} · ${formatDate(purchase.purchase_date)}` : ''}
        footer={purchase && (
          <>
            {isActive && (
              <UiButton variant="ghost" icon="ban" className="pd-annul-btn" onClick={() => setAnnulOpen(true)}>
                Anular compra
              </UiButton>
            )}
            <span className="pd-foot-spacer" />
            {isActive && !editing && (
              <UiButton variant="outline" icon="edit" onClick={startEdit}>Editar datos</UiButton>
            )}
            {isActive && balance > 0 && (
              <UiButton icon="coins" onClick={() => setPayOpen(true)}>Registrar pago</UiButton>
            )}
            <UiButton variant="outline" onClick={onClose}>Cerrar</UiButton>
          </>
        )}
      >
        {loading && !purchase && <div className="pd-loading"><span className="ui-btn__spinner" /> Cargando compra...</div>}
        {error && <p className="pm-error">{error}</p>}

        {purchase && (
          <div className="pd">
            {!isActive && (
              <div className="pd-alert pd-alert--annulled">
                <UiIcon name="ban" size={18} />
                <div>
                  <strong>Compra anulada</strong> el {formatDate(purchase.cancelled_at)} {purchase.cancelled_by_name ? `por ${purchase.cancelled_by_name}` : ''}.
                  <span> Motivo: {purchase.cancel_reason}</span>
                  <small>El stock, los vacíos y el saldo de envases con el proveedor se revirtieron con movimientos de anulación.</small>
                </div>
              </div>
            )}

            {/* Resumen de pago */}
            <div className="pd-summary">
              <div className="pd-summary__card">
                <span>Total de la compra</span>
                <strong>{formatCurrency(purchase.total)}</strong>
              </div>
              <div className="pd-summary__card pd-summary__card--paid">
                <span>Pagado</span>
                <strong>{formatCurrency(purchase.amount_paid)}</strong>
              </div>
              <div className={`pd-summary__card ${balance > 0 ? 'pd-summary__card--pending' : 'pd-summary__card--ok'}`}>
                <span>Saldo pendiente</span>
                <strong>{formatCurrency(balance)}</strong>
              </div>
              <div className="pd-summary__card pd-summary__card--status">
                <span>Estado</span>
                <StatusBadge tone={statusConfig.tone} icon={statusConfig.icon}>{statusConfig.label}</StatusBadge>
                {isActive && balance > 0 && purchase.due_date && (
                  <small className={purchase.is_overdue ? 'is-overdue' : ''}>{describeDue(purchase.days_to_due)}</small>
                )}
              </div>
            </div>

            {/* Datos */}
            {!editing ? (
              <div className="pd-info">
                <InfoItem icon="truck" label="Proveedor">
                  {purchase.supplier_name}
                  {purchase.supplier_ruc && <small>RUC {purchase.supplier_ruc}</small>}
                </InfoItem>
                <InfoItem icon="fileText" label="Documento">{getDocumentLabel(purchase.document_type, purchase.document_number)}</InfoItem>
                <InfoItem icon="creditCard" label="Condición de pago">
                  {PAYMENT_CONDITIONS[purchase.payment_condition]?.label}
                  {purchase.payment_condition === 'CREDITO' && (
                    <small>{purchase.credit_days} días · vence {formatDate(purchase.due_date)}</small>
                  )}
                </InfoItem>
                <InfoItem icon="warehouse" label="Almacén">{purchase.warehouse_name}</InfoItem>
                <InfoItem icon="user" label="Registrado por">
                  {purchase.registered_by_name || '-'}
                  <small>{formatDate(purchase.date_time_registration)} {formatTime(purchase.date_time_registration)}</small>
                </InfoItem>
                {purchase.notes && <InfoItem icon="list" label="Observaciones">{purchase.notes}</InfoItem>}
              </div>
            ) : (
              <div className="pd-edit">
                <label className="pf-field">
                  <span className="pf-label">Documento</span>
                  <SelectField
                    value={editForm.document_type}
                    onChange={(v) => setEditForm(f => ({ ...f, document_type: v || 'SIN_DOCUMENTO' }))}
                    options={DOCUMENT_TYPE_OPTIONS}
                  />
                </label>
                <label className="pf-field">
                  <span className="pf-label">N° documento</span>
                  <div className="ui-control">
                    <input
                      className="ui-control__input"
                      value={editForm.document_type === 'SIN_DOCUMENTO' ? '' : editForm.document_number}
                      disabled={editForm.document_type === 'SIN_DOCUMENTO'}
                      onChange={(e) => setEditForm(f => ({ ...f, document_number: e.target.value }))}
                      maxLength={60}
                    />
                  </div>
                </label>
                {purchase.payment_condition === 'CREDITO' && (
                  <label className="pf-field">
                    <span className="pf-label">Días de crédito</span>
                    <div className="ui-control">
                      <input
                        type="number"
                        min="1"
                        max={MAX_CREDIT_DAYS}
                        className="ui-control__input pf-input--num"
                        value={editForm.credit_days}
                        onChange={(e) => setEditForm(f => ({ ...f, credit_days: e.target.value }))}
                      />
                    </div>
                  </label>
                )}
                <label className="pf-field pd-edit__notes">
                  <span className="pf-label">Observaciones</span>
                  <div className="ui-control">
                    <input
                      className="ui-control__input"
                      value={editForm.notes}
                      onChange={(e) => setEditForm(f => ({ ...f, notes: e.target.value }))}
                      maxLength={1000}
                    />
                  </div>
                </label>
                <div className="pd-edit__actions">
                  {editError && <span className="pm-error">{editError}</span>}
                  <UiButton variant="outline" size="sm" onClick={() => setEditing(false)} disabled={savingEdit}>Cancelar</UiButton>
                  <UiButton size="sm" icon="check" onClick={saveEdit} loading={savingEdit}>Guardar cambios</UiButton>
                </div>
              </div>
            )}

            {/* Productos y su movimiento de inventario */}
            <section className="pd-section">
              <h3 className="pd-section__title"><UiIcon name="box" size={16} /> Productos ({purchase.items.length})</h3>
              <div className="pd-table-wrap">
                <table className="pd-table">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className="is-num">Cantidad</th>
                      <th className="is-num">Vacíos entregados</th>
                      <th>Envases</th>
                      <th className="is-num">Precio unit.</th>
                      <th className="is-num">Subtotal</th>
                      <th className="is-num">Stock ant.</th>
                      <th className="is-num">Stock nuevo</th>
                      <th>Movimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchase.items.map(item => {
                      const envase = isContainerProduct(item);
                      const diff = envase ? Number(item.empties_given) - Number(item.quantity) : 0;
                      return (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.product_name}</strong>
                            <small>{item.product_code}</small>
                          </td>
                          <td className="is-num">
                            {formatQuantity(item.quantity)} {envase ? 'llenos' : (item.unit_abbreviation || '')}
                          </td>
                          <td className="is-num">{envase ? item.empties_given : '—'}</td>
                          <td>
                            {!envase ? '—' : diff === 0
                              ? <StatusBadge tone="gray" size="sm">Intercambio completo</StatusBadge>
                              : diff < 0
                                ? <StatusBadge tone="red" size="sm">Debemos {Math.abs(diff)}</StatusBadge>
                                : <StatusBadge tone="green" size="sm">Nos deben {diff}</StatusBadge>}
                          </td>
                          <td className="is-num">
                            {formatCurrency(item.unit_cost)}
                            {item.cost_updated && <small title={`Costo anterior ${formatCurrency(item.previous_cost)}`}>Costo actualizado</small>}
                          </td>
                          <td className="is-num"><strong>{formatCurrency(item.subtotal)}</strong></td>
                          <td className="is-num">{item.previous_stock !== null ? formatQuantity(item.previous_stock) : '—'}</td>
                          <td className="is-num">{item.new_stock !== null ? formatQuantity(item.new_stock) : '—'}</td>
                          <td>
                            <span className="pd-mov">Entrada #{item.inventory_movement_id}</span>
                            {item.reversal_movement_id && <span className="pd-mov pd-mov--reversal">Anulación #{item.reversal_movement_id}</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>
                        Total
                        {containerTotals.hasOthers && containerTotals.types.length > 0 && <small>Solo se suman balones y bidones</small>}
                      </td>
                      <td className="is-num">
                        {containerTotals.types.length > 0 ? (
                          <>
                            {formatQuantity(containerTotals.full)} llenos
                            {!containerTotals.singleType && <small>{containerTotals.fullHint}</small>}
                          </>
                        ) : '—'}
                      </td>
                      <td className="is-num">
                        {containerTotals.types.length > 0 ? (
                          <>
                            {formatQuantity(containerTotals.empties)}
                            {!containerTotals.singleType && <small>{containerTotals.emptiesHint}</small>}
                          </>
                        ) : '—'}
                      </td>
                      <td>
                        {containerTotals.singleType && (containerTotals.difference === 0
                          ? <StatusBadge tone="gray" size="sm">Intercambio completo</StatusBadge>
                          : containerTotals.difference < 0
                            ? <StatusBadge tone="red" size="sm">Debemos {Math.abs(containerTotals.difference)}</StatusBadge>
                            : <StatusBadge tone="green" size="sm">Nos deben {containerTotals.difference}</StatusBadge>)}
                      </td>
                      <td />
                      <td className="is-num"><strong>{formatCurrency(purchase.total)}</strong></td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Pagos */}
            <section className="pd-section">
              <h3 className="pd-section__title">
                <UiIcon name="coins" size={16} /> Historial de pagos
                <span className="pd-section__count">{activePayments.length}</span>
                {activePayments.length > 0 && <span className="pd-section__sum">{formatCurrency(paidTotal)}</span>}
              </h3>
              {purchase.payments.length === 0 ? (
                <p className="pd-empty">
                  {purchase.payment_condition === 'CREDITO'
                    ? 'Aún no hay pagos. Registra los abonos a medida que le pagues al proveedor.'
                    : 'Sin pagos registrados.'}
                </p>
              ) : (
                <div className="pd-table-wrap">
                  <table className="pd-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Método</th>
                        <th>N° operación</th>
                        <th>Comprobante</th>
                        <th>Detalle</th>
                        <th>Registrado por</th>
                        <th className="is-num">Monto</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {purchase.payments.map(payment => (
                        <tr key={payment.id} className={payment.status !== 'active' ? 'is-annulled' : ''}>
                          <td>{formatDate(payment.payment_date)}</td>
                          <td>{getPaymentMethodLabel(payment.payment_method)}</td>
                          <td>{payment.operation_number || '—'}</td>
                          <td>
                            <PaymentVoucherCell
                              payment={{ ...payment, purchase_number: purchase.purchase_number }}
                              canEdit={payment.status === 'active' && isActive}
                              onView={viewVoucher}
                              onAttach={attachVoucher}
                            />
                          </td>
                          <td>
                            {payment.notes || (payment.is_initial ? 'Pago inicial' : 'Abono')}
                            {payment.batch_code && <small>{describePaymentBatch(payment.batch_code)}</small>}
                            {payment.status !== 'active' && <small className="is-overdue">Anulado: {payment.annul_reason}</small>}
                          </td>
                          <td>{payment.registered_by_name || '-'}</td>
                          <td className="is-num"><strong>{formatCurrency(payment.amount)}</strong></td>
                          <td className="is-actions">
                            {payment.status === 'active' && isActive ? (
                              <button type="button" className="pf-icon-btn pf-icon-btn--danger" title="Anular pago" onClick={() => setPaymentToAnnul(payment)}>
                                <UiIcon name="ban" size={15} />
                              </button>
                            ) : payment.status !== 'active' ? <StatusBadge tone="gray" size="sm">Anulado</StatusBadge> : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </UiModal>

      {purchase && (
        <PaymentModal
          open={payOpen}
          mode="purchase"
          purchase={purchase}
          onClose={() => setPayOpen(false)}
          onSaved={(updated) => {
            setPayOpen(false);
            applyChange(updated);
          }}
        />
      )}

      {purchase && (
        <ReasonModal
          open={annulOpen}
          onClose={() => setAnnulOpen(false)}
          title={`Anular compra ${purchase.purchase_number}`}
          description="La anulación deshace todo lo que generó la compra:"
          consequences={[
            'Se descuentan del almacén los productos que ingresaron (necesita stock suficiente).',
            'Vuelven al almacén los vacíos entregados y se revierte el saldo de envases con el proveedor.',
            activePayments.length > 0
              ? `Se anulan los pagos registrados (${formatCurrency(paidTotal)}).`
              : 'No tiene pagos registrados.',
            'Queda el registro de la compra como "Anulada" y los movimientos de anulación en Inventario.'
          ]}
          confirmText="Anular compra"
          onConfirm={async (reason) => {
            const response = await purchaseService.annul(purchase.id, reason);
            setAnnulOpen(false);
            applyChange(response.data);
          }}
        />
      )}

      {voucherModals}

      {paymentToAnnul && (
        <ReasonModal
          open={Boolean(paymentToAnnul)}
          onClose={() => setPaymentToAnnul(null)}
          title="Anular pago"
          description={`Pago de ${formatCurrency(paymentToAnnul.amount)} del ${formatDate(paymentToAnnul.payment_date)} (${getPaymentMethodLabel(paymentToAnnul.payment_method)}). El monto vuelve al saldo pendiente de la compra.`}
          confirmText="Anular pago"
          placeholder="Ej: Pago duplicado"
          onConfirm={async (reason) => {
            const response = await purchaseService.annulPayment(paymentToAnnul.id, reason);
            setPaymentToAnnul(null);
            applyChange(response.data);
          }}
        />
      )}
    </>
  );
};

export default PurchaseDetailModal;
