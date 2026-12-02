import { apiClient } from './apiClient';

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

/**
 * Cobro y devolución unificados: dinero + balones vacíos + bidones vacíos en una operación.
 */
export const collectionService = {
  // Repartidor
  listCustomers: (search) => apiClient.get(`/collections/customers${toQuery({ search })}`),
  getCustomer: (customerId) => apiClient.get(`/collections/customers/${customerId}`),
  listMine: (days = 7) => apiClient.get(`/collections/mine${toQuery({ days })}`),
  register: (formData) => apiClient.post('/collections', formData),
  // Historial de Cobros (solo lectura): scope=mine|all, search, date_from, date_to, user_id, payment_method, status
  listHistory: (params) => apiClient.get(`/collections/history${toQuery(params)}`),
  getHistoryOptions: () => apiClient.get('/collections/history/options'),

  // Gerencia y Base
  getReport: (params) => apiClient.get(`/collections/report${toQuery(params)}`),

  // Gerencia y Base: créditos y cobros unificados (registran a nombre del repartidor)
  listStaffCustomers: (params) => apiClient.get(`/collections/staff/customers${toQuery(params)}`),
  getStaffCustomer: (customerId) => apiClient.get(`/collections/staff/customers/${customerId}`),
  getStaffHistory: (customerId, params) => apiClient.get(`/collections/staff/customers/${customerId}/history${toQuery(params)}`),
  listStaffOperations: (params) => apiClient.get(`/collections/staff/operations${toQuery(params)}`),
  registerStaff: (formData) => apiClient.post('/collections/staff', formData)
};

export default collectionService;
