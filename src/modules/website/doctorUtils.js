import { DOCTOR_ART } from './data/site';

/** Ảnh bác sĩ: ảnh thật nếu có, không thì ảnh minh họa theo giới tính (xoay vòng để không trùng). */
export const doctorArtOf = (d, i = 0) => {
  if (d?.avatarUrl) return d.avatarUrl;
  const list = DOCTOR_ART[d?.gender] || [...DOCTOR_ART.FEMALE, ...DOCTOR_ART.MALE];
  return list[i % list.length];
};

export const primaryAssignment = (d) => (d?.assignments || []).find((a) => a.isPrimary) || d?.assignments?.[0] || null;

/** "Nội khoa · Cơ sở Hà Nội" */
export const doctorLine = (d) => {
  const a = primaryAssignment(d);
  return [a?.specialtyName, a?.branchName].filter(Boolean).join(' · ');
};
