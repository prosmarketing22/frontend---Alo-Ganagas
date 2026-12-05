/**
 * Búsqueda universal en el navegador: la misma configuración que el módulo Clientes
 * (backend utils/textSearch.js).
 *
 * - Sin tildes ni mayúsculas: "mecanicos" encuentra "Mecánicos", "nunez" encuentra "Núñez".
 * - Cada palabra puede estar en cualquier campo y en cualquier orden ("esquivel maria").
 * - El teléfono también se compara solo con dígitos ("987 654 321" = "987654321").
 *
 * TODO buscador de clientes debe usar este helper (o el endpoint con `search` del backend).
 */

/** Minúsculas, sin tildes ni diéresis (ñ → n) */
export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/** Palabras normalizadas de lo que escribió el usuario */
export const searchTerms = (value) => normalizeText(value).split(/\s+/).filter(Boolean);

/**
 * ¿Todas las palabras buscadas aparecen en alguno de los campos?
 * Sin búsqueda devuelve true.
 * @param {string} search  texto que escribió el usuario
 * @param {Array<any>} fields  valores donde buscar (null/undefined se ignoran)
 */
export const matchesSearch = (search, fields) => {
  const terms = searchTerms(search);
  if (terms.length === 0) return true;
  const haystack = normalizeText(fields.filter((v) => v !== null && v !== undefined && v !== '').join(' '));
  return terms.every((term) => haystack.includes(term));
};

/** Solo los dígitos (para buscar teléfonos escritos con o sin espacios) */
export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '');

/**
 * Campos del cliente donde busca el módulo Clientes.
 * Acepta tanto el cliente ({ full_name, phone, ... }) como filas con prefijo customer_.
 */
export const customerSearchFields = (c = {}) => {
  const phone = c.phone ?? c.customer_phone;
  return [
    c.full_name ?? c.customer_name,
    c.email ?? c.customer_email,
    c.dni ?? c.customer_dni,
    phone,
    onlyDigits(phone),
    c.address ?? c.customer_address,
    c.district ?? c.customer_district,
    c.referral_code
  ];
};

/**
 * ¿El cliente coincide con la búsqueda? (mismos campos que el módulo Clientes + extras)
 * @param {object} customer
 * @param {string} search
 * @param {Array<any>} extra  campos adicionales propios de cada pantalla
 */
export const matchesCustomer = (customer, search, extra = []) =>
  matchesSearch(search, [...customerSearchFields(customer), ...extra]);
