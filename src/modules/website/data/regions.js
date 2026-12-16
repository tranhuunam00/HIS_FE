/**
 * Địa giới hành chính cấp tỉnh sau sắp xếp 2025 (Nghị quyết 202/2025/QH15): 34 tỉnh, thành phố.
 * Dùng để xếp chi nhánh theo miền và hiện "địa bàn phục vụ" khi quản trị chưa nhập riêng cho chi nhánh.
 */

export const REGIONS = [
  { key: 'NORTH', label: 'Miền Bắc' },
  { key: 'CENTRAL', label: 'Miền Trung & Tây Nguyên' },
  { key: 'SOUTH', label: 'Miền Nam' },
];

/** [tỉnh mới, miền, các tỉnh cũ được gộp vào] */
const PROVINCES = [
  ['Hà Nội', 'NORTH', []],
  ['Hải Phòng', 'NORTH', ['Hải Dương']],
  ['Quảng Ninh', 'NORTH', []],
  ['Bắc Ninh', 'NORTH', ['Bắc Giang']],
  ['Hưng Yên', 'NORTH', ['Thái Bình']],
  ['Ninh Bình', 'NORTH', ['Hà Nam', 'Nam Định']],
  ['Phú Thọ', 'NORTH', ['Vĩnh Phúc', 'Hòa Bình']],
  ['Thái Nguyên', 'NORTH', ['Bắc Kạn']],
  ['Tuyên Quang', 'NORTH', ['Hà Giang']],
  ['Lào Cai', 'NORTH', ['Yên Bái']],
  ['Cao Bằng', 'NORTH', []],
  ['Lạng Sơn', 'NORTH', []],
  ['Lai Châu', 'NORTH', []],
  ['Điện Biên', 'NORTH', []],
  ['Sơn La', 'NORTH', []],
  ['Thanh Hóa', 'CENTRAL', []],
  ['Nghệ An', 'CENTRAL', []],
  ['Hà Tĩnh', 'CENTRAL', []],
  ['Quảng Trị', 'CENTRAL', ['Quảng Bình']],
  ['Huế', 'CENTRAL', ['Thừa Thiên Huế']],
  ['Đà Nẵng', 'CENTRAL', ['Quảng Nam']],
  ['Quảng Ngãi', 'CENTRAL', ['Kon Tum']],
  ['Gia Lai', 'CENTRAL', ['Bình Định']],
  ['Khánh Hòa', 'CENTRAL', ['Ninh Thuận']],
  ['Đắk Lắk', 'CENTRAL', ['Phú Yên']],
  ['Lâm Đồng', 'CENTRAL', ['Đắk Nông', 'Bình Thuận']],
  ['TP. Hồ Chí Minh', 'SOUTH', ['Bình Dương', 'Bà Rịa – Vũng Tàu']],
  ['Đồng Nai', 'SOUTH', ['Bình Phước']],
  ['Tây Ninh', 'SOUTH', ['Long An']],
  ['Đồng Tháp', 'SOUTH', ['Tiền Giang']],
  ['Vĩnh Long', 'SOUTH', ['Bến Tre', 'Trà Vinh']],
  ['Cần Thơ', 'SOUTH', ['Sóc Trăng', 'Hậu Giang']],
  ['An Giang', 'SOUTH', ['Kiên Giang']],
  ['Cà Mau', 'SOUTH', ['Bạc Liêu']],
];

/** Tên 34 tỉnh, thành phố hiện hành (dùng cho ô chọn tỉnh). */
export const PROVINCE_NAMES = PROVINCES.map(([name]) => name);

/** Tên tỉnh để so khớp: bỏ dấu, bỏ tiền tố TP./Tỉnh, gộp khoảng trắng và gạch nối. */
export const provinceKey = (p) =>
  String(p || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/^(tp\.?|thanh pho|tinh)\s*/i, '')
    .replace(/[\s–-]+/g, ' ')
    .trim()
    .toLowerCase();

const LOOKUP = new Map();
PROVINCES.forEach(([name, region, merged]) => {
  const entry = { name, region, merged };
  LOOKUP.set(provinceKey(name), entry);
  merged.forEach((old) => LOOKUP.set(provinceKey(old), entry));
});
LOOKUP.set(provinceKey('Hồ Chí Minh'), LOOKUP.get(provinceKey('TP. Hồ Chí Minh')));

/** Tỉnh (mới) chứa địa danh này, kể cả khi dữ liệu còn ghi tên tỉnh cũ. */
export const provinceInfo = (province) => LOOKUP.get(provinceKey(province)) || null;

/** Miền của chi nhánh: ưu tiên giá trị quản trị nhập, không có thì suy ra từ tỉnh. */
export const branchRegion = (b) => b?.region || provinceInfo(b?.province)?.region || null;

/** Địa bàn phục vụ: ưu tiên quản trị nhập; không có thì theo sắp xếp 2025. */
export function serviceAreaOf(b) {
  if (b?.serviceArea) return b.serviceArea;
  const info = provinceInfo(b?.province);
  if (!info) return null;
  return info.merged.length ? `Gộp ${[info.name, ...info.merged].join(', ')}` : 'Giữ nguyên';
}
