import { apiClient } from './apiClient.js';

// ============================================================
// EMAIL SETTINGS SERVICE - Correo de envío (solo GERENTE)
// Cuenta SMTP desde la que salen los correos de recuperación de contraseña.
// ============================================================

const BASE = '/email-settings';

export const emailSettingsService = {
  get: () => apiClient.get(BASE),

  /** Guarda y verifica la conexión. smtp_password vacío = conservar la guardada. */
  update: (data) => apiClient.put(BASE, data),

  /** Envía un correo de prueba (por defecto al correo del GERENTE). */
  sendTest: (to) => apiClient.post(`${BASE}/test`, { to }),

  /** HTML del correo con datos de ejemplo: type = reset | changed | test */
  preview: (type = 'reset') => apiClient.get(`${BASE}/preview?type=${encodeURIComponent(type)}`)
};

export default emailSettingsService;
