/**
 * PAGO MIXTO (varios métodos en un mismo pago) — lógica compartida.
 *
 * La usan el cobro y devolución unificados (repartidor/collection/CollectionModal) y el registro
 * de compras a proveedores (purchases/PurchaseFormModal vía components/payments/MixedPaymentFields).
 * El backend valida lo mismo en utils/mixedPayment.js.
 *
 * Cada fila es { method, amount, ...extra } con amount como texto del input.
 */

export const MIXED_METHOD = 'MIXTO';
export const MIN_MIXED_METHODS = 2;
const MONEY_TOLERANCE = 0.009;

const round2 = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
const formatMoney = (n) => `S/ ${round2(n).toFixed(2)}`;

/** Filas iniciales: Efectivo + el primer otro método disponible. */
export const createMixedRows = (methods = [], extra = {}) => {
  const first = methods.includes('EFECTIVO') ? 'EFECTIVO' : (methods[0] || 'EFECTIVO');
  const second = methods.find((m) => m !== first) || first;
  return [{ method: first, amount: '', ...extra }, { method: second, amount: '', ...extra }];
};

/** Suma de los montos ingresados. */
export const mixedRowsTotal = (rows = []) => round2(rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0));

/** Primer método que todavía no está en ninguna fila (para "Otro método"). */
export const nextFreeMixedMethod = (methods = [], rows = []) =>
  methods.find((m) => !rows.some((row) => row.method === m)) || null;

/** Métodos que puede elegir la fila `index`: el suyo y los que no usan las demás. */
export const mixedMethodsForRow = (methods = [], rows = [], index) =>
  methods.filter((m) => m === rows[index]?.method || !rows.some((row, i) => i !== index && row.method === m));

/** Acepta solo montos con hasta 7 enteros y 2 decimales; devuelve null si el texto no es válido. */
export const sanitizeMoneyInput = (value) => {
  const clean = String(value ?? '').replace(',', '.');
  return clean === '' || /^\d{0,7}(\.\d{0,2})?$/.test(clean) ? clean : null;
};

/**
 * Errores del pago mixto (mismos mensajes que el backend).
 * @param {number} [expectedTotal] Si se indica, el detalle debe sumar exactamente ese monto.
 */
export const getMixedPaymentErrors = (rows = [], { expectedTotal, totalLabel = 'el monto a pagar' } = {}) => {
  const errors = [];
  const used = rows.filter((row) => Number(row.amount) > 0);
  if (used.length < MIN_MIXED_METHODS) errors.push('El pago mixto necesita al menos dos métodos con monto');
  if (new Set(used.map((row) => row.method)).size !== used.length) errors.push('No repitas el mismo método en el pago mixto');
  if (expectedTotal !== undefined && expectedTotal !== null) {
    const sum = mixedRowsTotal(rows);
    if (Math.abs(sum - round2(expectedTotal)) > MONEY_TOLERANCE) {
      errors.push(`El detalle del pago mixto (${formatMoney(sum)}) no coincide con ${totalLabel} (${formatMoney(expectedTotal)})`);
    }
  }
  return errors;
};

/** Detalle para enviar al backend: solo filas con monto, montos redondeados y campos extra recortados. */
export const serializeMixedRows = (rows = [], extraFields = []) => rows
  .filter((row) => Number(row.amount) > 0)
  .map((row) => {
    const part = { method: row.method, amount: round2(row.amount) };
    extraFields.forEach((field) => {
      const value = String(row[field] ?? '').trim();
      part[field] = value || null;
    });
    return part;
  });
