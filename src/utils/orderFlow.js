/**
 * Utilidades del flujo "Hacer Pedido" del portal cliente.
 * Todo se calcula con los datos reales del backend (productos, precios especiales,
 * saldo GANAGAS, configuración del catálogo); aquí no hay precios ni catálogos fijos.
 */

const moneyFormatter = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFormatter = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

export const round2 = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
export const formatMoney = (n) => `S/ ${moneyFormatter.format(round2(n))}`;
export const formatQty = (n) => qtyFormatter.format(Number(n) || 0);

export const isContainerType = (type) => type === 'BALON_GAS' || type === 'BIDON_AGUA';

const BALLOON_TYPE_LABELS = { NORMAL: 'Normal', PREMIUM: 'Premium' };
export const balloonTypeLabel = (product) => BALLOON_TYPE_LABELS[product?.balloon_type] || null;

/** Capacidad con su unidad según el tipo (el formulario de productos usa kg para gas y litros para agua). */
export const capacityLabel = (product) => {
  const capacity = Number(product?.capacity);
  if (!capacity) return null;
  if (product.product_type === 'BALON_GAS') return `${formatQty(capacity)} kg`;
  if (product.product_type === 'BIDON_AGUA') return `${formatQty(capacity)} L`;
  return null;
};

const isPerUnit = (product) => {
  const abbr = String(product?.unit_abbreviation || '').toLowerCase();
  return !abbr || ['und', 'un', 'u', 'unid', 'unidad'].includes(abbr);
};

/** Precio por unidad de medida para productos que no se venden por unidad (p. ej. "por metro"). */
export const priceUnitLabel = (product) => {
  if (isContainerType(product?.product_type) || isPerUnit(product)) return null;
  return product.unit_name ? `por ${String(product.unit_name).toLowerCase()}` : `por ${product.unit_abbreviation}`;
};

/** Presentación corta: "10 kg · Normal", "20 L", "Por metro". */
export const presentationLabel = (product) => {
  const parts = [capacityLabel(product), balloonTypeLabel(product)].filter(Boolean);
  if (parts.length) return parts.join(' · ');
  const unit = priceUnitLabel(product);
  return unit ? unit.charAt(0).toUpperCase() + unit.slice(1) : null;
};

export const hasSpecialPrice = (product) =>
  Boolean(product?.has_special_price) && Number(product.regular_price) > Number(product.price);

/**
 * Descripción simplificada de la tarjeta de un balón: "PROGAS NORMAL" + "10 KG"
 * (marca + tipo, capacidad debajo). Sin marca o sin tipo se usa el nombre del producto.
 */
export const simpleBalloonTitle = (product) => {
  const type = balloonTypeLabel(product);
  return product?.product_type === 'BALON_GAS' && product.brand && type ? `${product.brand} ${type}` : null;
};

/** «BALÓN QUE USAS»: Gerencia configuró este balón para alguna cocina del cliente. */
export const isUsualBalloon = (product) => Boolean(product?.is_usual_balloon);

/** Cuántas cocinas distintas tiene configuradas el cliente (según los productos recibidos). */
export const countUsualKitchens = (products = []) =>
  new Set(products.flatMap(p => (p.usual_kitchens || []).map(k => String(k).trim().toLowerCase()))).size;

/** Primero los balones que usa el cliente; el resto conserva su orden. */
export const usualFirst = (list) => [...list].sort((a, b) => Number(isUsualBalloon(b)) - Number(isUsualBalloon(a)));

export const quantityStep = (product) => (product?.unit_allows_decimals ? 0.5 : 1);
export const minQuantity = (product) => (product?.unit_allows_decimals ? 0.1 : 1);

export const canChooseContainer = (product) =>
  isContainerType(product?.product_type) && Number(product?.container_price) > 0;

// ------------------------------------------------------------
// Carrito
// ------------------------------------------------------------

export const lineProductTotal = (item) => round2(Number(item.price) * Number(item.quantity));
export const lineContainerTotal = (item) =>
  item.includes_container && Number(item.container_price) > 0
    ? round2(Number(item.container_price) * Number(item.quantity))
    : 0;
export const lineTotal = (item) => round2(lineProductTotal(item) + lineContainerTotal(item));
export const lineSavings = (item) =>
  hasSpecialPrice(item) ? round2((Number(item.regular_price) - Number(item.price)) * Number(item.quantity)) : 0;

/**
 * Totales del pedido. El descuento GANAGAS cubre como máximo el subtotal (igual que el backend).
 */
