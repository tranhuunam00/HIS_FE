import api from './api';

/** Kết nối D-RADS (đọc kết quả CĐHA). Hợp đồng: HIS-BE-DAO-CARE/docs/dcare/KET-NOI-DRADS.md */
const BASE = '/integrations/drads';

export const integrationService = {
  /** [Đọc]: backend tạo/cập nhật ca trên D-RADS, trả link mở dùng 1 lần (60 giây). */
  openDradsReadSession: async (orderItemId) => (await api.post(`${BASE}/order-items/${orderItemId}/read-session`)).data,
  /** { enabled cho chi nhánh, items: trạng thái D-RADS + kết quả mới nhất của các dòng chỉ định } */
  getDradsItemStates: async (orderItemIds, branchId) =>
    (await api.get(`${BASE}/order-items`, { params: { ids: orderItemIds.join(','), branchId } })).data,

  getDradsConfig: async () => (await api.get(`${BASE}/config`)).data,
  updateDradsConfig: async (data) => (await api.put(`${BASE}/config`, data)).data,
  getDradsCatalog: async () => (await api.get(`${BASE}/config/catalog`)).data,
  getDradsServiceMappings: async () => (await api.get(`${BASE}/config/service-mappings`)).data,
  saveDradsServiceMapping: async (serviceId, data) => (await api.put(`${BASE}/config/service-mappings/${serviceId}`, data)).data,
  deleteDradsServiceMapping: async (serviceId) => api.delete(`${BASE}/config/service-mappings/${serviceId}`),
};
