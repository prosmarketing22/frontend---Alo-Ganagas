import { apiClient } from './apiClient.js';

// ============================================================
// ACCESO A LA APP POR WHATSAPP
// Gerencia: plantillas, enlace de descarga, historial general.
// Gerencia y Base: envío / reenvío individual y estado de acceso.
// ============================================================

const BASE = '/app-access';

const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

export const appAccessService = {
  // ---------- Configuración (GERENTE) ----------
  getSettings: () => apiClient.get(`${BASE}/settings`),
  updateSettings: (data) => apiClient.put(`${BASE}/settings`, data),
  createTemplate: (data) => apiClient.post(`${BASE}/templates`, data),
  updateTemplate: (id, data) => apiClient.put(`${BASE}/templates/${id}`, data),
  setDefaultTemplate: (id) => apiClient.patch(`${BASE}/templates/${id}/default`, {}),
  deleteTemplate: (id) => apiClient.delete(`${BASE}/templates/${id}`),

  // ---------- Envío ----------
  /** Datos de la ventana "Enviar acceso": cliente, estado, contraseña, plantillas, intentos */
  getCustomerAccess: (customerId) => apiClient.get(`${BASE}/customers/${customerId}`),

  /** Registra el intento (PREPARADO) y devuelve { message, whatsapp_url, send, access } */
  prepare: (customerId, data) => apiClient.post(`${BASE}/customers/${customerId}/prepare`, data),

  /** status: ENVIADO | ENTREGADO | ERROR (con error_reason) */
  confirm: (sendId, status, errorReason) =>
    apiClient.patch(`${BASE}/sends/${sendId}/status`, { status, error_reason: errorReason }),

  // ---------- Historial ----------
  listSends: (params) => apiClient.get(`${BASE}/sends${toQuery(params)}`),
  listSenders: () => apiClient.get(`${BASE}/senders`),
  getSummary: () => apiClient.get(`${BASE}/summary`)
};

export default appAccessService;
