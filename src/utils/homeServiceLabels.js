// ============================================================
// SERVICIOS A DOMICILIO - etiquetas y formatos compartidos
// (App del cliente, Gerencia/Base y App del trabajador)
// ============================================================

export const HOME_SERVICE_STATUS = {
  PENDIENTE: { label: 'Pendiente', tone: 'amber', hint: 'Solicitud recibida' },
  EN_EVALUACION: { label: 'En evaluación', tone: 'violet', hint: 'Revisando la cocina y el precio' },
  CONFIRMADO: { label: 'Confirmado', tone: 'sky', hint: 'Servicio aceptado por el cliente' },
  ASIGNADO: { label: 'Asignado', tone: 'blue', hint: 'Trabajador designado' },
  EN_CAMINO: { label: 'En camino', tone: 'purple', hint: 'El trabajador va al domicilio' },
  EN_PROCESO: { label: 'En proceso', tone: 'orange', hint: 'Limpieza en ejecución' },
  FINALIZADO: { label: 'Finalizado', tone: 'green', hint: 'Servicio completado' },
  CANCELADO: { label: 'Cancelado', tone: 'red', hint: 'Servicio cancelado' }
};

export const HOME_SERVICE_STATUS_ORDER = ['PENDIENTE', 'EN_EVALUACION', 'CONFIRMADO', 'ASIGNADO', 'EN_CAMINO', 'EN_PROCESO', 'FINALIZADO', 'CANCELADO'];

/** Pasos que ve el cliente (línea de tiempo) con la fecha de cada uno */
export const CUSTOMER_STEPS = [
  { status: 'PENDIENTE', label: 'Solicitud recibida', at: 'created_at' },
  { status: 'EN_EVALUACION', label: 'En evaluación', at: null },
  { status: 'CONFIRMADO', label: 'Confirmado', at: 'confirmed_at' },
  { status: 'ASIGNADO', label: 'Trabajador asignado', at: 'assigned_at' },
  { status: 'EN_CAMINO', label: 'En camino', at: 'on_the_way_at' },
  { status: 'EN_PROCESO', label: 'Servicio iniciado', at: 'started_at' },
  { status: 'FINALIZADO', label: 'Finalizado', at: 'finished_at' }
];

export const SERVICE_PAYMENT_METHODS = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'YAPE', label: 'Yape' },
  { value: 'PLIN', label: 'Plin' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' }
];

export const PAYMENT_METHOD_LABEL = Object.fromEntries(SERVICE_PAYMENT_METHODS.map((m) => [m.value, m.label]));

export const PAYMENT_STATUS = {
  PAGADO: { label: 'Pagado', tone: 'green' },
  PARCIAL: { label: 'Pago parcial', tone: 'amber' },
  PENDIENTE: { label: 'Por cobrar', tone: 'red' },
  SIN_PRECIO: { label: 'Por cotizar', tone: 'gray' }
};

export const CANCEL_REASONS_CUSTOMER = [
  'Ya no necesito el servicio',
  'Quiero cambiar la fecha',
  'El precio no me conviene',
  'Lo resolví por mi cuenta'
];

export const statusLabel = (status) => HOME_SERVICE_STATUS[status]?.label || status;
export const statusTone = (status) => HOME_SERVICE_STATUS[status]?.tone || 'gray';

export const formatSoles = (value) => `S/ ${Number(value || 0).toFixed(2)}`;

/** "2026-12-15" → "15/12/2026" (sin desfase de zona horaria) */
export const formatDay = (value) => (value ? String(value).slice(0, 10).split('-').reverse().join('/') : '—');

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** "2026-12-15" → "Mar 15/12" */
export const formatDayShort = (value) => {
  if (!value) return '—';
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return `${date.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${date.toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
};

/** Hora "09:30" → "9:30 a. m." */
export const formatClock = (value) => {
  if (!value) return '';
  const [h, m] = String(value).split(':').map(Number);
  const suffix = h >= 12 ? 'p. m.' : 'a. m.';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
};

/** Solo el nombre del horario: "Mañana (8:00 a. m. – 12:00 m.)" → "Mañana" */
export const slotShort = (label) => (label ? String(label).split(' (')[0] : '');

/** Fecha y horario programados (o los deseados por el cliente si aún no se programa) */
export const serviceWhen = (request) => {
  if (request?.scheduled_date) {
    const time = request.scheduled_time ? ` · ${formatClock(request.scheduled_time)}` : '';
    return `${formatDay(request.scheduled_date)} · ${slotShort(request.scheduled_slot_label)}${time}`;
  }
  if (request?.preferred_date) return `${formatDay(request.preferred_date)} · ${slotShort(request.preferred_slot_label)}`;
  return '—';
};

export const kitchenText = (request) =>
  request?.kitchen_type_other ? `${request.kitchen_type_label}: ${request.kitchen_type_other}` : (request?.kitchen_type_label || '—');

export const fullAddress = (request) => [request?.address, request?.district].filter(Boolean).join(' - ');

/** Enlace a WhatsApp con el número peruano normalizado */
export const whatsappLink = (phone, text = '') => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return null;
  const number = digits.length === 9 ? `51${digits}` : digits;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
};

export const telLink = (phone) => {
  const digits = String(phone || '').replace(/[^\d+]/g, '');
  return digits ? `tel:${digits}` : null;
};

export const mapsLink = (request) => {
  if (request?.latitude && request?.longitude) return `https://www.google.com/maps/search/?api=1&query=${request.latitude},${request.longitude}`;
  const address = fullAddress(request);
  return address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null;
};

/** Fecha de hoy en Lima (YYYY-MM-DD) */
export const limaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
