/** Hằng số & định dạng dùng chung cho các màn D-CARE Pro. */

export const CARE_ROUTES = {
  PANEL: '/admin/care',
  CHART: '/admin/care/chart',
  REFERRALS: '/admin/care/referrals',
  FOLLOW_UP_CALLS: '/admin/care/follow-up-calls',
  HOME_VISITS: '/admin/care/home-visits',
  PREVENTION: '/admin/care/prevention',
  TELEHEALTH: '/admin/care/telehealth',
  REPORTS: '/admin/care/reports',
  PROFILE: '/admin/care/profile',
  PROFILE_CHANGES: '/admin/care/profile-changes',
  APPOINTMENTS: '/admin/appointments',
  PARTNER_PORTAL: '/partner/referral',
};

export const TIER = {
  RED: { label: 'Đỏ', pill: 'red' },
  YELLOW: { label: 'Vàng', pill: 'amber' },
  GREEN: { label: 'Xanh', pill: 'green' },
};

export const REFERRAL_STATUS_VIEW = {
  SENT: { label: 'Đã gửi · chưa đến khám', pill: 'navy' },
  VIEWED: { label: 'Đối tác đã mở hồ sơ', pill: 'navy' },
  COUNTER_REFERRED: { label: 'Đã hồi chuyển · chờ rà soát', pill: 'amber' },
  COUNTER_REFERRED_PATIENT: { label: 'Đã hồi chuyển · người bệnh tải lên', pill: 'amber' },
  REVIEWED: { label: 'Đã rà soát · khép vòng', pill: 'green' },
  CANCELLED: { label: 'Đã huỷ', pill: 'outline' },
};

export const referralStatusView = (r) =>
  r.status === 'COUNTER_REFERRED' && r.counterSource === 'PATIENT'
    ? REFERRAL_STATUS_VIEW.COUNTER_REFERRED_PATIENT
    : REFERRAL_STATUS_VIEW[r.status] || { label: r.status, pill: 'outline' };

export const PRIORITY_OPTIONS = [
  { value: 'ROUTINE', label: 'Thường quy' },
  { value: 'PRIORITY', label: 'Ưu tiên (trong 72 giờ)' },
  { value: 'URGENT', label: 'Khẩn (trong 24 giờ)' },
];
export const PRIORITY_LABEL = { ROUTINE: 'Thường quy', PRIORITY: 'Ưu tiên', URGENT: 'Khẩn' };

export const SPECIALTIES = ['Tim mạch', 'Nội tiết', 'Thần kinh', 'Thận – Tiết niệu', 'Mắt'];

const pad = (n) => String(n).padStart(2, '0');
export const ddmm = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
};
export const ddmmyyyy = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
export const hhmm = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const todayLabel = (d = new Date()) => `${WEEKDAYS[d.getDay()]}, ${ddmm(d)}`;

