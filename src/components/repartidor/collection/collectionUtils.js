// Utilidades del cobro y devolución unificados (repartidor, Gerencia y Base).

export const METHOD_LABELS = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia',
  FISE: 'Vale FISE',
  VALE_FISE: 'Vale FISE',
  MIXTO: 'Pago mixto',
  CREDITO: 'Crédito'
};

export const FISE_METHODS = ['FISE', 'VALE_FISE'];

export const methodLabel = (method) => METHOD_LABELS[method] || method || '—';

export const money = (value) => `S/ ${(Number(value) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** "Danelly Eleana Huamani" → "DH" */
export const initials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  // Con 4 o más palabras (nombres + 2 apellidos) se usa el apellido paterno
  const second = parts.length >= 4 ? parts[parts.length - 2] : parts[parts.length - 1];
  return `${parts[0][0]}${second[0]}`.toUpperCase();
};

export const unitLabel = (n, singular, plural) => `${n} ${n === 1 ? singular : plural}`;

/** Clave única por intento de registro: si el repartidor toca dos veces, el servidor no duplica. */
export const newRequestKey = () => {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch { /* WebView sin randomUUID */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${Math.random().toString(36).slice(2, 10)}`;
};

export const formatPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 9) return `+51 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return phone || '';
};

/** Dirección + distrito sin repetir el distrito si ya viene dentro de la dirección. */
export const fullAddress = (address, district) => {
  const a = String(address || '').trim();
  const d = String(district || '').trim();
  if (!d || a.toLowerCase().includes(d.toLowerCase())) return a;
  return a ? `${a}, ${d}` : d;
};

export const formatTimeLima = (value) => (value
  ? new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(value))
  : '');

export const limaDateKey = (value) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'
}).format(new Date(value));

export const formatDayLabel = (dateKey) => {
  const today = limaDateKey(Date.now());
  const yesterday = limaDateKey(Date.now() - 86400000);
  if (dateKey === today) return 'Hoy';
  if (dateKey === yesterday) return 'Ayer';
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
};

/** "2026-12-05" → "05/12" (o "05/12/2026" con year) */
export const formatShortDate = (ymd, { year = false } = {}) => {
  if (!ymd) return '';
  const [y, m, d] = String(ymd).slice(0, 10).split('-');
  return year ? `${d}/${m}/${y}` : `${d}/${m}`;
};

/**
 * Estado de la deuda (Gerencia/Base). Lo calcula el backend (collectionStaffModel.debtStatus):
 * VENCIDA (cargos vencidos) · POR_VENCER (vence en ≤ 3 días) · AL_DIA · SIN_DEUDA (solo debe envases)
 */
export const DEBT_STATUS = {
  VENCIDA: { label: 'Deuda vencida', tone: 'red', icon: 'alert' },
  POR_VENCER: { label: 'Por vencer', tone: 'amber', icon: 'clock' },
  AL_DIA: { label: 'Al día', tone: 'green', icon: 'checkCircle' },
  SIN_DEUDA: { label: 'Sin deuda', tone: 'gray', icon: 'checkCircle' }
};

const dueText = (days, ymd) => {
  if (days === 0) return 'vence hoy';
  if (days === 1) return 'vence mañana';
  return `vence el ${formatShortDate(ymd)}`;
};

/** Texto corto del estado: "Vencido S/ 50.00", "Por vencer · vence mañana", "Al día · vence el 15/12"… */
export const debtStatusText = (customer) => {
  switch (customer?.debt_status) {
    case 'VENCIDA': return `Vencido ${money(customer.overdue_debt)}`;
    case 'POR_VENCER': return `Por vencer · ${dueText(customer.days_to_due, customer.next_due_date)}`;
    case 'AL_DIA': return customer.next_due_date ? `Al día · ${dueText(customer.days_to_due, customer.next_due_date)}` : 'Al día';
    default: return 'Sin deuda';
  }
};
