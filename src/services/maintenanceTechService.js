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
 * Registro técnico de mantenimiento (formulario del repartidor, configuración y reportes).
 */
export const maintenanceTechService = {
  // ---------- Repartidor ----------
  getForm: (scheduleId) => apiClient.get(`/repartidor/maintenance/${scheduleId}/form`),

  uploadPhoto: (scheduleId, slot, file) => {
    const formData = new FormData();
    formData.append('slot', slot);
    formData.append('photo', file);
    return apiClient.post(`/repartidor/maintenance/${scheduleId}/photos`, formData);
  },

  complete: (scheduleId, payload) => apiClient.post(`/repartidor/maintenance/${scheduleId}/complete`, payload),

  // ---------- Configuración (GERENTE) ----------
  getConfig: () => apiClient.get('/maintenance/config'),
  updateSettings: (data) => apiClient.put('/maintenance/config/settings', data),
  createType: (data) => apiClient.post('/maintenance/config/types', data),
  updateType: (id, data) => apiClient.put(`/maintenance/config/types/${id}`, data),
  reorderTypes: (ids) => apiClient.put('/maintenance/config/types/order', { ids }),
  deleteType: (id) => apiClient.delete(`/maintenance/config/types/${id}`),

  // ---------- Gerencia / Base ----------
  listServices: (params) => apiClient.get(`/maintenance/services${toQuery(params)}`),
  getService: (id) => apiClient.get(`/maintenance/services/${id}`),
  resolveFollowUp: (id, notes) => apiClient.put(`/maintenance/services/${id}/follow-up/resolve`, { notes }),
  getReports: (params) => apiClient.get(`/maintenance/reports${toQuery(params)}`),
  getCalendar: (params) => apiClient.get(`/maintenance/calendar${toQuery(params)}`),
  getCustomerEquipment: (customerId) => apiClient.get(`/maintenance/customers/${customerId}/equipment`),
  getTechnicians: () => apiClient.get('/maintenance/technicians')
};

export default maintenanceTechService;
