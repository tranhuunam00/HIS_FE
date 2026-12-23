import api from './api';

export const billingService = {
  getOrders: async (filters) => {
    const res = await api.get('/orders', { params: filters });
    return res.data;
  },

  getOrderByVisit: async (visitId) => {
    try {
      const res = await api.get(`/orders/by-visit/${visitId}`);
      return res.data;
    } catch (err) {
      if (err?.response?.status === 404) {
        const created = await api.post(`/orders/by-visit/${visitId}`);
        return created.data;
      }
      throw err;
    }
  },

  ensureOrderByVisit: async (visitId) => {
    const res = await api.post(`/orders/by-visit/${visitId}`);
    return res.data;
  },

  addOrderItem: async (orderId, itemData) => {
    const res = await api.post(`/orders/${orderId}/items`, itemData);
    return res.data;
  },

  /** Tệp kết quả cận lâm sàng (PDF/ảnh) của 1 dòng dịch vụ */
  listResultFiles: async (orderId, itemId) => {
    const res = await api.get(`/orders/${orderId}/items/${itemId}/attachments`);
    return res.data;
  },

  uploadResultFile: async (orderId, itemId, file) => {
    const form = new FormData();
    form.append('file', file);
    const res = await api.post(`/orders/${orderId}/items/${itemId}/attachments`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getResultFileLink: async (orderId, itemId, fileId) => {
    const res = await api.get(`/orders/${orderId}/items/${itemId}/attachments/${fileId}/link`);
    return res.data;
  },

  deleteResultFile: async (orderId, itemId, fileId) => {
    const res = await api.delete(`/orders/${orderId}/items/${itemId}/attachments/${fileId}`);
    return res.data;
  },

  updateOrderItem: async (orderId, itemId, itemData) => {
    const res = await api.patch(`/orders/${orderId}/items/${itemId}`, itemData);
    return res.data;
  },

  deleteOrderItem: async (orderId, itemId) => {
    const res = await api.delete(`/orders/${orderId}/items/${itemId}`);
    return res.data;
  },

  createPayment: async (paymentData) => {
    const res = await api.post('/payments', paymentData);
    return res.data;
  },

  getPaymentsByOrder: async (orderId) => {
    const res = await api.get(`/payments/by-order/${orderId}`);
    return res.data;
  },

  refundOrder: async (orderId, refundData) => {
    const res = await api.post(`/orders/${orderId}/refund`, refundData);
    return res.data;
  },
};
