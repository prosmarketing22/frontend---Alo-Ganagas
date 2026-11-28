/**
 * Etiquetas y tonos compartidos de pedidos: estados, formas de pago y tipo de venta.
 * Los tonos corresponden a las variantes de <StatusBadge tone="..." /> (components/ui).
 */

export const ORDER_STATUS_CONFIG = {
  PENDIENTE: { label: 'Pendiente', tone: 'amber' },
  CONFIRMADO: { label: 'Confirmado', tone: 'sky' },
  ASIGNADO: { label: 'Asignado', tone: 'violet' },
  EN_CAMINO: { label: 'En camino', tone: 'blue' },
  ENTREGADO: { label: 'Entregado', tone: 'green' },
  CANCELADO: { label: 'Cancelado', tone: 'red' }
};

export const ORDER_STATUS_OPTIONS = Object.entries(ORDER_STATUS_CONFIG)
  .map(([value, { label }]) => ({ value, label }));

export const getOrderStatusConfig = (status) =>
  ORDER_STATUS_CONFIG[status] || { label: status || '-', tone: 'gray' };

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Pagados' },
  { value: 'pending', label: 'Pendientes' }
];

export const PAYMENT_METHOD_LABELS = {
  PENDIENTE: 'Pendiente',
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia',
  CREDITO: 'Crédito',
  FISE: 'FISE',
  VALE_FISE: 'Vale FISE',
  MIXTO: 'Mixto'
};

/**
 * Método de pago real del pedido. `payment_method` guarda lo elegido al crear el
 * pedido (suele quedar en PENDIENTE); lo cobrado al entregar está en
 * `actual_payment_method`. Un pedido a crédito sin método definido es CREDITO.
 */
export const getEffectivePaymentMethod = (order) => {
  const method = order.actual_payment_method || order.payment_method;
  if (order.is_credit && (!method || method === 'PENDIENTE')) return 'CREDITO';
  return method;
};

/** Detalle de un pago mixto: "Efectivo + Yape" */
export const getMixedPaymentDetail = (order) => {
  if (!order.mixed_payment_details) return null;
  try {
    const details = typeof order.mixed_payment_details === 'string'
      ? JSON.parse(order.mixed_payment_details)
      : order.mixed_payment_details;
    if (!Array.isArray(details) || details.length === 0) return null;
    return details.map(d => PAYMENT_METHOD_LABELS[d.method] || d.method).join(' + ');
  } catch {
    return null;
  }
};

/**
 * Tipo de venta por línea de pedido (balones de gas y bidones/botellones de agua):
 *  - COMPLETO: vendido con el envase (balón / botellón completo)
 *  - RECARGA:  solo recarga, con intercambio del envase vacío
 *  - NORMAL:   productos sin envase retornable (accesorios)
 */
export const SALE_TYPE_CONFIG = {
  COMPLETO: { label: 'Completo', description: 'Con balón / botellón completo', tone: 'violet' },
  RECARGA: { label: 'Recarga', description: 'Solo recarga / intercambio de envase', tone: 'sky' },
  NORMAL: { label: 'Normal', description: 'Producto sin envase retornable', tone: 'gray' }
};

export const SALE_TYPE_OPTIONS = [
  { value: 'COMPLETO', label: 'Completo (con balón / botellón)' },
  { value: 'RECARGA', label: 'Recarga / Intercambio' },
  { value: 'NORMAL', label: 'Normal (accesorios)' }
];

/**
 * Origen del pedido: quién lo registró (orders.user_id_register).
 * El backend devuelve `order_origin`, `created_by_name` y `created_at`.
 */
export const ORDER_ORIGIN_CONFIG = {
  CLIENTE: {
    label: 'Cliente',
    channel: 'App Móvil',
    tone: 'green',
    icon: 'smartphone',
    description: 'Pedido realizado por el propio cliente desde su aplicativo'
  },
  BASE: {
    label: 'Base',
    channel: 'Recepción',
    tone: 'blue',
    icon: 'headset',
    description: 'Registrado por Base al recibir la llamada del cliente'
  },
  GERENCIA: {
    label: 'Gerencia',
    channel: 'Sistema Web',
    tone: 'amber',
    icon: 'settings',
    description: 'Creado por Gerencia directamente desde el sistema web'
  },
  REPARTIDOR: {
    label: 'Repartidor',
    channel: 'App Reparto',
    tone: 'violet',
    icon: 'truck',
    description: 'Registrado por un repartidor'
  },
  DESCONOCIDO: {
    label: 'Sin dato',
    channel: 'Origen no registrado',
    tone: 'gray',
    icon: 'helpCircle',
    description: 'No se registró quién creó el pedido'
  }
};

export const getOrderOriginConfig = (origin) =>
  ORDER_ORIGIN_CONFIG[origin] || ORDER_ORIGIN_CONFIG.DESCONOCIDO;

export const getSaleTypeConfig = (type) =>
  SALE_TYPE_CONFIG[type] || { label: type || '-', description: '', tone: 'gray' };
