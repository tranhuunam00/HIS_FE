import axios from 'axios';
import api from './api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

/** Module Care (D-CARE Pro): bảng điều khiển hộ, bệnh án hộ gia đình, chuyển tuyến & hồi chuyển. */
export const careService = {
  getPanel: async (params = {}) => (await api.get('/care/panel', { params })).data,
  getChart: async (patientId) => (await api.get(`/care/patients/${patientId}/chart`)).data,
  updateAlert: async (alertId, data) => (await api.patch(`/care/alerts/${alertId}`, data)).data,

  listReferrals: async (params = {}) => (await api.get('/care/referrals', { params })).data,
  createReferral: async (data) => (await api.post('/care/referrals', data)).data,
  reviewReferral: async (id, note) => (await api.post(`/care/referrals/${id}/review`, { note })).data,
  remindReferral: async (id) => (await api.post(`/care/referrals/${id}/remind`)).data,

  getHousehold: async (id) => (await api.get(`/care/households/${id}`)).data,
  updateMember: async (memberId, data) => (await api.patch(`/care/household-members/${memberId}`, data)).data,

  listVaccinations: async (patientId) => (await api.get(`/care/patients/${patientId}/vaccinations`)).data,
  addVaccination: async (patientId, data) => (await api.post(`/care/patients/${patientId}/vaccinations`, data)).data,
  listScreenings: async (patientId) => (await api.get(`/care/patients/${patientId}/screenings`)).data,
  addScreening: async (patientId, data) => (await api.post(`/care/patients/${patientId}/screenings`, data)).data,
  listVitals: async (patientId, params = {}) => (await api.get(`/care/patients/${patientId}/vitals`, { params })).data,

  /* Gọi hỏi thăm 48h sau khám (mục 2.6) */
  listFollowUpCalls: async (status) => (await api.get('/care/follow-up-calls', { params: { status } })).data,
  updateFollowUpCall: async (id, data) => (await api.patch(`/care/follow-up-calls/${id}`, data)).data,

  /* Hồ sơ cá nhân nhân viên (trang 60–61) */
  getMyProfile: async () => (await api.get('/care/me/profile')).data,
  updateMyProfile: async (data) => (await api.patch('/care/me/profile', data)).data,
  submitProfileChange: async (section, payload) => (await api.post('/care/me/profile/changes', { section, [section.toLowerCase()]: payload })).data,
  cancelProfileChange: async (id) => api.delete(`/care/me/profile/changes/${id}`),
  listProfileChanges: async (status) => (await api.get('/care/staff-profile-changes', { params: { status } })).data,
  reviewProfileChange: async (id, approve, note) => (await api.post(`/care/staff-profile-changes/${id}/review`, { approve, note })).data,
  uploadFile: async (file) => {
    const form = new FormData();
    form.append('file', file);
    return (await api.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data.url;
  },

  listPartners: async () => {
    const res = await api.get('/website/partners').catch(() => ({ data: [] }));
    const list = Array.isArray(res.data) ? res.data : res.data?.items || [];
    return list.filter((p) => p.acceptsReferral !== false && p.type !== 'PHARMACY');
  },
};

/** Cổng đối tác: không đăng nhập, dùng mã liên kết + OTP (không gửi token nhân viên). */
const partnerApi = axios.create({ baseURL: `${API_BASE}/care/partner/referrals` });
export const partnerReferralService = {
  peek: async (token) => (await partnerApi.get(`/${token}`)).data,
  open: async (token, otp) => (await partnerApi.post(`/${token}/open`, { otp })).data,
  counter: async (token, data) => (await partnerApi.post(`/${token}/counter`, data)).data,
  upload: async (token, otp, file) => {
    const form = new FormData();
    form.append('otp', otp);
    form.append('file', file);
    return (await partnerApi.post(`/${token}/upload`, form)).data;
  },
};
