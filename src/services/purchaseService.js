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
 * Cuerpo de un pago: con comprobantes va como multipart (datos en "payload" + un archivo
 * voucher_<METODO> por cada método que lo lleva); sin comprobantes, JSON normal.
 * @param {Object} data
 * @param {Object<string, File>} [vouchers]  { YAPE: File, TRANSFERENCIA: File, … }
 */
const withVouchers = (data, vouchers) => {
  const files = Object.entries(vouchers || {}).filter(([, file]) => file);
  if (!files.length) return data;
  const form = new FormData();
  form.append('payload', JSON.stringify(data));
  files.forEach(([method, file]) => form.append(`voucher_${method}`, file, file.name || `comprobante_${method}`));
  return form;
};

/**
 * Compras a proveedores y cuentas por pagar (solo GERENTE).
 */
export const purchaseService = {
  getAll: (params = {}) => apiClient.get(`${ENDPOINT}${toQuery(params)}`),
  getStats: (params = {}) => apiClient.get(`${ENDPOINT}/stats${toQuery(params)}`),
  getById: (id) => apiClient.get(`${ENDPOINT}/${id}`),
  create: (data, vouchers) => apiClient.post(ENDPOINT, withVouchers(data, vouchers)),
  update: (id, data) => apiClient.patch(`${ENDPOINT}/${id}`, data),
  annul: (id, reason) => apiClient.post(`${ENDPOINT}/${id}/annul`, { reason }),
  addPayment: (id, data, vouchers) => apiClient.post(`${ENDPOINT}/${id}/payments`, withVouchers(data, vouchers)),
  paySupplier: (data, vouchers) => apiClient.post(`${ENDPOINT}/supplier-payments`, withVouchers(data, vouchers)),
  annulPayment: (paymentId, reason) => apiClient.post(`${ENDPOINT}/payments/${paymentId}/annul`, { reason }),
  /** Adjunta o cambia el comprobante de un pago ya registrado */
  attachVoucher: (paymentId, file) => {
    const form = new FormData();
    form.append('voucher', file, file.name || 'comprobante');
    return apiClient.post(`${ENDPOINT}/payments/${paymentId}/voucher`, form);
  },
  getPayables: (params = {}) => apiClient.get(`${ENDPOINT}/payables${toQuery(params)}`),
  getPayments: (params = {}) => apiClient.get(`${ENDPOINT}/payments${toQuery(params)}`)
};

export default purchaseService;
