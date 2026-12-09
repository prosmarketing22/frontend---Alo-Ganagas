// Utilidades del Ajuste Manual de Precios Especiales por grupos

export const MAX_PRICE = 10000;
export const MIN_GROUP = 10;
export const MAX_GROUP = 5000;
export const GROUP_SIZES = [100, 200, 300, 500, 1000];
export const PAGE_SIZES = [25, 50, 100];

export const count = (value) => (Number(value) || 0).toLocaleString('en-US');

export const money = (value) =>
  `S/ ${(Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Precio guardado → texto del input ("56.00"); sin precio especial → "" */
export const priceToInput = (price) => (price === null || price === undefined ? '' : Number(price).toFixed(2));

/**
 * Interpreta lo que escribe Gerencia en una celda.
 * @returns {{ empty: boolean, value: number|null, error: string|null }}
 */
export const parsePriceInput = (text) => {
  const raw = String(text ?? '').trim().replace(',', '.');
  if (raw === '') return { empty: true, value: null, error: null };
  if (!/^\d{0,5}(\.\d{0,2})?$/.test(raw) || raw === '.') {
    return { empty: false, value: null, error: 'Precio inválido (usa hasta 2 decimales)' };
  }
  const value = Math.round(Number(raw) * 100) / 100;
  if (!(value > 0)) return { empty: false, value: null, error: 'Debe ser mayor a S/ 0.00' };
  if (value > MAX_PRICE) return { empty: false, value: null, error: `No puede superar ${money(MAX_PRICE)}` };
  return { empty: false, value, error: null };
};

export const sameNumber = (a, b) => (a === null || a === undefined ? b === null || b === undefined : b !== null && b !== undefined && Number(a) === Number(b));

export const groupRangeLabel = (group) =>
  (group && group.total > 0 ? `${count(group.from)} – ${count(group.to)}` : '—');

export const percentOf = (part, total) => (total > 0 ? Math.round((part / total) * 1000) / 10 : 0);

export const formatPercent = (value) => `${Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 1 })}%`;

/** Divide una lista en tandas (el backend acepta 200 clientes por guardado) */
export const chunk = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
};
