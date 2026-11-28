/**
 * Formateadores compartidos (moneda, cantidades y fechas) para un diseño uniforme.
 */

const currencyFormatter = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const quantityFormatter = new Intl.NumberFormat('es-PE', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

/** 1560 -> "S/ 1,560.00" */
export const formatCurrency = (value) => `S/ ${currencyFormatter.format(Number(value) || 0)}`;

/** 26 -> "26" · 2.5 -> "2.5" */
export const formatQuantity = (value) => quantityFormatter.format(Number(value) || 0);

/** "26 unidades" · "1 unidad" */
export const formatUnits = (value) => {
  const n = Number(value) || 0;
  return `${formatQuantity(n)} ${n === 1 ? 'unidad' : 'unidades'}`;
};

/** Pluraliza: pluralize(1, 'pedido') -> "1 pedido" · pluralize(8, 'pedido') -> "8 pedidos" */
export const pluralize = (count, singular, plural = `${singular}s`) =>
  `${formatQuantity(count)} ${Number(count) === 1 ? singular : plural}`;

/**
 * Convierte una fecha "YYYY-MM-DD" (sin hora) a Date local sin desfase de zona horaria.
 */
const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** -> "18/09/2026" */
export const formatDate = (value) => {
  const date = toDate(value);
  if (!date) return '-';
  return date.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

/** -> "10:30" */
export const formatTime = (value) => {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
};

/** -> "09:28 p. m." (formato de 12 horas) */
export const formatTime12 = (value) => {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: true });
};

/** "hace 20 días" · "hoy" · "ayer" */
export const formatDaysAgo = (days) => {
  if (days === null || days === undefined) return '';
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
};

/** "20 días" · "1 día" */
export const formatDays = (days) => {
  if (days === null || days === undefined) return '-';
  return `${days} ${days === 1 ? 'día' : 'días'}`;
};
