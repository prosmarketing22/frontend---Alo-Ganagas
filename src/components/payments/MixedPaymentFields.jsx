import { useRef } from 'react';
import { SelectField, UiButton, UiIcon } from '../ui';
import { VoucherAttachButton } from './VoucherAttachField';
import { formatCurrency } from '../../utils/formatters';
import {
  MIN_MIXED_METHODS,
  mixedRowsTotal,
  nextFreeMixedMethod,
  mixedMethodsForRow,
  sanitizeMoneyInput
} from '../../utils/mixedPayment';
import '../../styles/components/mixedPayment.css';

const round2 = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;

/**
 * Detalle de un PAGO MIXTO para los formularios del panel (UI kit).
 * Misma lógica que el cobro unificado del repartidor (utils/mixedPayment.js): mínimo dos métodos,
 * sin repetir, y "Otro método" agrega el siguiente método libre.
 *
 * @param {Array<{method:string, amount:string, operation_number?:string}>} rows  Filas (controladas)
 * @param {Function} onChange       (rows) => void
 * @param {Array<{value:string,label:string}>} methods  Métodos permitidos (sin "Pago mixto")
 * @param {number}  [expectedTotal] Monto que debe cubrir el detalle: muestra lo que falta y "Completar"
 * @param {boolean} [withReference] Muestra N° de operación por método
 * @param {boolean} [withVoucher]   Columna "Comprobante": cada método lleva su propia evidencia,
 *                                  guardada en la fila (row.voucher: File) para que siga a la fila
 *                                  aunque se cambie el método o se quite otra fila
 * @param {Function} [voucherAllowed] (method) => boolean; por defecto todo menos el efectivo
 */
export const MixedPaymentFields = ({
  rows = [],
  onChange,
  methods = [],
  expectedTotal,
  withReference = false,
  withVoucher = false,
  voucherAllowed = (method) => method !== 'EFECTIVO',
  disabled = false
}) => {
  const methodValues = methods.map(m => m.value);
  const labelOf = (value) => methods.find(m => m.value === value)?.label || value;
  const total = mixedRowsTotal(rows);
  const hasTarget = expectedTotal !== undefined && expectedTotal !== null;
  const diff = hasTarget ? round2(expectedTotal - total) : 0;
  const freeMethod = nextFreeMixedMethod(methodValues, rows);

  // Filas más recientes: el comprobante llega tarde (la foto se recomprime) y, si se adjuntan
  // dos seguidos, cada cambio debe partir de lo último y no de las filas del render anterior.
  const latestRows = useRef(rows);
  latestRows.current = rows;
  const commit = (next) => {
    latestRows.current = next;
    onChange(next);
  };

  const updateRow = (index, patch) => commit(latestRows.current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const addRow = () => {
    if (freeMethod) commit([...latestRows.current, { method: freeMethod, amount: '', ...(withReference ? { operation_number: '' } : {}) }]);
  };
  const removeRow = (index) => commit(latestRows.current.filter((_, i) => i !== index));

  // Completa el saldo en la primera fila sin monto (o en la última)
  const completeRemainder = () => {
    if (diff <= 0) return;
    const emptyIndex = rows.findIndex(row => !(Number(row.amount) > 0));
    const index = emptyIndex >= 0 ? emptyIndex : rows.length - 1;
    updateRow(index, { amount: round2((Number(rows[index].amount) || 0) + diff).toFixed(2) });
  };

  return (
    <div className={`mp ${withReference ? 'mp--with-ref' : ''} ${withVoucher ? 'mp--with-voucher' : ''}`}>
      <div className="mp__head" aria-hidden="true">
        <span>Método</span>
        <span>Monto</span>
        {withReference && <span>N° operación</span>}
        {withVoucher && <span>Comprobante</span>}
        <span />
      </div>

      {rows.map((row, index) => (
        <div key={index} className="mp__row">
          <SelectField
            value={row.method}
            onChange={(value) => updateRow(index, {
              method: value,
              // Un método sin comprobante (efectivo) no conserva el archivo de la fila
              ...(withVoucher && !voucherAllowed(value) ? { voucher: null } : {})
            })}
            options={mixedMethodsForRow(methodValues, rows, index).map(value => ({ value, label: labelOf(value) }))}
            disabled={disabled}
            aria-label={`Método ${index + 1}`}
          />
          <div className="ui-control mp__money">
            <span className="mp__prefix">S/</span>
            <input
              type="text"
              inputMode="decimal"
              className="ui-control__input mp__amount"
              value={row.amount}
              placeholder="0.00"
              disabled={disabled}
              onChange={(e) => {
                const value = sanitizeMoneyInput(e.target.value);
                if (value !== null) updateRow(index, { amount: value });
              }}
              aria-label={`Monto ${labelOf(row.method)}`}
            />
          </div>
          {withReference && (
            <div className="ui-control">
              <input
                type="text"
                className="ui-control__input"
                value={row.operation_number || ''}
                placeholder="Opcional"
                maxLength={60}
                disabled={disabled}
                onChange={(e) => updateRow(index, { operation_number: e.target.value })}
                aria-label={`N° operación ${labelOf(row.method)}`}
              />
            </div>
          )}
          {withVoucher && (
            <div className={`mp__voucher ${voucherAllowed(row.method) ? '' : 'mp__voucher--none'}`}>
              {voucherAllowed(row.method) ? (
                <VoucherAttachButton
                  label={`Comprobante de ${labelOf(row.method)}`}
                  file={row.voucher || null}
                  onChange={(file) => updateRow(index, { voucher: file })}
                  disabled={disabled}
                />
              ) : (
                <span className="mp__no-voucher" title={`${labelOf(row.method)} no lleva comprobante`}>No aplica</span>
              )}
            </div>
          )}
          {rows.length > MIN_MIXED_METHODS ? (
            <button
              type="button"
              className="mp__remove"
              onClick={() => removeRow(index)}
              disabled={disabled}
              title="Quitar método"
              aria-label={`Quitar ${labelOf(row.method)}`}
            >
              <UiIcon name="trash" size={15} />
            </button>
          ) : <span className="mp__remove-spacer" />}
        </div>
      ))}

      <div className="mp__foot">
        {freeMethod ? (
          <UiButton variant="outline" size="sm" icon="plus" onClick={addRow} disabled={disabled}>
            Otro método
          </UiButton>
        ) : <span />}
        <div className="mp__summary" aria-live="polite">
          <span>Total: <strong>{formatCurrency(total)}</strong></span>
          {hasTarget && diff > 0.004 && (
            <>
              <span className="mp__state is-pending">Falta {formatCurrency(diff)}</span>
              <button type="button" className="mp__complete" onClick={completeRemainder} disabled={disabled}>Completar</button>
            </>
          )}
          {hasTarget && diff < -0.004 && <span className="mp__state is-over">Excede {formatCurrency(-diff)}</span>}
          {hasTarget && Math.abs(diff) <= 0.004 && total > 0 && (
            <span className="mp__state is-ok"><UiIcon name="check" size={13} strokeWidth={2.6} /> Cuadra</span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MixedPaymentFields;
