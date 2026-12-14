// ============================================================
// PERFIL COMERCIAL DEL CLIENTE - constantes y formatos compartidos
// (gestión de clientes, vista 360, créditos y reportes)
// ============================================================

export const PAYMENT_BEHAVIORS = {
  PUNTUAL: {
    value: 'PUNTUAL',
    label: 'Pago Puntual',
    shortLabel: 'Puntual',
    description: 'Cliente que normalmente cumple sus pagos en la fecha acordada.',
    tone: 'success'
  },
  DEMORA: {
    value: 'DEMORA',
    label: 'Pago con Demora',
    shortLabel: 'Con demora',
    description: 'Cliente que generalmente paga, pero suele presentar retrasos.',
    tone: 'warning'
  },
  RIESGO: {
    value: 'RIESGO',
    label: 'Riesgo de Cobranza',
    shortLabel: 'Riesgo',
    description: 'Cliente que presenta dificultades frecuentes para cumplir sus pagos o mantiene deudas pendientes.',
    tone: 'danger'
  }
};

export const PAYMENT_BEHAVIOR_OPTIONS = ['PUNTUAL', 'DEMORA', 'RIESGO'].map((key) => PAYMENT_BEHAVIORS[key]);

export const DEFAULT_PAYMENT_BEHAVIOR = 'PUNTUAL';
export const DEFAULT_CREDIT_DAYS = 15;
export const MAX_CREDIT_DAYS = 365;

/** Solo Gerencia califica el comportamiento de pago; Base y Repartidor lo ven. */
export const canEditPaymentBehavior = (role) => role === 'GERENTE';

export const PAYMENT_CONDITIONS = {
  CREDITO: { value: 'CREDITO', label: 'Crédito' },
  CONTADO: { value: 'CONTADO', label: 'Contado' }
};

/** Un cliente es "a crédito" si tiene un límite de crédito configurado. */
export const getPaymentCondition = (creditLimit) =>
  (parseFloat(creditLimit) || 0) > 0 ? 'CREDITO' : 'CONTADO';

export const ROLE_LABELS = {
  GERENTE: 'Gerencia',
  BASE: 'Base',
  REPARTIDOR: 'Repartidor',
  CLIENTE: 'Cliente'
};

export const SELF_REGISTRATION_LABEL = 'Auto-registro (app del cliente)';

/** "María López – Base" o "Auto-registro (app del cliente)" */
export const describeRegistrar = (name, role) =>
  name ? `${name} – ${ROLE_LABELS[role] || role || 'Usuario'}` : SELF_REGISTRATION_LABEL;

export const HISTORY_ACTIONS = {
  CREACION: { label: 'Registro del cliente', icon: '🆕', tone: 'info' },
  EDICION: { label: 'Edición de datos', icon: '✏️', tone: 'neutral' },
  ACTIVACION: { label: 'Cliente activado', icon: '✅', tone: 'success' },
  INACTIVACION: { label: 'Cliente inactivado', icon: '⏸️', tone: 'warning' },
  ELIMINACION: { label: 'Cliente eliminado', icon: '🗑️', tone: 'danger' },
  COMPORTAMIENTO_PAGO: { label: 'Calificación de pago', icon: '⭐', tone: 'warning' },
  PRECIO_ESPECIAL: { label: 'Precio especial', icon: '🏷️', tone: 'info' },
  BALONES_COCINA: { label: 'Balones que usa', icon: '🔥', tone: 'info' },
  ACCESO_APP: { label: 'Acceso a la App', icon: '📲', tone: 'info' }
};

export const HISTORY_SOURCES = {
  CLIENTES: 'Gestión de clientes',
  CREDITOS: 'Créditos',
  COBRO: 'Registro de pago',
  PORTAL: 'App del cliente',
  SISTEMA: 'Sistema'
};

export const BONUS_TYPE_LABELS = {
  BONO_ARRANQUE: 'Bono por compra',
  BONO_REFERIDO: 'Bono por referido',
  BONO_10_REFERIDOS: 'Bono 10 referidos',
  BONO_MANTENIMIENTO: 'Bono de mantenimiento',
  BONO_LEALTAD: 'Bono de lealtad',
  USO_SALDO: 'Saldo usado en compra',
  AJUSTE_MANUAL: 'Ajuste manual'
};

export const ORDER_STATUS_LABELS = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  ASIGNADO: 'Asignado',
  EN_CAMINO: 'En camino',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado'
};

export const PAYMENT_METHOD_LABELS = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia',
  CREDITO: 'Crédito',
  VALE_FISE: 'Vale FISE',
  FISE: 'FISE',
  MIXTO: 'Mixto',
  PENDIENTE: 'Pendiente',
  SIN_METODO: 'Sin método'
};

export const CUSTOMER_TYPE_LABELS = {
  PERSONA_NATURAL: 'Persona',
  NEGOCIO: 'Negocio'
};

export const LOYALTY_LABELS = { BRONCE: 'Bronce', PLATA: 'Plata', ORO: 'Oro' };

// ------------------------------------------------------------
// Formatos (fechas en hora de Lima)
// ------------------------------------------------------------

const LIMA_TZ = 'America/Lima';

export const formatCurrency = (value) =>
  `S/ ${(parseFloat(value) || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatNumber = (value, decimals = 0) =>
  (parseFloat(value) || 0).toLocaleString('es-PE', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

const dateFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA_TZ, day: '2-digit', month: '2-digit', year: 'numeric'
});
const timeFormatter = new Intl.DateTimeFormat('es-PE', {
  timeZone: LIMA_TZ, hour: '2-digit', minute: '2-digit', hour12: true
});

/** Fecha (dd/mm/aaaa) de un instante */
export const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : '—');

/** Hora (hh:mm a. m.) de un instante */
export const formatTime = (value) => (value ? timeFormatter.format(new Date(value)) : '—');

export const formatDateTime = (value) => (value ? `${formatDate(value)} ${formatTime(value)}` : '—');

/** Fecha calendario "YYYY-MM-DD" → dd/mm/aaaa (sin conversión de zona) */
export const formatDay = (dateStr) => {
  if (!dateStr) return '—';
  const [y, m, d] = String(dateStr).split('T')[0].split('-');
  return `${d}/${m}/${y}`;
};

/** Día de hoy en Lima "YYYY-MM-DD" */
export const todayLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: LIMA_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
