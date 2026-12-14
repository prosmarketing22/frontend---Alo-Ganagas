import { apiClient } from './apiClient.js';

// ============================================================
// SERVICIOS A DOMICILIO (Lavado de Cocina)
// Cliente: catálogo, solicitar, consultar, aceptar precio, cancelar.
// Gerencia / Base: solicitudes, coordinación, pagos, reportes y tarifas.
// Trabajador (REPARTIDOR): servicios asignados, estados, fotos y cierre.
// ============================================================

const BASE = '/home-services';

const toQuery = (params = {}) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.append(key, value);
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

export const homeServiceService = {
  // ---------- Cliente ----------
  getCatalog: () => apiClient.get(`${BASE}/client/catalog`),
  getMyRequests: () => apiClient.get(`${BASE}/client/requests`),
  getMyRequest: (id) => apiClient.get(`${BASE}/client/requests/${id}`),
  /** formData: kitchen_type, cleaning_type, preferred_date, preferred_slot, use_registered_address, address..., photo */
  createRequest: (formData) => apiClient.post(`${BASE}/client/requests`, formData),
  acceptPrice: (id) => apiClient.post(`${BASE}/client/requests/${id}/accept`, {}),
  cancelMyRequest: (id, reason) => apiClient.post(`${BASE}/client/requests/${id}/cancel`, { reason }),

  // ---------- Gerencia / Base ----------
  list: (params) => apiClient.get(`${BASE}${toQuery(params)}`),
  getDetail: (id) => apiClient.get(`${BASE}/${id}`),
  getWorkers: () => apiClient.get(`${BASE}/workers`),
  getCustomerHistory: (customerId) => apiClient.get(`${BASE}/customers/${customerId}`),
  evaluate: (id) => apiClient.post(`${BASE}/${id}/evaluate`, {}),
  setPrice: (id, agreedPrice) => apiClient.put(`${BASE}/${id}/price`, { agreed_price: agreedPrice }),
  confirm: (id, agreedPrice) => apiClient.post(`${BASE}/${id}/confirm`, agreedPrice === undefined ? {} : { agreed_price: agreedPrice }),
  schedule: (id, data) => apiClient.put(`${BASE}/${id}/schedule`, data),
  cancel: (id, reason) => apiClient.post(`${BASE}/${id}/cancel`, { reason }),
  saveNotes: (id, staffNotes) => apiClient.put(`${BASE}/${id}/notes`, { staff_notes: staffNotes }),
  saveCosts: (id, data) => apiClient.put(`${BASE}/${id}/costs`, data),
  registerPayment: (id, data) => apiClient.post(`${BASE}/${id}/payments`, data),
  voidPayment: (paymentId, reason) => apiClient.post(`${BASE}/payments/${paymentId}/void`, { reason }),
  getReports: (params) => apiClient.get(`${BASE}/reports${toQuery(params)}`),
  getSettings: () => apiClient.get(`${BASE}/settings`),
  saveSettings: (data) => apiClient.put(`${BASE}/settings`, data),

  // ---------- Trabajador ----------
  getWorkerRequests: (scope = 'active') => apiClient.get(`${BASE}/worker/requests${toQuery({ scope })}`),
  getWorkerRequest: (id) => apiClient.get(`${BASE}/worker/requests/${id}`),
  markOnTheWay: (id) => apiClient.post(`${BASE}/worker/requests/${id}/on-the-way`, {}),
  startService: (id) => apiClient.post(`${BASE}/worker/requests/${id}/start`, {}),
  uploadPhoto: (id, slot, file) => {
    const formData = new FormData();
    formData.append('slot', slot);
    formData.append('photo', file, file.name || 'foto.jpg');
    return apiClient.post(`${BASE}/worker/requests/${id}/photos`, formData);
  },
  removePhoto: (id, slot, url) => apiClient.request(`${BASE}/worker/requests/${id}/photos`, {
    method: 'DELETE',
    body: JSON.stringify({ slot, url })
  }),
  finishService: (id, data) => apiClient.post(`${BASE}/worker/requests/${id}/finish`, data)
};

export default homeServiceService;
