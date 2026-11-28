import { apiClient } from './apiClient';

const ENDPOINT = '/purchases';

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * Compras a proveedores y cuentas por pagar (solo GERENTE).
 */
export const purchaseService = {
  getAll: (params = {}) => apiClient.get(`${ENDPOINT}${toQuery(params)}`),
  getStats: (params = {}) => apiClient.get(`${ENDPOINT}/stats${toQuery(params)}`),
  getById: (id) => apiClient.get(`${ENDPOINT}/${id}`),
  create: (data) => apiClient.post(ENDPOINT, data),
  update: (id, data) => apiClient.patch(`${ENDPOINT}/${id}`, data),
  annul: (id, reason) => apiClient.post(`${ENDPOINT}/${id}/annul`, { reason }),
  addPayment: (id, data) => apiClient.post(`${ENDPOINT}/${id}/payments`, data),
  paySupplier: (data) => apiClient.post(`${ENDPOINT}/supplier-payments`, data),
  annulPayment: (paymentId, reason) => apiClient.post(`${ENDPOINT}/payments/${paymentId}/annul`, { reason }),
  getPayables: (params = {}) => apiClient.get(`${ENDPOINT}/payables${toQuery(params)}`),
  getPayments: (params = {}) => apiClient.get(`${ENDPOINT}/payments${toQuery(params)}`)
};

export default purchaseService;
