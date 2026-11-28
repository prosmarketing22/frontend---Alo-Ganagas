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

  // Gerencia y Base
  getReport: (params) => apiClient.get(`/collections/report${toQuery(params)}`)
};

export default collectionService;
