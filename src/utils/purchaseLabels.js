/**
 * Catálogos y etiquetas del módulo de compras a proveedores.
 * Mismas claves que el backend (backend/utils/purchaseConstants.js).
 */

export const DOCUMENT_TYPES = {
  FACTURA: 'Factura',
  BOLETA: 'Boleta',
  GUIA_REMISION: 'Guía de remisión',
  NOTA_VENTA: 'Nota de venta',
  RECIBO: 'Recibo',
  SIN_DOCUMENTO: 'Sin documento'
};

export const DOCUMENT_TYPE_OPTIONS = Object.entries(DOCUMENT_TYPES).map(([value, label]) => ({ value, label }));

export const SUPPLIER_PAYMENT_METHODS = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  DEPOSITO: 'Depósito',
  YAPE: 'Yape',
  PLIN: 'Plin',
  CHEQUE: 'Cheque',
  OTRO: 'Otro'
};

export const PAYMENT_METHOD_OPTIONS = Object.entries(SUPPLIER_PAYMENT_METHODS).map(([value, label]) => ({ value, label }));

// Al registrar una compra también se puede pagar con varios métodos (se guarda una fila por método)
export const MIXED_PAYMENT_LABEL = 'Pago mixto';
export const PURCHASE_PAYMENT_METHOD_OPTIONS = [...PAYMENT_METHOD_OPTIONS, { value: 'MIXTO', label: MIXED_PAYMENT_LABEL }];

// Comprobante del pago (purchase_payments.voucher_path): todo método que no sea efectivo lo admite
export const methodTakesVoucher = (method) => Boolean(method) && method !== 'EFECTIVO' && method !== 'MIXTO';

const VOUCHER_HINTS = {
  YAPE: 'Captura de la operación de Yape.',
  PLIN: 'Captura de la operación de Plin.',
  TRANSFERENCIA: 'Voucher o constancia de la transferencia.',
  DEPOSITO: 'Voucher del depósito.',
  CHEQUE: 'Foto del cheque entregado.'
};
export const getVoucherHint = (method) => VOUCHER_HINTS[method] || 'Constancia del pago.';

// Código que agrupa pagos (purchase_payments.batch_code): PM- = pago mixto, PG- = pago al proveedor (FIFO)
export const describePaymentBatch = (code) => {
  if (!code) return null;
  return String(code).startsWith('PM-') ? `${MIXED_PAYMENT_LABEL} ${code}` : `Pago al proveedor ${code}`;
};

export const PAYMENT_CONDITIONS = {
  CONTADO: { label: 'Contado', tone: 'green' },
  CREDITO: { label: 'Crédito', tone: 'violet' }
};

export const PAYMENT_CONDITION_OPTIONS = [
  { value: 'CONTADO', label: 'Contado' },
  { value: 'CREDITO', label: 'Crédito' }
];

// Estado de pago: lo calcula el backend a partir de los pagos registrados
export const PURCHASE_PAYMENT_STATUS = {
  PENDIENTE: { label: 'Pendiente', tone: 'amber', icon: 'clock' },
  PARCIAL: { label: 'Pago parcial', tone: 'sky', icon: 'coins' },
  PAGADO: { label: 'Pagado', tone: 'green', icon: 'checkCircle' },
  VENCIDO: { label: 'Vencido', tone: 'red', icon: 'clock' },
  ANULADA: { label: 'Anulada', tone: 'gray', icon: 'xCircle' }
};

export const PURCHASE_STATUS_FILTER_OPTIONS = [
  { value: 'POR_PAGAR', label: 'Por pagar (con saldo)' },
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'PARCIAL', label: 'Pago parcial' },
  { value: 'VENCIDO', label: 'Vencido' },
  { value: 'PAGADO', label: 'Pagado' },
  { value: 'ANULADA', label: 'Anulada' }
];

export const DEFAULT_CREDIT_DAYS = 30;
export const MAX_CREDIT_DAYS = 365;

