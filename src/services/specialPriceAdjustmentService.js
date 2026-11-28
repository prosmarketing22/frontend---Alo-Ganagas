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
