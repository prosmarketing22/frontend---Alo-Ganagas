import { apiClient } from './apiClient.js';

const BASE_ENDPOINT = '/credit-risk';

/**
 * Reglas de riesgo de cobranza (solo Gerencia).
 */
export const creditRiskService = {
  getSettings: () => apiClient.get(`${BASE_ENDPOINT}/settings`),
  /** Guarda y aplica las reglas de inmediato */
  updateSettings: (settings) => apiClient.put(`${BASE_ENDPOINT}/settings`, settings),
  /** Simula reglas sin guardarlas: a quién marcaría o liberaría hoy */
  preview: (settings) => apiClient.post(`${BASE_ENDPOINT}/preview`, settings),
  run: () => apiClient.post(`${BASE_ENDPOINT}/run`, {}),
  getRiskCustomers: () => apiClient.get(`${BASE_ENDPOINT}/customers`),
  clearCustomer: (customerId, notes) => apiClient.post(`${BASE_ENDPOINT}/customers/${customerId}/clear`, { notes })
};
