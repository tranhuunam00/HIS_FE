import { toDisplayUrl } from '../../utils/fileUrl';
import { DOCTOR_ART } from './data/site';

/** Ảnh bác sĩ: ảnh thật nếu có, không thì ảnh minh họa theo giới tính (xoay vòng để không trùng). */
export const doctorIllustration = (d, i = 0) => {
  const list = DOCTOR_ART[d?.gender] || [...DOCTOR_ART.FEMALE, ...DOCTOR_ART.MALE];
  return list[i % list.length];
};
export const doctorArtOf = (d, i = 0) => (d?.avatarUrl ? toDisplayUrl(d.avatarUrl) : doctorIllustration(d, i));

export const primaryAssignment = (d) => (d?.assignments || []).find((a) => a.isPrimary) || d?.assignments?.[0] || null;

/** "Nội khoa · Cơ sở Hà Nội" */
export const doctorLine = (d) => {
  const a = primaryAssignment(d);
  return [d?.specialtyGroup || a?.specialtyName, a?.branchName].filter(Boolean).join(' · ');
};

/** Học vị cũ ghép sẵn trình độ chuyên khoa (BSCKI) → tách như danh mục mới. */
const LEGACY_DEGREE = { BSCKI: ['BS', 'CKI'], BSCKII: ['BS', 'CKII'] };

/** Danh xưng "ThS.BS.CKI" từ học hàm/học vị đã duyệt (khớp hồ sơ cá nhân D-CARE Pro). */
export function doctorPrefix(d) {
  const [degree, legacyLevel] = LEGACY_DEGREE[d?.degree] || [d?.degree, null];
  const level = d?.specialtyLevel || legacyLevel;
  const parts = [d?.academicTitle, degree];
  if (d?.title === 'DOCTOR' && (d?.academicTitle || degree || level) && degree !== 'BS') parts.push('BS');
  parts.push(level);
  return parts.filter(Boolean).join('.');
}

/** Tên hiển thị: danh xưng đã duyệt + họ tên ("BS. Nguyễn Thu Hà", "ThS.BS.CKI Nguyễn Thu Hà"). */
export function doctorName(d) {
  const prefix = doctorPrefix(d);
  if (!prefix) return d?.fullName || '';
  const bare = String(d.fullName || '').replace(/^([\p{L}]+\.)+\s*/u, '');
  return `${prefix}${prefix.includes('.') ? '' : '.'} ${bare}`;
}

/** Chuyên khoa sâu đã duyệt, không có thì thế mạnh tự khai. */
export const doctorTags = (d) => (d?.focusAreas?.length ? d.focusAreas : d?.expertise || []);

/** Mức đầy đủ hồ sơ công khai: dùng để đưa bác sĩ có ảnh, giới thiệu, chuyên khoa lên trước. */
export const profileScore = (d) => [d?.avatarUrl, d?.bio, d?.specialtyGroup, d?.focusAreas?.length, d?.acceptingFamilies].filter(Boolean).length;
