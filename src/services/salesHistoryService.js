import { apiClient } from './apiClient';

/**
 * Query string del historial de ventas (mismos filtros para listado, totales y exportación).
 * filtros: customer_id, product_ids [], sale_type, start_date, end_date, status,
 *          payment_status, page, limit
 */
const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  const set = (key, value) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  };

  set('customer_id', params.customer_id);
  if (Array.isArray(params.product_ids) && params.product_ids.length > 0) {
    set('product_ids', params.product_ids.join(','));
  }
  set('sale_type', params.sale_type);
  set('date_from', params.start_date);
  set('date_to', params.end_date);
  set('order_status', params.status);
  set('payment_status', params.payment_status);
  set('page', params.page);
  set('limit', params.limit);

  const text = query.toString();
  return text ? `?${text}` : '';
};

const salesHistoryService = {
  /** Pedidos paginados con el detalle de sus productos */
  getAll: (params = {}) => apiClient.get(`/sales/history${toQuery(params)}`),

  /** Totales de las tarjetas y resumen del cliente seleccionado */
  getStats: (params = {}) => {
    const { page, limit, ...filters } = params;
    return apiClient.get(`/sales/stats${toQuery(filters)}`);
  },

  /** Datos para Excel con los mismos filtros */
  exportToExcel: (params = {}) => {
    const { page, limit, ...filters } = params;
    return apiClient.get(`/sales/export${toQuery(filters)}`);
  },

  getById: (id) => apiClient.get(`/orders/${id}`)
};

export default salesHistoryService;
