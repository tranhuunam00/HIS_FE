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

export const BOOKING_STEPS = ['Dịch vụ', 'Nơi khám, bác sĩ & giờ', 'Thông tin', 'Xác nhận'];

/**
 * 4 nhóm dịch vụ ở bước 1 (thiết kế W4.3). Khám chuyên khoa lấy danh mục khám thật (dịch vụ EXAMINATION có chuyên khoa);
 * các nhóm còn lại là nhu cầu ghi vào ghi chú cho chi nhánh. `assigned`: chi nhánh phân công bác sĩ.
 */
export const BOOKING_GROUPS = [
  { key: 'home', title: 'Khám tại nhà', sub: 'Bác sĩ, điều dưỡng, kỹ thuật viên đến tận nhà.', mode: 'home', items: ['Khám bệnh tại nhà', 'Lấy máu xét nghiệm tại nhà', 'Siêu âm tại nhà', 'Thay băng, cắt chỉ', 'Chăm sóc vết thương', 'Tập phục hồi chức năng'] },
  { key: 'specialist', title: 'Khám chuyên khoa', sub: 'Các chuyên khoa tại phòng khám D-CARE.', mode: 'clinic', items: ['Khám bệnh'] },
  { key: 'general', title: 'Khám tổng quát', sub: 'Khám sức khỏe theo mẫu giấy của Bộ Y tế.', mode: 'clinic', assigned: true, items: ['KSK xin việc, học tập', 'KSK người dưới 18 tuổi', 'KSK lái xe', 'KSK định kỳ người lao động', 'KSK định kỳ lái xe ô tô', 'Khám đoàn doanh nghiệp'] },
  { key: 'remote', title: 'Khám từ xa', sub: 'Tư vấn chuyên khoa, đọc kết quả, gọi video.', mode: 'remote', items: ['Tư vấn chuyên khoa', 'Tư vấn kết quả xét nghiệm', 'Tư vấn kết quả chẩn đoán hình ảnh', 'Tư vấn kết quả nội soi', 'Tư vấn kết quả giải phẫu bệnh', 'Tư vấn trực tuyến (video call)'] },
];
/** Dịch vụ cần lưu ý điều kiện chi nhánh. */
export const BOOKING_ITEM_NOTES = {
  'KSK lái xe': 'Chỉ chi nhánh có tên trong danh sách cơ sở khám sức khỏe lái xe do Sở Y tế công bố.',
  'KSK định kỳ lái xe ô tô': 'Chỉ chi nhánh có tên trong danh sách cơ sở khám sức khỏe lái xe do Sở Y tế công bố.',
};
export const REHAB_ITEM = 'Tập phục hồi chức năng';

export const SYMPTOM_CHIPS = ['Sốt', 'Ho, đau họng', 'Đau đầu', 'Huyết áp cao', 'Đau bụng', 'Tái khám', 'Khám định kỳ'];

/** Ô “Bạn cần” ở khối Đặt lịch nhanh trên Trang chủ (thiết kế W1.1) → hình thức + nhu cầu. */
export const QUICK_NEEDS = [
  { label: 'Khám tại nhà', mode: 'home', need: 'Khám bệnh' },
  { label: 'Khám chuyên khoa', mode: 'clinic', need: 'Khám bệnh' },
  { label: 'Khám tổng quát', mode: 'clinic', need: 'Tầm soát' },
  { label: 'Khám từ xa', mode: 'remote', need: 'Khám bệnh' },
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

/** 12 nhóm chuyên khoa (thiết kế W3.2) và chuyên khoa sâu tiêu biểu. Bác sĩ thật lấy từ danh mục chuyên khoa ở backend. */
export const SPECIALTY_GROUPS = [
  ['Nội khoa', ['Tim mạch', 'Nội tiết – Đái tháo đường', 'Hô hấp', 'Tiêu hóa – Gan mật', 'Thận – Tiết niệu', 'Cơ xương khớp', 'Thần kinh', 'Lão khoa']],
  ['Ngoại khoa', ['Ngoại tổng quát', 'Ngoại tiêu hóa', 'Ngoại tiết niệu', 'Chấn thương chỉnh hình', 'Bỏng – Vết thương']],
  ['Sản khoa', ['Theo dõi thai kỳ', 'Phụ khoa', 'Siêu âm sản phụ khoa', 'Hỗ trợ sinh sản', 'Chăm sóc sau sinh']],
  ['Nhi khoa', ['Nhi sơ sinh', 'Nhi hô hấp', 'Nhi tiêu hóa', 'Dinh dưỡng nhi', 'Phát triển – tâm thần nhi', 'Tiêm chủng']],
  ['Nhãn khoa', ['Khúc xạ', 'Glôcôm', 'Đáy mắt – Võng mạc', 'Mắt trẻ em']],
  ['Tai mũi họng', ['Tai – Thính học', 'Mũi xoang', 'Họng – Thanh quản', 'Tai mũi họng nhi']],
  ['Răng hàm mặt', ['Nha khoa tổng quát', 'Chỉnh nha', 'Phục hình', 'Nha chu', 'Răng trẻ em']],
  ['Y học gia đình', ['Bệnh mạn tính không lây', 'Chăm sóc người cao tuổi', 'Sức khỏe trẻ em', 'Sức khỏe phụ nữ', 'Chăm sóc giảm nhẹ', 'Chăm sóc tại nhà']],
  ['Chẩn đoán hình ảnh', ['Siêu âm tổng quát', 'Siêu âm tim', 'X-quang', 'CT', 'MRI']],
  ['Giải phẫu bệnh', ['Mô bệnh học', 'Tế bào học', 'Hóa mô miễn dịch']],
  ['Xét nghiệm', ['Huyết học', 'Hóa sinh', 'Vi sinh', 'Miễn dịch', 'Lấy mẫu tại nhà']],
  ['Khác', ['Phục hồi chức năng', 'Y học cổ truyền', 'Da liễu', 'Tâm thần', 'Truyền nhiễm', 'Ung bướu', 'Dinh dưỡng lâm sàng', 'Gây mê hồi sức']],
].map(([name, subs]) => ({ name, subs }));

/** Thời gian ở form đặt lịch chuyên khoa (W3.2). */
export const SPECIALIST_TIMES = [
  { key: 'soon', label: 'Sớm nhất có thể', dayOffset: 0 },
  { key: 'tomorrow-morning', label: 'Sáng mai', dayOffset: 1, before: '12:00' },
  { key: 'tomorrow-afternoon', label: 'Chiều mai', dayOffset: 1, after: '12:00' },
  { key: 'other', label: 'Chọn ngày khác' },
];

/** So khớp tên nhóm chuyên khoa với danh mục thật (bỏ dấu, không phân biệt hoa thường; "Sản khoa" ↔ "Sản phụ khoa"). */
export const normName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
export function matchSpecialty(groupName, specialties) {
  const g = normName(groupName);
  return specialties.find((s) => normName(s.name) === g) || specialties.find((s) => normName(s.name).split(' ')[0] === g.split(' ')[0] && g.split(' ')[0] !== 'khac') || null;
}
