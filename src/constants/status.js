import dayjs from 'dayjs';

/**
 * Nhãn + màu của mọi trạng thái nghiệp vụ, khớp với backend
 * (HIS-BE-DAO-CARE/src/common/constants/workflow.constants.ts).
 * color là preset của antd Tag: green | blue | gold | orange | red | purple | cyan | default.
 */

export const APPOINTMENT_STATUS_META = {
  BOOKED: { label: 'Đã đặt', color: 'blue' },
  CONFIRMED: { label: 'Đã xác nhận', color: 'cyan' },
  CHECKED_IN: { label: 'Đã tiếp đón', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

/** Hình thức khám của lịch hẹn (VISIT_MODE ở backend). */
export const VISIT_MODE_META = {
  CLINIC: { label: 'Tại phòng khám', color: 'default' },
  HOME: { label: 'Tại nhà', color: 'orange' },
  REHAB: { label: 'Phục hồi chức năng', color: 'purple' },
  REMOTE: { label: 'Từ xa', color: 'geekblue' },
};

export const VISIT_STATUS_META = {
  ADMITTED: { label: 'Mới tiếp đón', color: 'blue' },
  WAITING: { label: 'Đang chờ', color: 'gold' },
  WAITING_CLINICAL_EXAM: { label: 'Chờ khám', color: 'gold' },
  IN_CLINICAL_EXAM: { label: 'Đang khám', color: 'cyan' },
  CLINICAL_EXAM_DONE: { label: 'Khám xong', color: 'green' },
  PENDING_PAYMENT: { label: 'Chờ thanh toán', color: 'orange' },
  WAITING_SERVICE: { label: 'Chờ thực hiện CLS', color: 'gold' },
  IN_SERVICE: { label: 'Đang thực hiện CLS', color: 'cyan' },
  ALL_SERVICES_DONE: { label: 'Xong CLS', color: 'green' },
  WAITING_RESULTS: { label: 'Chờ kết quả', color: 'purple' },
  WAITING_CONCLUSION: { label: 'Chờ kết luận', color: 'gold' },
  IN_CONCLUSION: { label: 'Đang kết luận', color: 'cyan' },
  COMPLETED: { label: 'Hoàn tất', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

export const ORDER_STATUS_META = {
  PENDING: { label: 'Chờ thanh toán', color: 'orange' },
  PAID: { label: 'Đã thanh toán', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

export const ORDER_ITEM_STATUS = {
  PENDING: 'PENDING',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

export const ORDER_ITEM_STATUS_META = {
  PENDING: { label: 'Chờ thực hiện', color: 'gold' },
  IN_PROGRESS: { label: 'Đang thực hiện', color: 'cyan' },
  COMPLETED: { label: 'Hoàn thành', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

export const PAYMENT_STATUS_META = {
  SUCCESS: { label: 'Thành công', color: 'green' },
  FAILED: { label: 'Thất bại', color: 'red' },
};

export const ACTIVE_STATUS_META = {
  true: { label: 'Đang hoạt động', color: 'green' },
  false: { label: 'Ngừng hoạt động', color: 'default' },
};

export const PRIORITY_META = {
  EMERGENCY: { label: 'Cấp cứu', color: 'red', hex: '#ff4d4f' },
  PRIORITY: { label: 'Ưu tiên', color: 'orange', hex: '#fa8c16' },
  REGULAR: { label: 'Thường', color: 'green', hex: '#52c41a' },
};

const PRIORITY_RANK = { EMERGENCY: 0, PRIORITY: 1, REGULAR: 2 };

/**
 * Thứ tự gọi khám: trong cùng một ngày Cấp cứu → Ưu tiên → Thường, cùng mức thì theo số thứ tự;
 * khác ngày thì ngày trước đứng trước.
 */
export function compareVisitQueue(a, b) {
  const dayA = a.createdAt ? dayjs(a.createdAt).format('YYYY-MM-DD') : '';
  const dayB = b.createdAt ? dayjs(b.createdAt).format('YYYY-MM-DD') : '';
  if (dayA !== dayB) return dayA < dayB ? -1 : 1;
  const rank = (PRIORITY_RANK[a.priorityLevel] ?? PRIORITY_RANK.REGULAR) - (PRIORITY_RANK[b.priorityLevel] ?? PRIORITY_RANK.REGULAR);
  return rank || (a.queueNumber || 0) - (b.queueNumber || 0);
}

/** Đăng ký gói thành viên từ website (khớp REGISTRATION_STATUS backend). */
export const REGISTRATION_STATUS_META = {
  NEW: { label: 'Mới', color: 'blue' },
  CONTACTED: { label: 'Đã liên hệ', color: 'gold' },
  ACTIVE: { label: 'Đang phụ trách', color: 'green' },
  CANCELLED: { label: 'Đã hủy', color: 'default' },
};

/** Yêu cầu hỗ trợ từ website (khớp SUPPORT_STATUS backend). */
export const SUPPORT_STATUS_META = {
  NEW: { label: 'Mới', color: 'blue' },
  IN_PROGRESS: { label: 'Đang xử lý', color: 'gold' },
  RESOLVED: { label: 'Đã xử lý', color: 'green' },
};

/** Trạng thái ca trên D-RADS (mã trong hợp đồng kết nối). */
export const DRADS_STATUS_META = {
  NEW: { label: 'D-RADS: Mới', color: 'default' },
  CONSULTATION: { label: 'D-RADS: Hội chẩn', color: 'purple' },
  IN_PROCESSING: { label: 'D-RADS: Đang đọc', color: 'blue' },
  READ_DONE: { label: 'D-RADS: Đọc xong', color: 'cyan' },
  WAIT_VERIFY: { label: 'D-RADS: Chờ duyệt', color: 'gold' },
  VERIFIED: { label: 'D-RADS: Đã duyệt', color: 'green' },
  CANCELLED: { label: 'D-RADS: Đã hủy', color: 'default' },
};
