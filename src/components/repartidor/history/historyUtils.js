import { PAYMENT_METHOD_LABELS, ORDER_ORIGIN_CONFIG } from '../../../utils/orderLabels';
import { isUnitProductType } from '../../../utils/constants';

/**
 * Utilidades del Historial de Pedidos del repartidor (solo lectura).
 * Los datos vienen de GET /api/repartidor/delivery-history (columnas en lista blanca).
 */

export const HISTORY_SCOPES = {
  mine: { label: 'Mis entregas', hint: 'Propias' },
  all: { label: 'Todas las entregas', hint: 'Todos los repartidores' }
};

export const HISTORY_STATUS_CONFIG = {
  ENTREGADO: { label: 'Entregado', className: 'delivered', icon: 'check' },
  EN_CAMINO: { label: 'En camino', className: 'onway', icon: 'truck' },
  ASIGNADO: { label: 'Asignado', className: 'assigned', icon: 'clock' },
  CANCELADO: { label: 'Cancelado', className: 'cancelled', icon: 'close' }
};

export const getHistoryStatus = (status) =>
  HISTORY_STATUS_CONFIG[status] || { label: status || '-', className: 'assigned', icon: 'clock' };

export const STATUS_FILTER_OPTIONS = [
  { value: 'ENTREGADO', label: 'Entregado' },
  { value: 'EN_CAMINO', label: 'En camino' },
  { value: 'ASIGNADO', label: 'Asignado' },
  { value: 'CANCELADO', label: 'Cancelado' }
];

export const PAYMENT_FILTER_OPTIONS = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'YAPE', label: 'Yape' },
  { value: 'PLIN', label: 'Plin' },
  { value: 'TRANSFERENCIA', label: 'Transferencia' },
  { value: 'CREDITO', label: 'Crédito' },
  { value: 'VALE_FISE', label: 'Vale FISE' },
  { value: 'MIXTO', label: 'Mixto' }
];

export const ORIGIN_FILTER_OPTIONS = ['CLIENTE', 'BASE', 'GERENCIA', 'REPARTIDOR'].map((value) => ({
  value,
  label: `${ORDER_ORIGIN_CONFIG[value].label} · ${ORDER_ORIGIN_CONFIG[value].channel}`
}));

export const EMPTY_HISTORY_FILTERS = {
  date_from: '',
  date_to: '',
  order_status: '',
  payment_method: '',
  origin: '',
  product_id: '',
  deliverer_id: ''
};

export const formatMoney = (value) => `S/ ${(Number(value) || 0).toFixed(2)}`;

const limaParts = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value || '00';
  return {
    date: `${get('day')}/${get('month')}/${get('year')}`,
    time: `${get('hour')}:${get('minute')}:${get('second')}`
  };
};

/** { date: 'DD/MM/AAAA', time: 'HH:MM:SS' } en hora de Lima */
export const formatLimaDateTime = (value) => (value ? limaParts(value) : null);

/** Fecha que se muestra en la tarjeta: la entrega si ya se entregó; si no, la última atención */
export const getHistoryDate = (order) =>
  order.order_status === 'ENTREGADO' && order.delivery_datetime
    ? order.delivery_datetime
    : order.activity_at || order.order_datetime;

const paymentLabel = (method) => PAYMENT_METHOD_LABELS[method] || method || '—';

/** Forma de pago sin montos: "Efectivo", "Efectivo + Yape" (mixto) o "Pendiente" */
export const getHistoryPaymentLabel = (order) => {
  const methods = Array.isArray(order.payment_methods) ? order.payment_methods : [];
  if (order.payment_method === 'MIXTO' && methods.length > 1) {
    return methods.map(paymentLabel).join(' + ');
  }
  return paymentLabel(order.payment_method || 'PENDIENTE');
};

/** Ícono (UiIcon) para la forma de pago */
export const getPaymentIcon = (method) => {
  switch (method) {
    case 'EFECTIVO': return 'cash';
    case 'YAPE':
    case 'PLIN': return 'smartphone';
    case 'TRANSFERENCIA': return 'creditCard';
    case 'CREDITO': return 'receipt';
    case 'VALE_FISE':
    case 'FISE': return 'fileText';
    case 'MIXTO': return 'wallet';
    default: return 'clock';
  }
};

/** Vacíos a recoger de un pedido aún no entregado (intercambio sin envase) */
export const getExpectedEmpties = (order) =>
  (order.details || [])
    .filter((d) => d.is_exchange && !d.includes_container && !isUnitProductType(d.product_type))
    .reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
