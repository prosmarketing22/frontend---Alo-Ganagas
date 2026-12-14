import { apiClient } from './apiClient.js';

const BASE_ENDPOINT = '/customers';

/** "?a=1&b=2" con solo los parámetros que tienen valor */
const toQuery = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.append(key, value);
  });
  const text = query.toString();
  return text ? `?${text}` : '';
};

export const customerService = {
  /**
   * Listado con filtros: page, limit, sort, search, customer_type, loyalty_level, status,
   * has_debt, follow_up, payment_behavior, payment_condition, registered_by, date_from, date_to
   */
  async getAll(params = {}) {
    return apiClient.get(BASE_ENDPOINT + toQuery(params));
  },

  async getStats() {
    return apiClient.get(BASE_ENDPOINT + '/stats');
  },

  /** Usuarios que registraron clientes (con su cantidad) en un rango de fechas */
  async getRegistrars(params = {}) {
    return apiClient.get(BASE_ENDPOINT + '/registrars' + toQuery(params));
  },

  // ---------- Vista 360 ----------
  async getProfile(id) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/profile`);
  },

  /** Al registrar un pedido: comportamiento de pago, crédito y hábitos de compra */
  async getOrderContext(id) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/order-context`);
  },

  async getHistory(id, params = {}) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/history` + toQuery(params));
  },

  async getCreditLedger(id) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/credit-ledger`);
  },

  async getOrders(id, params = {}) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/orders` + toQuery(params));
  },

  async getWallet(id, params = {}) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/wallet` + toQuery(params));
  },

  async getLoans(id) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/loans`);
  },

  async getList(filters = {}) {
    const params = new URLSearchParams();
    if (filters.with_credit_only) {
      params.append('with_credit_only', 'true');
    }
    if (filters.include_inactive) {
      params.append('include_inactive', 'true');
    }
    const queryString = params.toString();
    return apiClient.get(BASE_ENDPOINT + '/list' + (queryString ? '?' + queryString : ''));
  },

  async getById(id) {
    return apiClient.get(BASE_ENDPOINT + '/' + id);
  },

  async create(data) {
    return apiClient.post(BASE_ENDPOINT, data);
  },

  async update(id, data) {
    return apiClient.put(BASE_ENDPOINT + '/' + id, data);
  },

  async delete(id) {
    return apiClient.delete(BASE_ENDPOINT + '/' + id);
  },

  async getReferrals(id) {
    return apiClient.get(BASE_ENDPOINT + '/' + id + '/referrals');
  },

  async getByReferralCode(code) {
    return apiClient.get(BASE_ENDPOINT + '/by-code/' + code);
  },

  async updateLoyaltyLevel(id, loyalty_level) {
    return apiClient.put(BASE_ENDPOINT + '/' + id + '/loyalty-level', { loyalty_level });
  },

  async getBirthdays(month) {
    const queryParams = new URLSearchParams();
    if (month) queryParams.append('month', month);
    const endpoint = BASE_ENDPOINT + '/birthdays' + (queryParams.toString() ? '?' + queryParams.toString() : '');
    return apiClient.get(endpoint);
  },

  // Precios especiales del cliente
  async getSpecialPrices(id) {
    return apiClient.get(BASE_ENDPOINT + '/' + id + '/prices');
  },

  async addSpecialPrice(customerId, productId, price, specialPoints = null) {
    return apiClient.post(BASE_ENDPOINT + '/' + customerId + '/prices', {
      product_id: productId,
      price,
      special_points: specialPoints
    });
  },

  async upsertSpecialPrice(customerId, productId, price, specialPoints = null) {
    return apiClient.put(BASE_ENDPOINT + '/' + customerId + '/prices', {
      product_id: productId,
      price,
      special_points: specialPoints
    });
  },

  async updateSpecialPrice(customerId, priceId, price, specialPoints = null) {
    return apiClient.put(BASE_ENDPOINT + '/' + customerId + '/prices/' + priceId, {
      price,
      special_points: specialPoints
    });
  },

  async deleteSpecialPrice(customerId, priceId) {
    return apiClient.delete(BASE_ENDPOINT + '/' + customerId + '/prices/' + priceId);
  },

  // Balones que usa el cliente por cocina («BALÓN QUE USAS» en la tienda de la App)
  /** { kitchens: [{ kitchen_name, product_id, label, product_status }], options, limits } */
  async getKitchenBalloons(id) {
    return apiClient.get(`${BASE_ENDPOINT}/${id}/kitchen-balloons`);
  },

  /** Reemplaza la lista completa (solo GERENTE): [{ kitchen_name, product_id }] */
  async saveKitchenBalloons(id, kitchens) {
    return apiClient.put(`${BASE_ENDPOINT}/${id}/kitchen-balloons`, { kitchens });
  },

  async checkPendingLoans(id) {
    return apiClient.get(BASE_ENDPOINT + '/' + id + '/pending-loans');
  },

  async deactivate(id) {
    return apiClient.patch(BASE_ENDPOINT + '/' + id + '/deactivate');
  },

  async activate(id) {
    return apiClient.patch(BASE_ENDPOINT + '/' + id + '/activate');
  }
};