export const initials = (name = '') =>
  name
    .replace(/^(ThS\.|TS\.|BSCKI+\.|BS\.|ĐD\.|KTV\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

export const genderLabel = (g) => (g === 'FEMALE' ? 'Nữ' : g === 'MALE' ? 'Nam' : 'Khác');

/** Còn x phút / Quá SLA x phút. */
export const slaText = (minutes) => {
  if (minutes == null) return null;
  return minutes >= 0 ? `Còn ${minutes} phút` : `Quá SLA ${Math.abs(minutes)} phút`;
};

export const vitalText = (v) => {
  if (!v) return '—';
  if (v.type === 'BLOOD_PRESSURE') return `${v.systolic}/${v.diastolic}`;
  return String(v.value).replace('.', ',');
};

export const apiError = (err, fallback) => {
  const m = err?.response?.data?.message;
  return Array.isArray(m) ? m.join(', ') : m || fallback;
};

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');
export const assetUrl = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:') || url.startsWith('blob:')) return url;
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

/* ---------- Hồ sơ cá nhân nhân viên (trang 60–61), khớp BE staff-profile.constants ---------- */
export const PROFILE_OPTIONS = {
  academicTitles: [
    { value: '', label: 'Không' },
    { value: 'PGS', label: 'Phó Giáo sư' },
    { value: 'GS', label: 'Giáo sư' },
  ],
  degrees: [
    { value: 'BS', label: 'Bác sĩ' },
    { value: 'ThS', label: 'Thạc sĩ' },
    { value: 'TS', label: 'Tiến sĩ' },
    { value: 'CN', label: 'Cử nhân' },
  ],
  specialtyLevels: [
    { value: '', label: 'Không' },
    { value: 'CKI', label: 'Chuyên khoa I' },
    { value: 'CKII', label: 'Chuyên khoa II' },
    { value: 'BSNT', label: 'Bác sĩ nội trú' },
  ],
  specialtyGroups: ['Y học gia đình', 'Nội khoa', 'Nhi khoa', 'Sản phụ khoa', 'Tim mạch', 'Nội tiết', 'Thần kinh', 'Hô hấp', 'Tiêu hoá', 'Cơ xương khớp', 'Da liễu', 'Y học cổ truyền'],
  focusAreas: ['Bệnh mạn tính không lây', 'Chăm sóc người cao tuổi', 'Sức khỏe trẻ em', 'Sức khỏe phụ nữ', 'Chăm sóc giảm nhẹ', 'Chăm sóc tại nhà'],
  maxFocus: 3,
};
export const PROFILE_SECTION_LABEL = {
  ACADEMIC: 'Học hàm, học vị',
  SPECIALTY: 'Chuyên khoa',
  LICENSE: 'Giấy phép hành nghề',
  SELF: 'Thông tin tự cập nhật',
};
export const PROFILE_STATUS_LABEL = {
  PENDING: ['amber', 'Chờ duyệt'],
  APPROVED: ['green', 'Đã duyệt'],
  REJECTED: ['red', 'Từ chối'],
  CANCELLED: ['outline', 'Đã huỷ'],
};
/** Tên trường hiển thị trong nhật ký thay đổi. */
export const PROFILE_FIELD_LABEL = {
  phone: 'SĐT công việc',
  email: 'Email công việc',
  address: 'Địa chỉ',
  nickname: 'Tên thường gọi',
  avatarUrl: 'Ảnh đại diện',
  bio: 'Giới thiệu',
  languages: 'Ngôn ngữ',
  expertise: 'Thế mạnh',
  practiceSinceYear: 'Năm hành nghề',
  isAcceptingFamilies: 'Nhận hộ mới',
  otherWorkplaces: 'Nơi làm việc khác',
};

/** Danh xưng "ThS.BS.CKI" — khớp professionalPrefix ở BE. */
export function professionalPrefix({ academicTitle, degree, specialtyLevel, isDoctor }) {
  const parts = [academicTitle, degree];
  if (isDoctor && degree !== 'BS') parts.push('BS');
  parts.push(specialtyLevel);
  return parts.filter(Boolean).join('.');
}

/** Hạn giấy phép: cấp từ 01/01/2024 thời hạn 5 năm; trước đó không thời hạn. */
export function licenseExpiry(issuedDate) {
  if (!issuedDate || issuedDate < '2024-01-01') return null;
  const d = new Date(`${issuedDate}T00:00:00`);
  d.setFullYear(d.getFullYear() + 5);
  return d;
}

/** Tóm tắt thay đổi của một yêu cầu để hiện trong lịch sử. */
export function describeChange(r) {
  const p = r.payload || {};
  if (r.section === 'SELF') return Object.keys(p).map((k) => PROFILE_FIELD_LABEL[k] || k).join(', ');
  if (r.section === 'ACADEMIC') return professionalPrefix({ ...p, isDoctor: true }) || 'Học vị';
  if (r.section === 'SPECIALTY') return [p.specialtyGroup, ...(p.focusAreas || [])].filter(Boolean).join(' · ');
  if (r.section === 'LICENSE') return `Số ${p.certificateNumber}`;
  return '';
}