export const computeTotals = (items, { useGanagas = false, ganagasBalance = 0 } = {}) => {
  const products = round2(items.reduce((sum, item) => sum + lineProductTotal(item), 0));
  const containers = round2(items.reduce((sum, item) => sum + lineContainerTotal(item), 0));
  const subtotal = round2(products + containers);
  const savings = round2(items.reduce((sum, item) => sum + lineSavings(item), 0));
  const ganagas = useGanagas ? round2(Math.min(Number(ganagasBalance) || 0, subtotal)) : 0;
  const units = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  return {
    products,
    containers,
    subtotal,
    savings,
    ganagas,
    total: round2(subtotal - ganagas),
    lines: items.length,
    units
  };
};

/** Cantidad de unidades para el contador del carrito ("(3)"). Decimales cuentan como 1 producto. */
export const cartCount = (items) =>
  items.reduce((sum, item) => sum + (item.unit_allows_decimals ? 1 : Number(item.quantity) || 0), 0);

// Persistencia del carrito por usuario: solo ids, cantidades y envase.
// Los precios se vuelven a tomar del backend al cargar (única fuente de verdad).
const CART_TTL_MS = 3 * 24 * 60 * 60 * 1000;
const cartKey = (userId) => `portal-cart:v1:${userId || 'anon'}`;

export const loadStoredCart = (userId) => {
  try {
    const raw = JSON.parse(localStorage.getItem(cartKey(userId)) || 'null');
    if (!raw || !Array.isArray(raw.items) || Date.now() - (raw.savedAt || 0) > CART_TTL_MS) return [];
    return raw.items.filter(i => i && i.id && Number(i.quantity) > 0);
  } catch {
    return [];
  }
};

export const saveStoredCart = (userId, items) => {
  try {
    if (!items.length) {
      localStorage.removeItem(cartKey(userId));
      return;
    }
    localStorage.setItem(cartKey(userId), JSON.stringify({
      savedAt: Date.now(),
      items: items.map(i => ({ id: i.id, quantity: i.quantity, includes_container: Boolean(i.includes_container) }))
    }));
  } catch {
    // almacenamiento no disponible: el carrito vive solo en memoria
  }
};

// ------------------------------------------------------------
// Catálogo
// ------------------------------------------------------------

export const normalizeText = (value) =>
  String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Palabras con las que el cliente busca cada tipo ("gas", "agua", "limpieza"…) aunque no estén en el nombre
const TYPE_SEARCH_WORDS = {
  BALON_GAS: 'gas balon cocina',
  BIDON_AGUA: 'agua bidon',
  ACCESORIO: 'accesorio cocina',
  LIMPIEZA_HOGAR: 'limpieza hogar'
};

/** Busca por nombre, marca, tipo, capacidad ("10 kg" o "10kg"), código o descripción. */
export const matchesSearch = (product, term) => {
  const q = normalizeText(term);
  if (!q) return true;
  const capacity = capacityLabel(product);
  const haystack = normalizeText([
    product.name,
    product.brand,
    product.code,
    product.description,
    presentationLabel(product),
    capacity ? capacity.replace(/\s+/g, '') : '',
    TYPE_SEARCH_WORDS[product.product_type] || ''
  ].join(' '));
  return q.split(/\s+/).every(word => haystack.includes(word));
};

/**
 * Ejemplos reales para el buscador de una categoría: "progas, 10 kg, premium".
 * Salen de los productos de la categoría (marca, capacidad y tipo de balón).
 */
export const searchExamples = (products = []) => {
  const pick = (values) => values.find(Boolean) || null;
  const brand = pick(products.map(p => p.brand && String(p.brand).toLowerCase()));
  const capacity = pick(products.map(p => capacityLabel(p)));
  const kind = pick(products.map(p => balloonTypeLabel(p)?.toLowerCase()));
  const name = !capacity && !kind
    ? pick(products.map(p => normalizeText(p.name).split(/\s+/).find(w => w.length > 3)))
    : null;
  return [...new Set([brand, capacity, kind, name].filter(Boolean))].slice(0, 3);
};

const joinHuman = (parts) => {
  if (parts.length <= 1) return parts[0] || '';
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
};

/** "Cocina 1 y Cocina 2": cocinas del cliente que usan este balón. */
export const usualKitchensText = (product) => joinHuman([...new Set(product?.usual_kitchens || [])]);

const rangeLabel = (values, unit) => {
  const sorted = [...new Set(values.filter(v => v > 0))].sort((a, b) => a - b);
  if (!sorted.length) return '';
  if (sorted.length === 1) return `${formatQty(sorted[0])} ${unit}`;
  if (sorted.length === 2) return `${formatQty(sorted[0])} y ${formatQty(sorted[1])} ${unit}`;
  return `${formatQty(sorted[0])} a ${formatQty(sorted[sorted.length - 1])} ${unit}`;
};

