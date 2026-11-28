import { apiClient } from './apiClient.js';

// ============================================================
// CUSTOMER SERVICE - Horario de atención y canales de contacto
// Lectura pública (portal cliente / APK). Edición solo GERENTE.
// ============================================================

const BASE_ENDPOINT = '/customer-service';

export const customerServiceService = {
  get: async () => apiClient.get(BASE_ENDPOINT),

  update: async (data) => apiClient.put(BASE_ENDPOINT, data)
};

export default customerServiceService;
