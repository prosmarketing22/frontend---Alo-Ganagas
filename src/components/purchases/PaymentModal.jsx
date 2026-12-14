import { useEffect, useMemo, useState } from 'react';
import { UiModal, UiButton, SelectField, StatusBadge } from '../ui';
import { VoucherAttachField } from '../payments/VoucherAttachField';
import { purchaseService } from '../../services/purchaseService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  PAYMENT_METHOD_OPTIONS,
  getDocumentLabel,
  getPaymentMethodLabel,
  methodTakesVoucher,
  getVoucherHint,
  describeDue,
  todayLima,
  round2
} from '../../utils/purchaseLabels';

/**
 * Registrar un pago al proveedor.
 *  - mode "purchase": abono a una compra concreta (purchase = compra con su saldo).
 *  - mode "supplier": pago a un proveedor que se aplica a sus compras pendientes, de la
 *    que vence primero a la última (supplier = fila de cuentas por pagar con sus compras).
 * Si el método no es efectivo se puede adjuntar el comprobante (Yape, Plin, transferencia…).
 */
export const PaymentModal = ({ open, onClose, onSaved, mode = 'purchase', purchase = null, supplier = null }) => {
  const isSupplier = mode === 'supplier';
  const maxAmount = round2(isSupplier ? supplier?.balance : purchase?.balance);
  const [amount, setAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayLima());
  const [method, setMethod] = useState('');
  const [operation, setOperation] = useState('');
  const [notes, setNotes] = useState('');
  const [voucher, setVoucher] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const today = todayLima();

  useEffect(() => {
    if (!open) return;
    setAmount(maxAmount > 0 ? maxAmount.toFixed(2) : '');
    setPaymentDate(todayLima());
    setMethod('');
    setOperation('');
    setNotes('');
    setVoucher(null);
    setError('');
    setSaving(false);
  }, [open, maxAmount]);

  const value = round2(Number(amount) || 0);

  // Vista previa de cómo se reparte el pago (misma regla que el backend)
  const allocation = useMemo(() => {
    if (!isSupplier || !supplier) return [];
    const sorted = [...(supplier.purchases || [])]
      .filter(p => p.purchase_date <= paymentDate)
      .sort((a, b) => (a.due_date || a.purchase_date).localeCompare(b.due_date || b.purchase_date)
        || a.purchase_date.localeCompare(b.purchase_date) || a.id - b.id);
    let remaining = value;
    return sorted.map(p => {
      const balance = round2(p.balance);
      const part = round2(Math.max(Math.min(remaining, balance), 0));
      remaining = round2(remaining - part);
      return { ...p, part, settles: part > 0 && part >= balance - 0.005 };
    });
  }, [isSupplier, supplier, value, paymentDate]);

  const purchaseDateLimit = !isSupplier ? purchase?.purchase_date : null;
  const takesVoucher = methodTakesVoucher(method);

  const handleSave = async () => {
    if (!(value > 0)) return setError('Ingresa un monto mayor a 0.');
    if (value > maxAmount + 0.005) return setError(`El monto no puede superar el saldo de ${formatCurrency(maxAmount)}.`);
    if (!method) return setError('Selecciona el método de pago.');
    if (!paymentDate || paymentDate > today) return setError('La fecha del pago no puede ser posterior a hoy.');
    if (purchaseDateLimit && paymentDate < purchaseDateLimit) return setError('La fecha del pago no puede ser anterior a la compra.');

    setSaving(true);
    setError('');
    const payload = {
      amount: value,
      payment_date: paymentDate,
      payment_method: method,
      operation_number: operation.trim() || null,
      notes: notes.trim() || null
    };
    // El comprobante solo viaja si el método lo admite (si cambió a efectivo, se descarta)
    const vouchers = takesVoucher && voucher ? { [method]: voucher } : null;
    try {
      const response = isSupplier
        ? await purchaseService.paySupplier({ ...payload, supplier_id: supplier.supplier_id }, vouchers)
        : await purchaseService.addPayment(purchase.id, payload, vouchers);
      onSaved?.(response.data);
    } catch (err) {
      setError(err.message || 'No se pudo registrar el pago.');
      setSaving(false);
    }
  };

  const title = isSupplier
    ? `Pagar a ${supplier?.supplier_trade_name || supplier?.supplier_name || 'proveedor'}`
    : `Registrar pago · ${purchase?.purchase_number || ''}`;
  const subtitle = isSupplier
    ? `Deuda total ${formatCurrency(maxAmount)} en ${supplier?.pending_count || 0} compra(s)`
    : `${purchase?.supplier_trade_name || purchase?.supplier_name || ''} · ${getDocumentLabel(purchase?.document_type, purchase?.document_number)}`;

  return (
    <UiModal
      open={open}
      onClose={onClose}
      busy={saving}
      size={isSupplier ? 'lg' : 'md'}
      icon="coins"
      title={title}
      subtitle={subtitle}
      footer={(
        <>
          <UiButton variant="outline" onClick={onClose} disabled={saving}>Cancelar</UiButton>
          <UiButton icon="check" onClick={handleSave} loading={saving}>Registrar pago</UiButton>
        </>
      )}
    >
      <div className="pm">
        <div className="pm-balance">
          <span>Saldo pendiente</span>
          <strong>{formatCurrency(maxAmount)}</strong>
          {!isSupplier && purchase?.due_date && <StatusBadge tone={purchase.is_overdue ? 'red' : 'amber'} size="sm">{describeDue(purchase.days_to_due)}</StatusBadge>}
        </div>

        <div className="pm-grid">
          <label className="pf-field">
            <span className="pf-label">Monto a pagar <em>*</em></span>
            <div className="ui-control pf-money">
              <span className="pf-money__prefix">S/</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className="ui-control__input pf-input--num"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
              />
            </div>
            <div className="pm-quick">
              <button type="button" onClick={() => setAmount(maxAmount.toFixed(2))}>Todo ({formatCurrency(maxAmount)})</button>
              {maxAmount >= 2 && <button type="button" onClick={() => setAmount(round2(maxAmount / 2).toFixed(2))}>La mitad</button>}
            </div>
          </label>
          <label className="pf-field">
            <span className="pf-label">Fecha del pago <em>*</em></span>
            <div className="ui-control">
              <input
                type="date"
                className="ui-control__input"
                value={paymentDate}
                min={purchaseDateLimit || undefined}
                max={today}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>
          </label>
          <label className="pf-field">
            <span className="pf-label">Método de pago <em>*</em></span>
            <SelectField value={method} onChange={setMethod} placeholder="Seleccionar" options={PAYMENT_METHOD_OPTIONS} />
          </label>
          <label className="pf-field">
            <span className="pf-label">N° de operación</span>
            <div className="ui-control">
              <input
                type="text"
                className="ui-control__input"
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
                placeholder="Opcional"
                maxLength={60}
              />
            </div>
          </label>
          {takesVoucher && (
            <div className="pm-grid__full">
              <VoucherAttachField
                label={`Comprobante de ${getPaymentMethodLabel(method)}`}
                file={voucher}
                onChange={setVoucher}
                disabled={saving}
                hint={`${getVoucherHint(method)}${isSupplier ? ' Queda en todas las compras que cubre este pago.' : ''}`}
              />
            </div>
          )}
          <label className="pf-field pm-grid__full">
            <span className="pf-label">Nota</span>
            <div className="ui-control">
              <input
                type="text"
                className="ui-control__input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Opcional"
                maxLength={255}
              />
            </div>
          </label>
        </div>

        {isSupplier && allocation.length > 0 && (
          <div className="pm-allocation">
            <p className="pm-allocation__title">Así se aplicará el pago (primero lo que vence antes):</p>
            <table className="pm-allocation__table">
              <thead>
                <tr>
                  <th>Compra</th>
                  <th>Documento</th>
                  <th>Vence</th>
                  <th className="is-num">Saldo</th>
                  <th className="is-num">Se paga</th>
                  <th className="is-num">Queda</th>
                </tr>
              </thead>
              <tbody>
                {allocation.map(p => (
                  <tr key={p.id} className={p.part > 0 ? '' : 'is-idle'}>
                    <td><strong>{p.purchase_number}</strong><small>{formatDate(p.purchase_date)}</small></td>
                    <td>{getDocumentLabel(p.document_type, p.document_number)}</td>
                    <td>{p.due_date ? <span className={p.is_overdue ? 'is-overdue' : ''}>{formatDate(p.due_date)}</span> : 'Contado'}</td>
                    <td className="is-num">{formatCurrency(p.balance)}</td>
                    <td className="is-num"><strong>{p.part > 0 ? formatCurrency(p.part) : '—'}</strong></td>
                    <td className="is-num">{p.settles ? <StatusBadge tone="green" size="sm">Pagada</StatusBadge> : formatCurrency(round2(p.balance - p.part))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {error && <p className="pm-error" role="alert">{error}</p>}
      </div>
    </UiModal>
  );
};

export default PaymentModal;