/**
 * Descripción automática de una categoría a partir de sus productos reales
 * (se usa cuando el GERENTE no escribió una descripción).
 */
export const autoCategorySubtitle = (type, products) => {
  if (!products.length) return 'Sin productos disponibles';
  if (type === 'BALON_GAS') {
    const order = Object.keys(BALLOON_TYPE_LABELS);
    const kinds = [...new Set(products.map(p => p.balloon_type).filter(t => BALLOON_TYPE_LABELS[t]))]
      .sort((a, b) => order.indexOf(a) - order.indexOf(b))
      .map(t => BALLOON_TYPE_LABELS[t].toLowerCase());
    const capacities = rangeLabel(products.map(p => Number(p.capacity)), 'kg');
    const head = kinds.length ? `Balones ${joinHuman(kinds)}` : 'Balones de gas';
    return capacities ? `${head} · ${capacities}` : head;
  }
  if (type === 'BIDON_AGUA') {
    const liters = rangeLabel(products.map(p => Number(p.capacity)), 'litros');
    return liters || 'Bidones de agua';
  }
  const names = [...new Set(products.map(p => p.name))].slice(0, 3);
  return products.length > 3 ? `${names.join(', ')} y más` : joinHuman(names);
};

/**
 * Categorías visibles en el orden configurado por el GERENTE, con sus productos.
 * Si la configuración aún no llegó, usa el orden natural de los tipos presentes.
 */
export const buildCategories = (products, catalogConfig) => {
  const byType = new Map();
  products.forEach(p => {
    if (!byType.has(p.product_type)) byType.set(p.product_type, []);
    byType.get(p.product_type).push(p);
  });
  const configured = catalogConfig?.categories?.length
    ? catalogConfig.categories
    : [...byType.keys()].map(type => ({ type, title: type, subtitle: '', visible: true }));

  return configured
    .filter(c => c.visible !== false && byType.has(c.type))
    .map(c => {
      const items = byType.get(c.type);
      return {
        type: c.type,
        title: c.title,
        subtitle: c.subtitle || autoCategorySubtitle(c.type, items),
        products: items,
        image: items.find(p => p.image_path)?.image_path || null
      };
    });
};

const compareText = (a, b) => String(a || '').localeCompare(String(b || ''), 'es', { sensitivity: 'base' });

/**
 * Orden de la lista única de una categoría (todas las marcas juntas) para comparar fácil:
 * balones y bidones por capacidad, tipo (Normal → Premium) y marca ("10 kg Normal Progas",
 * "10 kg Normal Solgas", "10 kg Premium Solgas"…); los demás productos por nombre y marca.
 */
const compareContainers = (a, b) =>
  (Number(a.capacity) || 0) - (Number(b.capacity) || 0)
  || compareText(a.balloon_type, b.balloon_type)
  || compareText(a.brand, b.brand);

export const sortProducts = (list) => [...list].sort((a, b) => {
  const containers = isContainerType(a.product_type) && isContainerType(b.product_type);
  return (containers ? compareContainers(a, b) : 0)
    || compareText(a.name, b.name)
    || compareText(a.brand, b.brand)
    || (Number(a.id) || 0) - (Number(b.id) || 0);
});

// ------------------------------------------------------------
// Pago y estado
// ------------------------------------------------------------

export const PAYMENT_METHOD_LABELS = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia bancaria',
  VALE_FISE: 'Vale FISE',
  CREDITO: 'Crédito'
};
export const paymentMethodLabel = (type) => PAYMENT_METHOD_LABELS[type] || type || '-';

/** Pasos del seguimiento que ve el cliente (estados reales de orders.order_status). */
export const TRACKING_STEPS = [
  { key: 'CONFIRMADO', label: 'Confirmado', detail: 'Tu pedido ha sido recibido.', icon: 'check' },
  { key: 'ASIGNADO', label: 'Asignado', detail: 'Estamos preparando tu pedido.', icon: 'user' },
  { key: 'EN_CAMINO', label: 'En Camino', detail: 'Tu pedido está en ruta.', icon: 'truck' },
  { key: 'ENTREGADO', label: 'Entregado', detail: '¡Gracias por tu compra!', icon: 'check' }
];

export const trackingIndex = (status) => {
  if (status === 'PENDIENTE') return -1;
  return TRACKING_STEPS.findIndex(s => s.key === status);
};
