import { apiClient } from './apiClient.js';

// ============================================================
// VIDEOTUTORIALES Y BENEFICIOS
// Cliente: catálogo publicado + registro de aperturas.
// GERENTE: secciones y contenidos (con subida de video/PDF/portada).
// ============================================================

const BASE = '/tutorials';

/**
 * Envía el formulario de un contenido con barra de progreso (los videos pueden
 * tardar en subir). XMLHttpRequest porque fetch no informa el avance de subida.
 */
const sendItemForm = (method, endpoint, formData, onProgress) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open(method, apiClient.baseURL + endpoint);
  const token = localStorage.getItem('token');
  if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

  xhr.upload.onprogress = (event) => {
    if (onProgress && event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
  };
  xhr.onload = () => {
    let data = null;
    try {
      data = JSON.parse(xhr.responseText);
    } catch {
      data = null;
    }
    if (xhr.status >= 200 && xhr.status < 300 && data) return resolve(data);
    const message = data?.message || data?.error
      || (xhr.status === 413
        ? 'El archivo es demasiado grande para el servidor.'
        : `No se pudo guardar (HTTP ${xhr.status || 'sin respuesta'})`);
    const error = new Error(message);
    error.status = xhr.status;
    error.data = data;
    reject(error);
  };
  xhr.onerror = () => reject(new Error('Se perdió la conexión mientras se subía el archivo. Inténtalo de nuevo.'));
  xhr.ontimeout = () => reject(new Error('La subida tardó demasiado. Revisa tu conexión e inténtalo de nuevo.'));
  xhr.send(formData);
});

export const tutorialService = {
  // Cliente (y vista previa de Gerencia)
  getCatalog: () => apiClient.get(BASE),
  registerView: (id) => apiClient.post(`${BASE}/${id}/view`, {}),

  // Gerencia
  getAdminCatalog: () => apiClient.get(`${BASE}/admin`),

  createSection: (data) => apiClient.post(`${BASE}/admin/sections`, data),
  updateSection: (id, data) => apiClient.put(`${BASE}/admin/sections/${id}`, data),
  setSectionActive: (id, isActive) => apiClient.patch(`${BASE}/admin/sections/${id}/active`, { is_active: isActive }),
  reorderSections: (ids) => apiClient.put(`${BASE}/admin/sections/order`, { ids }),
  deleteSection: (id) => apiClient.delete(`${BASE}/admin/sections/${id}`),

  createItem: (formData, onProgress) => sendItemForm('POST', `${BASE}/admin/items`, formData, onProgress),
  updateItem: (id, formData, onProgress) => sendItemForm('PUT', `${BASE}/admin/items/${id}`, formData, onProgress),
  setItemActive: (id, isActive) => apiClient.patch(`${BASE}/admin/items/${id}/active`, { is_active: isActive }),
  reorderItems: (sectionId, ids) => apiClient.put(`${BASE}/admin/items/order`, { section_id: sectionId, ids }),
  deleteItem: (id) => apiClient.delete(`${BASE}/admin/items/${id}`)
};

export default tutorialService;
