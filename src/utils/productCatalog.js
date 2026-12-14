/**
 * Catálogo visual de productos (Gestión de Productos → Catálogo de Productos).
 * Configuración única de categorías, presentación, stock, búsqueda y orden,
 * compartida por Gerencia (administra) y Base / Recepción (solo lectura).
 */
import { matchesSearch } from './textSearch';
import { formatCurrency, formatDate, formatTime12 } from './formatters';
import { PRODUCT_TYPES, isUnitProductType } from './constants';

/**
 * Categorías del catálogo = products.product_type.
 * LIMPIEZA_HOGAR la crea el módulo "Limpieza del hogar" (se comporta como ACCESORIO).
 * tone: tono del UI kit (--ui-tone-*) usado en insignias y pestañas.
 */
export const CATALOG_CATEGORIES = [
  { value: PRODUCT_TYPES.BALON_GAS, label: 'Gas GLP', badge: 'Gas GLP', tone: 'green' },
  { value: PRODUCT_TYPES.BIDON_AGUA, label: 'Bidones de Agua', badge: 'Bidón Agua', tone: 'blue' },
  { value: PRODUCT_TYPES.ACCESORIO, label: 'Accesorios de Cocina', badge: 'Accesorio', tone: 'purple' },
  { value: PRODUCT_TYPES.LIMPIEZA_HOGAR, label: 'Limpieza del Hogar', badge: 'Limpieza', tone: 'orange' }
];

const CATEGORY_BY_TYPE = Object.fromEntries(CATALOG_CATEGORIES.map((c) => [c.value, c]));

export const getCatalogCategory = (type) =>
  CATEGORY_BY_TYPE[type] || { value: type, label: type || 'Sin categoría', badge: type || 'Otro', tone: 'gray' };

/** Gas y agua llevan envase retornable; accesorios y limpieza se venden por unidad de medida */
export const isContainerType = (type) => !isUnitProductType(type);

export const BALLOON_TYPE_LABELS = { NORMAL: 'Normal', PREMIUM: 'Premium' };

export const toNumber = (value) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : 0;
};

/** 12 → "12", 12.5 → "12.50" */
export const formatQty = (value) => {
  const n = toNumber(value);
  return n % 1 === 0 ? n.toFixed(0) : n.toFixed(2);
};

export const formatPrice = (value) => formatCurrency(toNumber(value));

/** "10 kg · Normal", "20 litros" o "Por unidad" */
export const getPresentation = (product) => {
  if (!product) return '';
  const capacity = toNumber(product.capacity);
  if (product.product_type === 'BALON_GAS') {
    return [capacity ? `${formatQty(capacity)} kg` : null, BALLOON_TYPE_LABELS[product.balloon_type]]
      .filter(Boolean)
      .join(' · ');
  }
  if (product.product_type === 'BIDON_AGUA') {
    return capacity ? `${formatQty(capacity)} litros` : '';
  }
  return product.unit_name ? `Por ${String(product.unit_name).toLowerCase()}` : '';
};

/** Unidad del stock: llenos para envases, abreviatura de la unidad para el resto */
export const getStockUnit = (product) => (isUnitProductType(product?.product_type) ? (product?.unit_abbreviation || 'und') : '');

export const formatStock = (product) => {
  const unit = getStockUnit(product);
  return `${formatQty(product?.available_stock)}${unit ? ` ${unit}` : ''}`;
};

/**
 * Nivel de stock. Bajo = disponible ≤ mínimo (mismo criterio que /products/low-stock
 * y la alerta "producto(s) con stock bajo el mínimo").
 * @returns {'out'|'low'|'ok'}
 */
export const getStockLevel = (product) => {
  const available = toNumber(product?.available_stock);
  if (available <= 0) return 'out';
  if (available <= toNumber(product?.minimum_stock)) return 'low';
  return 'ok';
};

export const STOCK_LEVEL_LABELS = { ok: 'Disponible', low: 'Stock bajo', out: 'Sin stock' };

export const isLowStock = (product) => product?.status === 'active' && getStockLevel(product) !== 'ok';

/** Búsqueda por código o nombre (sin tildes, palabras en cualquier orden) */
export const matchesProductSearch = (product, search) =>
  matchesSearch(search, [product.code, product.name, product.brand_name]);

export const SORT_OPTIONS = [
  { value: 'name_asc', label: 'Nombre (A–Z)' },
  { value: 'name_desc', label: 'Nombre (Z–A)' },
  { value: 'price_asc', label: 'Precio: menor a mayor' },
  { value: 'price_desc', label: 'Precio: mayor a menor' },
  { value: 'stock_asc', label: 'Stock: menor a mayor' },
  { value: 'stock_desc', label: 'Stock: mayor a menor' },
  { value: 'recent', label: 'Más recientes' }
];

const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'es', { sensitivity: 'base', numeric: true });

const SORTERS = {
  name_asc: byName,
  name_desc: (a, b) => byName(b, a),
  price_asc: (a, b) => toNumber(a.sale_price) - toNumber(b.sale_price) || byName(a, b),
  price_desc: (a, b) => toNumber(b.sale_price) - toNumber(a.sale_price) || byName(a, b),
  stock_asc: (a, b) => toNumber(a.available_stock) - toNumber(b.available_stock) || byName(a, b),
  stock_desc: (a, b) => toNumber(b.available_stock) - toNumber(a.available_stock) || byName(a, b),
  recent: (a, b) => (b.id || 0) - (a.id || 0)
};

export const sortProducts = (products, sort) => [...products].sort(SORTERS[sort] || SORTERS.name_asc);

export const STATUS_FILTER_OPTIONS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' }
];

export const STOCK_FILTER_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'ok', label: 'Disponible' },
  { value: 'low', label: 'Stock bajo' },
  { value: 'out', label: 'Sin stock' }
];

/**
 * Filtros del catálogo que no son la categoría (la categoría se aplica aparte para
 * poder contar cuántos productos hay en cada pestaña).
 */
export const applyCatalogFilters = (products, { search, status, stock, brandId, warehouseId, onlyFavorites }, favorites) =>
  products.filter((p) => {
    if (status && status !== 'all' && p.status !== status) return false;
    if (stock && getStockLevel(p) !== stock) return false;
    if (brandId && String(p.brand_id) !== String(brandId)) return false;
    if (warehouseId && String(p.warehouse_id) !== String(warehouseId)) return false;
    if (onlyFavorites && !favorites.has(p.id)) return false;
    return matchesProductSearch(p, search);
  });

/** Opciones únicas { value, label } a partir de los productos cargados */
export const uniqueOptions = (products, idKey, labelKey) => {
  const map = new Map();
  products.forEach((p) => {
    if (p[idKey] && p[labelKey] && !map.has(p[idKey])) map.set(p[idKey], p[labelKey]);
  });
  return [...map.entries()]
    .map(([value, label]) => ({ value: String(value), label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es', { sensitivity: 'base' }));
};

export const formatModified = (product) => {
  const value = product?.date_time_modification || product?.date_time_registration;
  return value ? `${formatDate(value)} ${formatTime12(value)}` : '—';
};
