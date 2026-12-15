import api from './api';

/** Bệnh án điện tử, tiền sử – dị ứng và đơn thuốc (module clinical của BE). */
export const clinicalService = {
  // === Tiền sử & dị ứng ===
  getClinicalProfile: async (patientId) => {
    const res = await api.get(`/patients/${patientId}/clinical-profile`);
    return res.data;
  },

  updateClinicalProfile: async (patientId, data) => {
    const res = await api.put(`/patients/${patientId}/clinical-profile`, data);
    return res.data;
  },

  addAllergy: async (patientId, data) => {
    const res = await api.post(`/patients/${patientId}/allergies`, data);
    return res.data;
  },

  deleteAllergy: async (patientId, allergyId) => {
    await api.delete(`/patients/${patientId}/allergies/${allergyId}`);
  },

  getPatientMedicalRecords: async (patientId) => {
    const res = await api.get(`/patients/${patientId}/medical-records`);
    return res.data;
  },

  // === Bệnh án theo lượt khám ===
  getVisitMedicalRecord: async (visitId) => {
    const res = await api.get(`/visits/${visitId}/medical-record`);
    return res.data;
  },

  saveMedicalRecord: async (visitId, data) => {
    const res = await api.put(`/visits/${visitId}/medical-record`, data);
    return res.data;
  },

  /** Lỗi 409 kèm `conflicts` khi thuốc trùng dị ứng của bệnh nhân. */
  savePrescription: async (visitId, data) => {
    const res = await api.put(`/visits/${visitId}/prescription`, data);
    return res.data;
  },

  finalizeMedicalRecord: async (visitId) => {
    const res = await api.post(`/visits/${visitId}/medical-record/finalize`);
    return res.data;
  },
};
