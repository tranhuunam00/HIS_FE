/** Lựa chọn của luồng đặt lịch trên website (dùng chung ý nghĩa với app bệnh nhân). */

export const BOOKING_MODES = [
  { key: 'clinic', code: 'CLINIC', title: 'Tại phòng khám', sub: 'Chi nhánh D-CARE gần nhất, không cần chờ lâu.' },
  { key: 'home', code: 'HOME', title: 'Tại nhà', sub: 'Bác sĩ / điều dưỡng đến khám, lấy mẫu xét nghiệm.' },
  { key: 'rehab', code: 'REHAB', title: 'Phục hồi chức năng', sub: 'Tập phục hồi tại nhà hoặc tại phòng khám.' },
  { key: 'remote', code: 'REMOTE', title: 'Tư vấn từ xa', sub: 'Chat, gọi thoại hoặc video với bác sĩ.' },
];

/** Nhãn hình thức khám theo mã backend (VISIT_MODE). */
export const VISIT_MODE_LABELS = { CLINIC: 'Tại phòng khám', HOME: 'Tại nhà', REHAB: 'Phục hồi chức năng', REMOTE: 'Từ xa' };

export const BOOKING_NEEDS = ['Khám bệnh', 'Tầm soát', 'Tiêm chủng', 'Bệnh mạn tính'];

export const BOOKING_STEPS = ['Hình thức', 'Bác sĩ & giờ', 'Thông tin', 'Xác nhận'];

export const SYMPTOM_CHIPS = ['Sốt', 'Ho, đau họng', 'Đau đầu', 'Huyết áp cao', 'Đau bụng', 'Tái khám', 'Khám định kỳ'];

/** Ô “Bạn cần” ở khối Đặt lịch nhanh trên Trang chủ → hình thức + nhu cầu. */
export const QUICK_NEEDS = [
  { label: 'Khám bệnh', mode: 'clinic', need: 'Khám bệnh' },
  { label: 'Tầm soát', mode: 'clinic', need: 'Tầm soát' },
  { label: 'Tiêm chủng', mode: 'clinic', need: 'Tiêm chủng' },
  { label: 'Khám tại nhà', mode: 'home', need: 'Khám bệnh' },
];

/** Khoảng thời gian ở Đặt lịch nhanh. */
export const QUICK_TIMES = [
  { key: 'today-evening', label: 'Hôm nay, sau 17:00', dayOffset: 0, after: '17:00' },
  { key: 'today', label: 'Hôm nay, giờ sớm nhất', dayOffset: 0 },
  { key: 'tomorrow-morning', label: 'Ngày mai, buổi sáng', dayOffset: 1, before: '12:00' },
  { key: 'tomorrow-afternoon', label: 'Ngày mai, buổi chiều', dayOffset: 1, after: '12:00' },
];

export const SLOT_MINUTES = 30;
export const DAYS_AHEAD = 7;
