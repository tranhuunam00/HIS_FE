import axios from 'axios';
import api from './api';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const publicClient = axios.create({ baseURL: API_BASE });

export const realtimeService = {
  listConversations: (branchId) =>
    api.get('/realtime/conversations', { params: { branchId } }).then((r) => r.data),
  openConversation: (body) => api.post('/realtime/conversations', body).then((r) => r.data),
  listMessages: (id) => api.get(`/realtime/conversations/${id}/messages`).then((r) => r.data),
  sendMessage: (id, body) => api.post(`/realtime/conversations/${id}/messages`, body).then((r) => r.data),
  markRead: (id) => api.post(`/realtime/conversations/${id}/read`).then((r) => r.data),
  listSessions: () => api.get('/realtime/telehealth/sessions').then((r) => r.data),
  createSession: (body) => api.post('/realtime/telehealth/sessions', body).then((r) => r.data),
  getTranscript: (id) => api.get(`/realtime/telehealth/sessions/${id}/transcript`).then((r) => r.data),
  endSession: (id, body) => api.patch(`/realtime/telehealth/sessions/${id}/end`, body).then((r) => r.data),
  getPushStatus: () => api.get('/realtime/push-status').then((r) => r.data),
  listTelehealthConditions: () => api.get('/realtime/telehealth/conditions').then((r) => r.data),
  createTelehealthCondition: (body) => api.post('/realtime/telehealth/conditions', body).then((r) => r.data),
  updateTelehealthCondition: (id, body) => api.patch(`/realtime/telehealth/conditions/${id}`, body).then((r) => r.data),
  getIceServers: () => api.get('/realtime/ice-servers').then((r) => r.data),
  getRatingSummary: (doctorId) => api.get('/realtime/ratings/summary', { params: { doctorId } }).then((r) => r.data),
};

export const pharmacyService = {
  listWarehouses: (branchId) => api.get('/pharmacy/warehouses', { params: { branchId } }).then((r) => r.data),
  createWarehouse: (body) => api.post('/pharmacy/warehouses', body).then((r) => r.data),
  getInventory: (params) => api.get('/pharmacy/inventory', { params }).then((r) => r.data),
  importBatch: (body) => api.post('/pharmacy/imports', body).then((r) => r.data),
  adjustBatch: (body) => api.post('/pharmacy/adjustments', body).then((r) => r.data),
  listPrescriptions: (branchId) =>
    api.get('/pharmacy/prescriptions/pending', { params: { branchId } }).then((r) => r.data),
  dispense: (body) => api.post('/pharmacy/dispenses', body).then((r) => r.data),
  listMovements: (warehouseId) => api.get('/pharmacy/movements', { params: { warehouseId } }).then((r) => r.data),
  listDispenses: (branchId) => api.get('/pharmacy/dispenses', { params: { branchId } }).then((r) => r.data),
};

export const hubService = {
  getOverview: (periodMonth, branchId) =>
    api.get('/hub/overview', { params: { periodMonth, branchId } }).then((r) => r.data),
  upsertKpiTarget: (body) => api.put('/hub/kpi-targets', body).then((r) => r.data),
  listSalaryConfigs: () => api.get('/hub/salary-configs').then((r) => r.data),
  upsertSalaryConfig: (body) => api.put('/hub/salary-configs', body).then((r) => r.data),
  listPayrolls: (periodMonth, branchId) =>
    api.get('/hub/payrolls', { params: { periodMonth, branchId } }).then((r) => r.data),
  generatePayroll: (body) => api.post('/hub/payrolls/generate', body).then((r) => r.data),
  updatePayroll: (id, body) => api.patch(`/hub/payrolls/${id}`, body).then((r) => r.data),
  getCrm: () => api.get('/hub/crm').then((r) => r.data),
  createCampaign: (body) => api.post('/hub/crm/campaigns', body).then((r) => r.data),
};

export const corporateService = {
  listClients: () => api.get('/corporate/clients').then((r) => r.data),
  createClient: (body) => api.post('/corporate/clients', body).then((r) => r.data),
  listContracts: (branchId) => api.get('/corporate/contracts', { params: { branchId } }).then((r) => r.data),
  createContract: (body) => api.post('/corporate/contracts', body).then((r) => r.data),
  getContractDetail: (id) => api.get(`/corporate/contracts/${id}`).then((r) => r.data),
  importExaminees: (contractId, rows) =>
    api.post(`/corporate/contracts/${contractId}/examinees/import`, { rows }).then((r) => r.data),
  updateExaminee: (id, body) => api.patch(`/corporate/examinees/${id}`, body).then((r) => r.data),
  getPortalByToken: (token) => publicClient.get(`/corporate/portal/${encodeURIComponent(token)}`).then((r) => r.data),
};
