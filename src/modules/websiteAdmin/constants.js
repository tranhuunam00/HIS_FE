/** Hằng số màn quản trị website D-CARE (khớp website.constants.ts backend). */
import { REGIONS } from '../website/data/regions';

export const CONTENT_KIND_LABELS = {
  ARTICLE: 'Bài viết',
  SEASON: 'Cẩm nang theo mùa',
  INFOGRAPHIC: 'Infographic',
  FAQ: 'Câu hỏi thường gặp',
  GUIDE: 'Hướng dẫn',
  POLICY: 'Chính sách',
  QUALITY_PROCESS: 'Quy trình chất lượng',
  SERVICE_LINE: 'Nhóm dịch vụ',
};

export const PARTNER_TYPE_LABELS = {
  SPECIALIST: 'Bác sĩ chuyên khoa',
  HOSPITAL: 'Bệnh viện',
  CLINIC: 'Phòng khám',
  PHARMACY: 'Quầy thuốc',
};

export const PARTNER_FLAGS = [
  { key: 'acceptsReferral', label: 'Nhận chuyển tuyến' },
  { key: 'acceptsInsurance', label: 'BHYT' },
  { key: 'open24h', label: '24/7' },
  { key: 'homeDelivery', label: 'Giao thuốc' },
];

export const SUPPORT_TOPIC_LABELS = {
  BOOKING: 'Lịch hẹn',
  PAYMENT: 'Thanh toán',
  INSURANCE: 'Bảo hiểm y tế',
  RESULT: 'Kết quả & hồ sơ',
  MEMBERSHIP: 'Gói thành viên',
  PARTNERSHIP: 'Đăng ký hợp tác',
  RECRUITMENT: 'Tuyển dụng',
  OTHER: 'Khác',
};

/** Nhãn miền dùng chung với website (data/regions.js). */
export const REGION_LABELS = Object.fromEntries(REGIONS.map((r) => [r.key, r.label]));

/** Khóa cấu hình site_settings và ý nghĩa. */
export const SETTING_KEYS = [
  { key: 'contact', label: 'Liên hệ', hint: 'Hotline, email, địa chỉ, giờ làm việc, mạng xã hội' },
  { key: 'about', label: 'Giới thiệu', hint: 'Sứ mệnh, tầm nhìn, giá trị cốt lõi' },
  { key: 'history', label: 'Lịch sử', hint: 'Các mốc phát triển' },
  { key: 'leaders', label: 'Ban lãnh đạo', hint: 'Danh sách lãnh đạo' },
  { key: 'legal', label: 'Pháp lý', hint: 'Giấy phép, mã số doanh nghiệp' },
];

/** Chức danh nhân viên được hiển thị ở danh bạ bác sĩ công khai. */
export const DOCTOR_TITLE = 'DOCTOR';

export const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));

/** Tag antd hiển thị nhãn theo bảng. */
export const labelOf = (labels, key) => labels[key] ?? key ?? '—';

export const JSON_INDENT = 2;

/** Thông báo lỗi từ API (Nest trả message là chuỗi hoặc mảng lỗi validate). */
export const apiError = (err, fallback) => {
  const msg = err?.response?.data?.message;
  return (Array.isArray(msg) ? msg.join('; ') : msg) || fallback;
};
