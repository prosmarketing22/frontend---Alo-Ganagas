import { apiClient } from './apiClient.js';

const BASE_ENDPOINT = '/reports';

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * Reportes de Gerencia. Todos aceptan date_from / date_to ("YYYY-MM-DD", hora de Lima).
 */
export const reportService = {
  getPaymentBehavior: (params) => apiClient.get(`${BASE_ENDPOINT}/payment-behavior${toQuery(params)}`),
  getCredits: (params) => apiClient.get(`${BASE_ENDPOINT}/credits${toQuery(params)}`),
  getWallet: (params) => apiClient.get(`${BASE_ENDPOINT}/wallet${toQuery(params)}`),
  getCustomers: (params) => apiClient.get(`${BASE_ENDPOINT}/customers${toQuery(params)}`),
  getSales: (params) => apiClient.get(`${BASE_ENDPOINT}/sales${toQuery(params)}`),
  getPurchaseFrequency: (params) => apiClient.get(`${BASE_ENDPOINT}/purchase-frequency${toQuery(params)}`),
  /** product_type: BALON_GAS | BIDON_AGUA | ACCESORIO | LIMPIEZA_HOGAR | '' (todos) */
  getCustomerProducts: (params) => apiClient.get(`${BASE_ENDPOINT}/customer-products${toQuery(params)}`)
};
