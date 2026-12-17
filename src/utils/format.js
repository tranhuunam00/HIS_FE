import dayjs from 'dayjs';

export const DATE_FORMAT = 'DD/MM/YYYY';
export const DATE_TIME_FORMAT = 'DD/MM/YYYY HH:mm';
export const API_DATE_FORMAT = 'YYYY-MM-DD';
export const EMPTY_TEXT = '—';

/** dd/mm/yyyy theo chuẩn skill.md. */
export const formatDate = (value) => (value ? dayjs(value).format(DATE_FORMAT) : EMPTY_TEXT);

export const formatDateTime = (value) => (value ? dayjs(value).format(DATE_TIME_FORMAT) : EMPTY_TEXT);

export const formatTime = (value) => (value ? String(value).slice(0, 5) : EMPTY_TEXT);

/** Tuổi tròn năm, bỏ qua ngày sinh mặc định 01/01/1900. */
export const getAge = (dob) => {
  if (!dob) return null;
  const d = dayjs(dob);
  if (!d.isValid() || d.year() <= 1900) return null;
  return dayjs().diff(d, 'year');
};

export const formatCurrency = (value) =>
  `${Number(value || 0).toLocaleString('vi-VN')}đ`;

export const GENDER_LABEL = {
  MALE: 'Nam',
  FEMALE: 'Nữ',
  OTHER: 'Khác',
};

/** Thêm "BS." trước tên nếu tên chưa có danh xưng (tránh "BS. BS. ..."). */
export const withDoctorTitle = (name) => {
  const n = String(name || '').trim();
  if (!n) return '';
  return /^(BS|ThS|TS|PGS|GS)\b|^BS\./i.test(n) ? n : `BS. ${n}`;
};
