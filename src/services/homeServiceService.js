import { apiClient } from './apiClient.js';

// ============================================================
// SERVICIOS A DOMICILIO (Mantenimiento y Reparación · Lavado de Cocina)
// Cliente: catálogo, solicitar, consultar, aceptar precio, cancelar.
// Gerencia / Base: generar servicio, publicar/asignar, aprobaciones, pagos, reportes.
// GERENTE: tarifas, costos y repartidores habilitados.
// Repartidor: servicios disponibles, aceptar/devolver, atención, insumos, fotos y cierre.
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
  /** Disponibilidad: { date, kind, time, minutes, exclude_request_id } */
  getWorkers: (params = {}) => apiClient.get(`${BASE}/workers${toQuery(params)}`),
  /** Generar servicio (Gerencia / Base) */
  create: (data) => apiClient.post(BASE, data),
  updateDetails: (id, data) => apiClient.put(`${BASE}/${id}/details`, data),
  addItem: (id, data) => apiClient.post(`${BASE}/${id}/items`, data),
  decideItem: (id, itemId, data) => apiClient.post(`${BASE}/${id}/items/${itemId}/decision`, data),
  voidItem: (id, itemId, reason) => apiClient.post(`${BASE}/${id}/items/${itemId}/void`, { reason }),
  getItemsCatalog: () => apiClient.get(`${BASE}/items-catalog`),
  getTechnicians: () => apiClient.get(`${BASE}/technicians`),
  saveTechnician: (userId, data) => apiClient.put(`${BASE}/technicians/${userId}`, data),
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
  /** scope: available (para aceptar) | active (mis servicios) | history */
  getWorkerRequests: (scope = 'active') => apiClient.get(`${BASE}/worker/requests${toQuery({ scope })}`),
  getWorkerCounters: () => apiClient.get(`${BASE}/worker/counters`),
  getWorkerRequest: (id) => apiClient.get(`${BASE}/worker/requests/${id}`),
  getWorkerItemsCatalog: () => apiClient.get(`${BASE}/worker/items-catalog`),
  acceptService: (id) => apiClient.post(`${BASE}/worker/requests/${id}/accept`, {}),
  returnService: (id, reason) => apiClient.post(`${BASE}/worker/requests/${id}/return`, { reason }),
  confirmAttention: (id) => apiClient.post(`${BASE}/worker/requests/${id}/confirm-attention`, {}),
  markOnTheWay: (id) => apiClient.post(`${BASE}/worker/requests/${id}/on-the-way`, {}),
  markArrived: (id) => apiClient.post(`${BASE}/worker/requests/${id}/arrived`, {}),
  addWorkerItem: (id, data) => apiClient.post(`${BASE}/worker/requests/${id}/items`, data),
  voidWorkerItem: (id, itemId, reason) => apiClient.post(`${BASE}/worker/requests/${id}/items/${itemId}/void`, { reason }),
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
