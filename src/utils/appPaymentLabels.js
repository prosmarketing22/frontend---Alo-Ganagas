/**
 * Etiquetas compartidas de los pagos desde la App del cliente.
 * Los tonos corresponden a <StatusBadge tone="..." /> (components/ui).
 */

export const APP_PAYMENT_STATUS = {
  PENDIENTE: {
    label: 'Pendiente',
    tone: 'gray',
    icon: 'clock',
    short: 'Pago pendiente',
    help: 'El cliente eligió pagar desde la App pero aún no envía su comprobante.'
  },
  EN_VERIFICACION: {
    label: 'En verificación',
    tone: 'amber',
    icon: 'search',
    short: 'Pago en verificación',
    help: 'El cliente envió su pago. Gerencia debe verificar que el dinero ingresó.'
  },
  PAGADO: {
    label: 'Pagado',
    tone: 'green',
    icon: 'checkCircle',
    short: 'Pagado en App',
    help: 'Gerencia verificó el ingreso del dinero.'
  },
  OBSERVADO: {
    label: 'Observado',
    tone: 'red',
    icon: 'alert',
    short: 'Pago observado',
    help: 'Gerencia encontró un problema; el cliente debe corregirlo.'
  },
  ANULADO: {
    label: 'Anulado',
    tone: 'gray',
    icon: 'ban',
    short: 'Pago anulado',
    help: 'El pago se descartó.'
  }
};

export const getAppPaymentStatus = (status) =>
  APP_PAYMENT_STATUS[status] || { label: status || '-', tone: 'gray', icon: 'infoOutline', short: status || '-' };

export const APP_PAYMENT_STATUS_OPTIONS = [
  { value: 'POR_ATENDER', label: 'Por atender (verificación + observados)' },
  ...['EN_VERIFICACION', 'PENDIENTE', 'PAGADO', 'OBSERVADO', 'ANULADO']
    .map(value => ({ value, label: APP_PAYMENT_STATUS[value].label }))
];

export const APP_PAYMENT_METHODS = {
  YAPE: { label: 'Yape', short: 'Yape' },
  PLIN: { label: 'Plin', short: 'Plin' },
  TRANSFERENCIA: { label: 'Transferencia bancaria', short: 'Transferencia' },
  VALE_FISE: { label: 'Vale FISE', short: 'Vale FISE' }
};

export const appPaymentMethodLabel = (method) => APP_PAYMENT_METHODS[method]?.label || method || '-';

export const APP_PAYMENT_METHOD_OPTIONS = ['YAPE', 'PLIN', 'TRANSFERENCIA']
  .map(value => ({ value, label: APP_PAYMENT_METHODS[value].label }));

/** Acciones del historial de un pago */
export const APP_PAYMENT_EVENT_LABELS = {
  CREADO: 'Inició el pago',
  METODO: 'Cambió el método',
  ENVIADO: 'Envió el pago',
  REENVIADO: 'Corrigió y reenvió',
  CONFIRMADO: 'Pago confirmado',
  OBSERVADO: 'Pago observado',
  ANULADO: 'Pago anulado',
  APLICADO: 'Aplicado a la entrega'
};

export const ACCOUNT_TYPE_LABELS = {
  AHORROS: 'Ahorros',
  CORRIENTE: 'Corriente'
};

/** ¿El repartidor debe cobrar este pedido? (false si ya está pagado en la App) */
export const isPaidInApp = (order) => order?.app_payment?.status === 'PAGADO';
export const isAppPaymentInReview = (order) => order?.app_payment?.status === 'EN_VERIFICACION';

/**
 * Regla de despacho: mientras el pago desde la App esté "En verificación" no se asigna
 * repartidor (ni el repartidor puede tomar el pedido). Gerencia lo confirma u observa primero.
 */
export const blocksDelivererAssignment = (order) => isAppPaymentInReview(order);

export const APP_PAYMENT_ASSIGN_BLOCK = 'El pago desde la App está en verificación: verifícalo antes de asignar un repartidor.';

/** Qué sigue con el pedido según el estado de su pago desde la App (Gerencia / Base) */
export const appPaymentNextStep = (order, { canVerify = false } = {}) => {
  const payment = order?.app_payment;
  if (!payment || ['ENTREGADO', 'CANCELADO'].includes(order.order_status)) return null;
  const assigned = ['ASIGNADO', 'EN_CAMINO'].includes(order.order_status);
  switch (payment.status) {
    case 'EN_VERIFICACION':
      if (!canVerify) {
        return { tone: 'warning', text: assigned
          ? 'Gerencia debe verificar este pago: el repartidor no podrá entregar hasta que lo confirme u observe.'
          : 'Gerencia debe verificar este pago antes de asignar un repartidor.' };
      }
      return { tone: 'warning', text: assigned
        ? 'Verifica el pago: el repartidor no podrá entregar hasta que lo confirmes (si el dinero llegó) u observes (si hay un problema).'
        : 'Verifica que el dinero ingresó a la cuenta de Aló Ganagas antes de asignar un repartidor: confírmalo si llegó u obsérvalo si hay un problema.' };
    case 'PAGADO':
      return { tone: 'success', text: assigned
        ? 'Pago confirmado: el repartidor no cobrará al entregar.'
        : 'Pago confirmado. Ya puedes asignar el repartidor: no cobrará al entregar.' };
    case 'OBSERVADO':
      return { tone: 'danger', text: 'Le pedimos al cliente que corrija su pago. Puedes continuar con el pedido: si no lo corrige, el repartidor cobrará al entregar; si lo reenvía, habrá que verificarlo antes de la entrega.' };
    case 'PENDIENTE':
      return { tone: 'neutral', text: 'El cliente aún no envía su comprobante. Si no lo envía, el repartidor cobrará al entregar.' };
    default:
      return null;
  }
};
