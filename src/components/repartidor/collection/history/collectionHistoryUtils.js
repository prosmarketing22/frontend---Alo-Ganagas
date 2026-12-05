import { limaDateKey, methodLabel } from '../collectionUtils';

/**
 * Utilidades del Historial de Pagos del repartidor (solo lectura).
 * Los datos vienen de GET /api/collections/history (columnas en lista blanca). Cada fila es una
 * visita: el cobro de dinero y el recojo de envases del mismo repartidor al mismo cliente salen
 * juntos aunque se hayan registrado por separado (row.parts trae cada registro).
 */

export const HISTORY_SCOPES = {
  mine: { label: 'Mis cobros', hint: 'Solo tus cobros' },
  all: { label: 'Todos los cobros', hint: 'Todos los repartidores' }
};

/** Estado del cobro (lo calcula el backend con el saldo que quedó) */
export const STATUS_OPTIONS = [
  { value: 'PAID', label: 'Pagado' },
  { value: 'PARTIAL', label: 'Pago parcial' },
  { value: 'CONTAINERS', label: 'Devolución' }
];

export const EMPTY_FILTERS = {
  date_from: '',
  date_to: '',
  user_id: '',
  payment_method: '',
  status: ''
};

/** Rango por defecto: del mismo día del mes anterior a hoy (hora de Lima), como en 1.png */
export const defaultDateRange = () => {
  const today = limaDateKey(Date.now());
  const [y, m, d] = today.split('-').map(Number);
  const prevMonth = m === 1 ? 12 : m - 1;
  const prevYear = m === 1 ? y - 1 : y;
  const lastDay = new Date(prevYear, prevMonth, 0).getDate();
  const day = Math.min(d, lastDay);
  const from = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { date_from: from, date_to: today };
};

const DATE_FMT = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
});
const TIME_FMT = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima', hour: '2-digit', minute: '2-digit', hour12: true
});

/** { date: '01/12/2026', time: '09:35 p. m.' } en hora de Lima */
export const formatWhen = (value) => {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;
  return { date: DATE_FMT.format(date), time: TIME_FMT.format(date) };
};

/**
 * Fecha y hora de la visita. Si el cobro y el recojo se registraron en minutos distintos, la hora
 * es un rango: "03:26 – 03:27 p. m." (o "11:58 a. m. – 12:03 p. m.").
 */
export const formatVisitWhen = (row) => {
  const last = formatWhen(row?.moved_at);
  if (!last) return null;
  const first = formatWhen(row.first_moved_at);
  if (!first || first.time === last.time) return last;
  if (first.date !== last.date) return { date: first.date, time: `${first.time} – ${last.date} ${last.time}` };
  const [firstClock, ...firstSuffix] = first.time.split(' ');
  const [, ...lastSuffix] = last.time.split(' ');
  const sameSuffix = firstSuffix.join(' ') === lastSuffix.join(' ');
  return { date: last.date, time: `${sameSuffix ? firstClock : first.time} – ${last.time}` };
};

/** Nº de cobro principal y cuántos más incluye la visita ("CD-000012", 1) */
export const operationNumbers = (row) => {
  const list = Array.isArray(row?.operation_numbers) && row.operation_numbers.length > 0
    ? row.operation_numbers
    : [row?.operation_number].filter(Boolean);
  return { main: list[0] || null, extra: Math.max(list.length - 1, 0), list };
};

/** "2 balones · 1 bidón" (solo lo que hay) */
export const containersText = (balloons, bidons) => {
  const parts = [];
  if (balloons > 0) parts.push(`${balloons} ${balloons === 1 ? 'balón' : 'balones'}`);
  if (bidons > 0) parts.push(`${bidons} ${bidons === 1 ? 'bidón' : 'bidones'}`);
  return parts.join(' · ');
};

/** Hay saldo de envases pendiente (lo reconstruye el backend cuando no estaba guardado) */
export const hasContainersAfter = (row) => Number.isFinite(row?.balloons_after) || Number.isFinite(row?.bidons_after);

/** PAID · PARTIAL · CONTAINERS */
export const getStatus = (row) => {
  if (!(row.amount > 0)) return 'CONTAINERS';
  return row.debt_after > 0.005 ? 'PARTIAL' : 'PAID';
};

export const STATUS_CONFIG = {
  PAID: { label: 'Pagado', tone: 'green', icon: 'checkCircle' },
  PARTIAL: { label: 'Pago parcial', tone: 'amber', icon: 'clock' },
  CONTAINERS: { label: 'Devolución', tone: 'blue', icon: 'refresh' }
};

/** Tono del chip del método de pago */
export const methodTone = (method) => {
  switch (method) {
    case 'EFECTIVO': return 'cash';
    case 'YAPE': return 'yape';
    case 'PLIN': return 'plin';
    case 'TRANSFERENCIA': return 'transfer';
    case 'FISE':
    case 'VALE_FISE': return 'fise';
    case 'MIXTO': return 'mixed';
    default: return 'other';
  }
};

/** "Efectivo", "Yape" o, en el mixto, "Efectivo + Yape" */
export const paymentText = (row) => {
  if (!(row.amount > 0)) return 'Sin cobro';
  const parts = Array.isArray(row.mixed_payment_details) ? row.mixed_payment_details : [];
  if (row.payment_method === 'MIXTO' && parts.length > 0) {
    return parts.map((p) => methodLabel(p.method)).join(' + ');
  }
  return methodLabel(row.payment_method);
};

/** Quién cobró: Gerencia o Base cuando lo recibió la oficina */
export const collectorRoleLabel = (role) => {
  if (role === 'GERENTE') return 'Gerencia';
  if (role === 'BASE') return 'Base';
  return null;
};

export const RELATED_KIND_TEXT = {
  PAGO: 'Deuda de este pedido',
  ENVASE: 'Envases prestados en este pedido',
  ENTREGA: 'Registrado en la entrega de este pedido'
};
