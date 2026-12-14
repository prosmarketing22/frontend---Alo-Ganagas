import { apiClient } from './apiClient';

const BASE = '/app-payments';

const buildQuery = (params = {}) => {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
  return query ? `?${query}` : '';
};

const toPaymentForm = (data = {}) => {
  const form = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    if (key === 'voucher') form.append('voucher', value, value.name || 'comprobante.jpg');
    else form.append(key, value);
  });
  return form;
};

/**
 * Pagos de pedidos desde la App del cliente (Yape / Plin / transferencia).
 * Cliente: inicia y envía su pago. Gerencia: configura, verifica y consulta el registro.
 */
export const appPaymentService = {
  // ---------- Cliente ----------
  getClientOptions: () => apiClient.get(`${BASE}/client/options`),
  getOrderPayment: (orderId) => apiClient.get(`${BASE}/client/orders/${orderId}`),
  startPayment: (orderId, paymentMethod) =>
    apiClient.post(`${BASE}/client/orders/${orderId}/start`, { payment_method: paymentMethod }),
  /** data: { voucher?: File, operation_number?, payer_name?, customer_note?, bank_account_id? } */
  submitPayment: (paymentId, data) =>
    apiClient.post(`${BASE}/client/payments/${paymentId}/submit`, toPaymentForm(data)),
  /**
   * Pagar ahora en un solo paso (al confirmar el pedido o desde "Pagar mi pedido").
   * data: { payment_method, voucher?: File, operation_number?, payer_name?, customer_note?, bank_account_id? }
   */
  payOrder: (orderId, data) =>
    apiClient.post(`${BASE}/client/orders/${orderId}/pay`, toPaymentForm(data)),
  cancelPayment: (paymentId) => apiClient.post(`${BASE}/client/payments/${paymentId}/cancel`, {}),

  // ---------- Gerencia ----------
  getSettings: () => apiClient.get(`${BASE}/settings`),
  setEnabled: (enabled) => apiClient.put(`${BASE}/settings`, { enabled }),
  setMethodEnabled: (configId, appEnabled) =>
    apiClient.patch(`${BASE}/methods/${configId}`, { app_enabled: appEnabled }),
  list: (params) => apiClient.get(`${BASE}${buildQuery(params)}`),
  stats: (params) => apiClient.get(`${BASE}/stats${buildQuery(params)}`),
  pendingCount: () => apiClient.get(`${BASE}/pending-count`),
  getById: (id) => apiClient.get(`${BASE}/${id}`),
  confirm: (id, data) => apiClient.post(`${BASE}/${id}/confirm`, data),
  observe: (id, reason) => apiClient.post(`${BASE}/${id}/observe`, { reason }),
  annul: (id, reason) => apiClient.post(`${BASE}/${id}/annul`, { reason })
};

export default appPaymentService;
