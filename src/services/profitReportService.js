import { apiClient } from './apiClient.js';

const BASE_ENDPOINT = '/profit-reports';

const FILTER_KEYS = [
  'date_from',
  'date_to',
  'product_type',
  'balloon_type',
  'brand_id',
  'customer_id',
  'staff_id',
  'order_status',
  'bonus_concept',
  'reward_origin',
  'sort',
  'page',
  'limit'
];

/** Filtros -> query string (product_ids viaja como lista separada por comas) */
const buildQuery = (params = {}) => {
  const query = new URLSearchParams();
  FILTER_KEYS.forEach(key => {
    const value = params[key];
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  if (Array.isArray(params.product_ids) && params.product_ids.length > 0) {
    query.append('product_ids', params.product_ids.join(','));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * Reporte de utilidad (solo GERENTE): ventas, costos, bonos Ganagas y otros gastos.
 */
export const profitReportService = {
  getFilterOptions: () => apiClient.get(`${BASE_ENDPOINT}/filters`),
  getSummary: (params) => apiClient.get(`${BASE_ENDPOINT}/summary${buildQuery(params)}`),
  getByProduct: (params) => apiClient.get(`${BASE_ENDPOINT}/by-product${buildQuery(params)}`),
  getOrders: (params) => apiClient.get(`${BASE_ENDPOINT}/orders${buildQuery(params)}`),
  getOrderDetail: (orderId) => apiClient.get(`${BASE_ENDPOINT}/orders/${orderId}`),
  getBonuses: (params) => apiClient.get(`${BASE_ENDPOINT}/bonuses${buildQuery(params)}`),
  getExpenses: (params) => apiClient.get(`${BASE_ENDPOINT}/expenses${buildQuery(params)}`),
  getActivities: (params) => apiClient.get(`${BASE_ENDPOINT}/activities${buildQuery(params)}`),
  getExport: (params) => apiClient.get(`${BASE_ENDPOINT}/export${buildQuery(params)}`)
};

export default profitReportService;
