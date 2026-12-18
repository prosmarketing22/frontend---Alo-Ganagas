// ============================================================
// SERVICIOS A DOMICILIO - etiquetas y formatos compartidos
// (App del cliente, Gerencia/Base y App del repartidor)
//   · Mantenimiento y Reparación de cocina (MR-00001)
//   · Lavado de Cocina (LC-00001)
// ============================================================

export const SERVICE_KINDS = {
  MANTENIMIENTO_REPARACION: {
    label: 'Mantenimiento y Reparación',
    short: 'Mantenimiento',
    noun: 'mantenimiento y reparación de cocina',
    icon: 'build',
    tone: 'teal'
  },
  LAVADO_COCINA: {
    label: 'Lavado de Cocina',
    short: 'Lavado',
    noun: 'lavado de cocina',
    icon: 'cleaning_services',
    tone: 'sky'
  }
};
export const SERVICE_KIND_CODES = Object.keys(SERVICE_KINDS);
export const kindLabel = (kind) => SERVICE_KINDS[kind]?.label || 'Servicio';
export const kindShort = (kind) => SERVICE_KINDS[kind]?.short || 'Servicio';
export const kindIcon = (kind) => SERVICE_KINDS[kind]?.icon || 'home_repair_service';
export const kindTone = (kind) => SERVICE_KINDS[kind]?.tone || 'gray';

export const HOME_SERVICE_STATUS = {
  PENDIENTE: { label: 'Pendiente', tone: 'amber', hint: 'Solicitud recibida' },
  EN_EVALUACION: { label: 'En evaluación', tone: 'violet', hint: 'Revisando el trabajo y el precio' },
  CONFIRMADO: { label: 'Confirmado', tone: 'sky', hint: 'Servicio coordinado con el cliente' },
  ASIGNADO: { label: 'Asignado', tone: 'blue', hint: 'Repartidor designado' },
  EN_CAMINO: { label: 'En camino', tone: 'purple', hint: 'El repartidor va al domicilio' },
  EN_DOMICILIO: { label: 'En el domicilio', tone: 'indigo', hint: 'El repartidor llegó al domicilio' },
  EN_PROCESO: { label: 'En proceso', tone: 'orange', hint: 'Servicio en ejecución' },
  FINALIZADO: { label: 'Finalizado', tone: 'green', hint: 'Servicio completado' },
  CANCELADO: { label: 'Cancelado', tone: 'red', hint: 'Servicio cancelado' }
};

export const HOME_SERVICE_STATUS_ORDER = ['PENDIENTE', 'EN_EVALUACION', 'CONFIRMADO', 'ASIGNADO', 'EN_CAMINO', 'EN_DOMICILIO', 'EN_PROCESO', 'FINALIZADO', 'CANCELADO'];

/** Pasos que ve el cliente (línea de tiempo) con la fecha de cada uno */
export const CUSTOMER_STEPS = [
  { status: 'PENDIENTE', label: 'Solicitud recibida', at: 'created_at' },
  { status: 'EN_EVALUACION', label: 'En evaluación', at: null },
  { status: 'CONFIRMADO', label: 'Confirmado', at: 'confirmed_at' },
  { status: 'ASIGNADO', label: 'Técnico asignado', at: 'assigned_at' },
  { status: 'EN_CAMINO', label: 'En camino', at: 'on_the_way_at' },
  { status: 'EN_DOMICILIO', label: 'Llegó a tu domicilio', at: 'arrived_at' },
  { status: 'EN_PROCESO', label: 'Servicio iniciado', at: 'started_at' },
  { status: 'FINALIZADO', label: 'Finalizado', at: 'finished_at' }
];

/** Pasos de atención del repartidor (marcas de tiempo de cada cambio) */
export const WORKER_STEPS = [
  { key: 'assigned', label: 'Asignado', at: 'assigned_at' },
  { key: 'confirm', label: 'Atención confirmada', at: 'attention_confirmed_at' },
  { key: 'way', label: 'En camino', at: 'on_the_way_at' },
  { key: 'arrived', label: 'Llegó al domicilio', at: 'arrived_at' },
  { key: 'started', label: 'Servicio iniciado', at: 'started_at' },
  { key: 'finished', label: 'Finalizado', at: 'finished_at' }
];

export const APPROVAL_STATUS = {
  PENDIENTE: { label: 'Esperando aprobación', tone: 'amber' },
  APROBADO: { label: 'Aprobado', tone: 'green' },
  RECHAZADO: { label: 'Rechazado', tone: 'red' }
};

export const ITEM_SOURCE_LABEL = { INVENTARIO: 'Del inventario', EXTERNO: 'Comprado afuera' };

export const WORKER_NOW_STATUS = {
  DISPONIBLE: { label: 'Disponible', tone: 'green' },
  EN_SERVICIO: { label: 'En un servicio', tone: 'orange' },
  EN_REPARTO: { label: 'En reparto', tone: 'purple' }
};

export const SLOT_STATUS = {
  LIBRE: { label: 'Libre en ese horario', tone: 'green' },
  POSIBLE_CRUCE: { label: 'Revisar: trabajo sin hora', tone: 'amber' },
  OCUPADO: { label: 'Ocupado en ese horario', tone: 'red' }
};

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

/** Qué se hará: tipo de mantenimiento o tipo de limpieza */
export const workText = (request) => {
  if (!request) return '—';
  if (request.service_kind === 'MANTENIMIENTO_REPARACION') return request.work_type_label || 'Mantenimiento y reparación';
  return request.cleaning_type_label || 'Lavado de cocina';
};

/** Línea corta para listas: "Lavado profundo · Cocina de 4 hornillas" */
export const serviceSummary = (request) => {
  if (!request) return '';
  const kitchen = request.kitchen_type_label ? kitchenText(request) : '';
  return [workText(request), kitchen].filter(Boolean).join(' · ');
};

/** "150" minutos → "2 h 30 min" */
export const formatDuration = (minutes) => {
  const n = Number(minutes);
  if (!Number.isFinite(n) || n <= 0) return '';
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
};

/** Mensaje amigable de un error de la API (con cruces de horario si los hay) */
export const apiErrorMessage = (error, fallback = 'No se pudo completar la operación') =>
  error?.response?.data?.message || error?.data?.message || error?.message || fallback;

export const apiErrorCode = (error) => error?.response?.data?.code || error?.data?.code || error?.code || null;

export const apiErrorDetails = (error) => error?.response?.data?.details || error?.data?.details || error?.details || null;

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
