/**
 * Etiquetas y tonos compartidos del reporte de utilidad (bonos Ganagas, costos, productos).
 * Los tonos corresponden a <StatusBadge tone="..." /> (components/ui).
 */

export const PRODUCT_TYPE_CONFIG = {
  BALON_GAS: { label: 'Balones de gas', tone: 'blue' },
  BIDON_AGUA: { label: 'Bidones de agua', tone: 'sky' },
  ACCESORIO: { label: 'Accesorios', tone: 'purple' },
  LIMPIEZA_HOGAR: { label: 'Limpieza del hogar', tone: 'amber' }
};

export const PRODUCT_TYPE_OPTIONS = Object.entries(PRODUCT_TYPE_CONFIG)
  .map(([value, { label }]) => ({ value, label }));

export const getProductTypeConfig = (type) =>
  PRODUCT_TYPE_CONFIG[type] || { label: type || '-', tone: 'gray' };

/** Tipo de costo de una categoría de gasto de caja */
export const COST_TYPE_CONFIG = {
  VARIABLE: {
    label: 'Costo variable',
    short: 'Variable',
    tone: 'amber',
    description: 'Asociado a la venta / reparto (p. ej. combustible)'
  },
  OPERATIVO: {
    label: 'Gasto operativo',
    short: 'Operativo',
    tone: 'teal',
    description: 'Gasto general de operación (mantenimiento, viáticos, etc.)'
  }
};

export const COST_TYPE_OPTIONS = Object.entries(COST_TYPE_CONFIG)
  .map(([value, { label }]) => ({ value, label }));

export const getCostTypeConfig = (type) => COST_TYPE_CONFIG[type] || COST_TYPE_CONFIG.OPERATIVO;

/** Origen de la recompensa Ganagas */
export const REWARD_ORIGIN_CONFIG = {
  COMPRA_PROPIA: { label: 'Compra propia', tone: 'blue' },
  REFERIDO: { label: 'Referido', tone: 'violet' },
  FIDELIDAD: { label: 'Fidelidad', tone: 'green' },
  PROMOCIONAL: { label: 'Promocional', tone: 'amber' },
  AJUSTE: { label: 'Ajuste u otro', tone: 'gray' }
};

export const getRewardOriginConfig = (origin) =>
  REWARD_ORIGIN_CONFIG[origin] || { label: origin || '-', tone: 'gray' };

/** Orígenes que Gerencia puede asignar a un ajuste manual de saldo */
export const MANUAL_REWARD_ORIGIN_OPTIONS = [
  { value: 'AJUSTE', label: 'Ajuste / corrección' },
  { value: 'PROMOCIONAL', label: 'Bono promocional' },
  { value: 'FIDELIDAD', label: 'Bono por fidelidad' }
];

/** Naturaleza contable del movimiento de billetera */
export const WALLET_KIND_CONFIG = {
  BONO: { label: 'Bono otorgado', tone: 'purple' },
  USO: { label: 'Canje (uso de saldo)', tone: 'sky' },
  REINTEGRO: { label: 'Reintegro', tone: 'gray' }
};

/** Estados de pedido del filtro del reporte (solo ENTREGADO es venta reconocida) */
export const PROFIT_ORDER_STATUS_OPTIONS = [
  { value: 'ENTREGADO', label: 'Entregados (ventas)' },
  { value: 'CANCELADO', label: 'Cancelados' },
  { value: 'DELETED', label: 'Eliminados' },
  { value: 'EN_CAMINO', label: 'En camino' },
  { value: 'ASIGNADO', label: 'Asignados' },
  { value: 'CONFIRMADO', label: 'Confirmados' },
  { value: 'PENDIENTE', label: 'Pendientes' }
];

/** Orden del detalle de ventas */
export const PROFIT_ORDER_SORT_OPTIONS = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'profit_desc', label: 'Mayor utilidad' },
  { value: 'profit_asc', label: 'Menor utilidad' },
  { value: 'margin_asc', label: 'Menor margen' },
  { value: 'margin_desc', label: 'Mayor margen' },
  { value: 'sales_desc', label: 'Mayor venta' }
];

/** "29.7%" · null -> "No disponible" */
export const formatMargin = (value, emptyText = 'No disponible') =>
  value === null || value === undefined ? emptyText : `${Number(value).toFixed(1)}%`;

/**
 * Tono del margen: negativo = rojo, reducido (< umbral) = ámbar, sano = verde.
 * El umbral es solo visual (resaltado de operaciones con margen bajo).
 */
export const getMarginTone = (margin, lowThreshold = 10) => {
  if (margin === null || margin === undefined) return 'muted';
  if (margin < 0) return 'negative';
  if (margin < lowThreshold) return 'low';
  return 'positive';
};

/** Clase de signo para montos de utilidad */
export const getAmountTone = (value) => {
  const n = Number(value) || 0;
  if (n < 0) return 'negative';
  if (n > 0) return 'positive';
  return 'muted';
};
