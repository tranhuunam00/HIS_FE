import api from './api';

/** Mục 3.1 – khám & dịch vụ tại nhà (điều phối) */
export const homeVisitService = {
  options: async () => (await api.get('/home-visits/patient/options')).data,
  list: async (params = {}) => (await api.get('/home-visits', { params })).data,
  get: async (id) => (await api.get(`/home-visits/${id}`)).data,
  create: async (data) => (await api.post('/home-visits/patient', data)).data,
  assign: async (id, data) => (await api.patch(`/home-visits/${id}/assign`, data)).data,
  setStatus: async (id, status, note) => (await api.patch(`/home-visits/${id}/status`, { status, note })).data,
  toggleChecklist: async (id, index, done) => (await api.patch(`/home-visits/${id}/checklist/${index}`, { done })).data,
  listPlans: async (patientId) => (await api.get('/home-visits/care-plans', { params: { patientId } })).data,
  createPlan: async (data) => (await api.post('/home-visits/care-plans', data)).data,
};

export const HOME_VISIT_STATUS_VIEW = {
  NEW: ['amber', 'Chờ phân công'],
  SCHEDULED: ['navy', 'Đã xếp lịch'],
  ON_THE_WAY: ['mint', 'Đang đến'],
  ARRIVED: ['mint', 'Đã đến nhà'],
  COMPLETED: ['green', 'Hoàn tất'],
  CANCELLED: ['outline', 'Đã hủy'],
  EMERGENCY_115: ['red', 'Cấp cứu – 115'],
};
