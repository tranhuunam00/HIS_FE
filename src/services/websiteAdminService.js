import api from './api';

/** API quản trị nội dung website D-CARE (/website/admin/*). */
const BASE = '/website/admin';

export const websiteAdminService = {
  // Gói thành viên & quyền lợi
  getCatalog: async () => (await api.get(`${BASE}/packages`)).data,
  createPackage: async (data) => (await api.post(`${BASE}/packages`, data)).data,
  updatePackage: async (id, data) => (await api.put(`${BASE}/packages/${id}`, data)).data,
  createBenefit: async (data) => (await api.post(`${BASE}/benefits`, data)).data,
  updateBenefit: async (id, data) => (await api.put(`${BASE}/benefits/${id}`, data)).data,
  deleteBenefit: async (id) => api.delete(`${BASE}/benefits/${id}`),

  // Nội dung (thư viện, FAQ, hướng dẫn, chính sách, quy trình)
  getContents: async (params = {}) => (await api.get(`${BASE}/contents`, { params })).data,
  getContent: async (id) => (await api.get(`${BASE}/contents/${id}`)).data,
  createContent: async (data) => (await api.post(`${BASE}/contents`, data)).data,
  updateContent: async (id, data) => (await api.put(`${BASE}/contents/${id}`, data)).data,
  deleteContent: async (id) => api.delete(`${BASE}/contents/${id}`),

  // Cơ sở liên kết
  getPartners: async (params = {}) => (await api.get(`${BASE}/partners`, { params })).data,
  createPartner: async (data) => (await api.post(`${BASE}/partners`, data)).data,
  updatePartner: async (id, data) => (await api.put(`${BASE}/partners/${id}`, data)).data,
  deletePartner: async (id) => api.delete(`${BASE}/partners/${id}`),

  // Cấu hình website
  getSettings: async () => (await api.get(`${BASE}/settings`)).data,
  updateSetting: async (key, value) => (await api.put(`${BASE}/settings/${key}`, { value })).data,

  // Hồ sơ công khai
  getStaffProfiles: async () => (await api.get(`${BASE}/staff-profiles`)).data,
  updateStaffProfile: async (staffId, data) => (await api.put(`${BASE}/staff-profiles/${staffId}`, data)).data,
  getBranchProfiles: async () => (await api.get(`${BASE}/branch-profiles`)).data,
  updateBranchProfile: async (branchId, data) => (await api.put(`${BASE}/branch-profiles/${branchId}`, data)).data,

  // Đăng ký gói & yêu cầu hỗ trợ
  getRegistrations: async (params = {}) => (await api.get(`${BASE}/registrations`, { params })).data,
  updateRegistration: async (id, data) => (await api.patch(`${BASE}/registrations/${id}`, data)).data,
  getSupportRequests: async (params = {}) => (await api.get(`${BASE}/support-requests`, { params })).data,
  updateSupportRequest: async (id, data) => (await api.patch(`${BASE}/support-requests/${id}`, data)).data,
};
