import { apiClient } from './apiClient.js';

const BASE_ENDPOINT = '/special-price-adjustments';

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * Ajuste masivo de precios especiales (solo Gerencia).
 * Parámetros del ajuste: { direction: 'INCREMENTO'|'DISMINUCION', mode: 'MONTO'|'PORCENTAJE',
 *   value, product_id?, customer_id? }
 */
export const specialPriceAdjustmentService = {
  /** Productos y clientes que tienen precio especial */
  getOptions: () => apiClient.get(`${BASE_ENDPOINT}/options`),
  /** Qué precios cambiarían (no guarda nada) */
  preview: (params) => apiClient.post(`${BASE_ENDPOINT}/preview`, params),
  /** Aplica el ajuste; expected_prices = cantidad vista en la vista previa */
  apply: (params) => apiClient.post(BASE_ENDPOINT, { ...params, confirm: true }),
  list: (params) => apiClient.get(`${BASE_ENDPOINT}${toQuery(params)}`),
  getItems: (id) => apiClient.get(`${BASE_ENDPOINT}/${id}/items`),
  revert: (id) => apiClient.post(`${BASE_ENDPOINT}/${id}/revert`, {})
};

const MANUAL_ENDPOINT = `${BASE_ENDPOINT}/manual`;

/**
 * Ajuste manual por cliente, trabajado por grupos (lotes) con avance guardado.
 * Un "proceso" ordena la cartera y la divide en grupos; cada cliente queda
 * PENDIENTE hasta que sus precios se guardan (ACTUALIZADO).
 */
export const specialPriceManualService = {
  /** Proceso en curso (o null) con totales, grupos y productos editables */
  getActive: () => apiClient.get(`${MANUAL_ENDPOINT}/active`),
  /** { name?, group_size, scope: 'TODOS'|'CON_PRECIO', sort_order: 'NOMBRE'|'DIRECCION'|'REGISTRO' } */
  start: (data) => apiClient.post(MANUAL_ENDPOINT, data),
  /** { group_size?, current_group?, name? } */
  update: (id, data) => apiClient.patch(`${MANUAL_ENDPOINT}/${id}`, data),
  finish: (id) => apiClient.post(`${MANUAL_ENDPOINT}/${id}/finish`, { confirm: true }),
  /** { group?, status?, search?, customer_type?, page?, limit?, all? } */
  customers: (id, params) => apiClient.get(`${MANUAL_ENDPOINT}/${id}/customers${toQuery(params)}`),
  /** customers: [{ customer_id, prices: [{ product_id, price, expected_price }], confirm_without_changes?, allow_resave? }] */
  save: (id, customers) => apiClient.post(`${MANUAL_ENDPOINT}/${id}/save`, { customers }),
  restore: (id, customerId) => apiClient.post(`${MANUAL_ENDPOINT}/${id}/customers/${customerId}/restore`, {}),
  /** { search?, product_id?, action?, page?, limit?, all? } */
  changes: (id, params) => apiClient.get(`${MANUAL_ENDPOINT}/${id}/changes${toQuery(params)}`)
};