export const CONTAINER_TYPES = ['BALON_GAS', 'BIDON_AGUA'];
export const isContainerProduct = (product) => CONTAINER_TYPES.includes(product?.product_type);

const CONTAINER_NOUNS = { BALON_GAS: ['balón', 'balones'], BIDON_AGUA: ['bidón', 'bidones'] };
const containerNoun = (count, [one, many]) => (count === 1 ? one : many);
const toCount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

/**
 * Totales de envases de una compra (formulario y detalle): solo suma balones y bidones,
 * porque sumar llenos con unidades de otros productos no tiene sentido.
 * Recibe [{ product_type, quantity, empties_given }].
 * Un solo tipo de envase → sustantivo y diferencia (Debemos / Nos deben);
 * mixto → desglose por tipo ("45 balones · 10 bidones").
 */
export const summarizeContainerTotals = (entries = []) => {
  const byType = { BALON_GAS: { full: 0, empties: 0 }, BIDON_AGUA: { full: 0, empties: 0 } };
  const types = [];
  let hasOthers = false;

  entries.forEach(entry => {
    if (!entry?.product_type) return;
    if (!isContainerProduct(entry)) { hasOthers = true; return; }
    if (!types.includes(entry.product_type)) types.push(entry.product_type);
    byType[entry.product_type].full += toCount(entry.quantity);
    byType[entry.product_type].empties += toCount(entry.empties_given);
  });

  const full = byType.BALON_GAS.full + byType.BIDON_AGUA.full;
  const empties = byType.BALON_GAS.empties + byType.BIDON_AGUA.empties;
  const singleType = types.length === 1 ? types[0] : null;
  const describeByType = (field) => types
    .map(type => `${byType[type][field]} ${containerNoun(byType[type][field], CONTAINER_NOUNS[type])}`)
    .join(' · ');

  return {
    types,
    hasOthers,
    byType,
    full,
    empties,
    singleType,
    // Diferencia neta: negativo = le debemos vacíos al proveedor; positivo = nos debe
    difference: empties - full,
    fullHint: singleType
      ? `${containerNoun(full, CONTAINER_NOUNS[singleType])} ${full === 1 ? 'comprado' : 'comprados'}`
      : describeByType('full'),
    emptiesHint: singleType
      ? (empties === 1 ? 'vacío entregado' : 'vacíos entregados')
      : describeByType('empties')
  };
};

export const getPaymentStatusConfig = (status) =>
  PURCHASE_PAYMENT_STATUS[status] || { label: status || '-', tone: 'gray' };

export const getPaymentMethodLabel = (method) => SUPPLIER_PAYMENT_METHODS[method] || method || '-';

export const getDocumentLabel = (type, number) => {
  if (!type || type === 'SIN_DOCUMENTO') return number || 'Sin documento';
  return number ? `${DOCUMENT_TYPES[type] || type} ${number}` : (DOCUMENT_TYPES[type] || type);
};

/** Fecha de hoy en Lima como "YYYY-MM-DD". */
export const todayLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

/** Suma días a "YYYY-MM-DD" (sin desfase de zona horaria). */
export const addDaysToDateStr = (dateStr, days) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + (Number(days) || 0)));
  return date.toISOString().slice(0, 10);
};

/** "Vence hoy" · "Vence en 5 días" · "Venció hace 3 días" */
export const describeDue = (daysToDue) => {
  if (daysToDue === null || daysToDue === undefined) return '';
  const days = Number(daysToDue);
  if (days === 0) return 'Vence hoy';
  if (days === 1) return 'Vence mañana';
  if (days > 1) return `Vence en ${days} días`;
  if (days === -1) return 'Venció ayer';
  return `Venció hace ${Math.abs(days)} días`;
};

export const supplierDisplayName = (row) => row?.supplier_trade_name || row?.supplier_name || '-';

/** Redondeo a 2 decimales para montos */
export const round2 = (value) => Math.round(((Number(value) || 0) + Number.EPSILON) * 100) / 100;
