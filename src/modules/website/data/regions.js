/**
 * Địa giới hành chính cấp tỉnh sau sắp xếp 2025 (Nghị quyết 202/2025/QH15): 34 tỉnh, thành phố.
 * Dùng để xếp chi nhánh theo miền và hiện "địa bàn phục vụ" khi quản trị chưa nhập riêng cho chi nhánh.
 */

export const REGIONS = [
  { key: 'NORTH', label: 'Miền Bắc' },
  { key: 'CENTRAL', label: 'Miền Trung & Tây Nguyên' },
  { key: 'SOUTH', label: 'Miền Nam' },
];

/** [tỉnh mới, miền, các tỉnh cũ được gộp vào, [vĩ độ, kinh độ] trung tâm hành chính] */
const PROVINCES = [
  ['Hà Nội', 'NORTH', [], [21.028, 105.854]],
  ['Hải Phòng', 'NORTH', ['Hải Dương'], [20.845, 106.688]],
  ['Quảng Ninh', 'NORTH', [], [20.951, 107.08]],
  ['Bắc Ninh', 'NORTH', ['Bắc Giang'], [21.186, 106.076]],
  ['Hưng Yên', 'NORTH', ['Thái Bình'], [20.646, 106.051]],
  ['Ninh Bình', 'NORTH', ['Hà Nam', 'Nam Định'], [20.251, 105.975]],
  ['Phú Thọ', 'NORTH', ['Vĩnh Phúc', 'Hòa Bình'], [21.322, 105.402]],
  ['Thái Nguyên', 'NORTH', ['Bắc Kạn'], [21.594, 105.848]],
  ['Tuyên Quang', 'NORTH', ['Hà Giang'], [21.823, 105.214]],
  ['Lào Cai', 'NORTH', ['Yên Bái'], [22.486, 103.97]],
  ['Cao Bằng', 'NORTH', [], [22.666, 106.258]],
  ['Lạng Sơn', 'NORTH', [], [21.853, 106.761]],
  ['Lai Châu', 'NORTH', [], [22.396, 103.458]],
  ['Điện Biên', 'NORTH', [], [21.386, 103.023]],
  ['Sơn La', 'NORTH', [], [21.327, 103.914]],
  ['Thanh Hóa', 'CENTRAL', [], [19.807, 105.776]],
  ['Nghệ An', 'CENTRAL', [], [18.679, 105.681]],
  ['Hà Tĩnh', 'CENTRAL', [], [18.343, 105.906]],
  ['Quảng Trị', 'CENTRAL', ['Quảng Bình'], [16.816, 107.1]],
  ['Huế', 'CENTRAL', ['Thừa Thiên Huế'], [16.463, 107.59]],
  ['Đà Nẵng', 'CENTRAL', ['Quảng Nam'], [16.054, 108.202]],
  ['Quảng Ngãi', 'CENTRAL', ['Kon Tum'], [15.12, 108.792]],
  ['Gia Lai', 'CENTRAL', ['Bình Định'], [13.776, 109.224]],
  ['Khánh Hòa', 'CENTRAL', ['Ninh Thuận'], [12.238, 109.197]],
  ['Đắk Lắk', 'CENTRAL', ['Phú Yên'], [12.667, 108.038]],
  ['Lâm Đồng', 'CENTRAL', ['Đắk Nông', 'Bình Thuận'], [11.94, 108.458]],
  ['TP. Hồ Chí Minh', 'SOUTH', ['Bình Dương', 'Bà Rịa – Vũng Tàu'], [10.776, 106.701]],
  ['Đồng Nai', 'SOUTH', ['Bình Phước'], [10.945, 106.824]],
  ['Tây Ninh', 'SOUTH', ['Long An'], [10.536, 106.413]],
  ['Đồng Tháp', 'SOUTH', ['Tiền Giang'], [10.36, 106.36]],
  ['Vĩnh Long', 'SOUTH', ['Bến Tre', 'Trà Vinh'], [10.239, 105.957]],
  ['Cần Thơ', 'SOUTH', ['Sóc Trăng', 'Hậu Giang'], [10.045, 105.746]],
  ['An Giang', 'SOUTH', ['Kiên Giang'], [10.012, 105.08]],
  ['Cà Mau', 'SOUTH', ['Bạc Liêu'], [9.176, 105.15]],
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
PROVINCES.forEach(([name, region, merged, center]) => {
  const entry = { name, region, merged, center };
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

/**
 * Toạ độ chi nhánh: ưu tiên kinh/vĩ độ quản trị nhập; chưa có thì lấy trung tâm tỉnh
 * (approx = true, khoảng cách hiển thị dạng "~").
 */
export function branchCoords(b) {
  const lat = Number(b?.latitude);
  const lng = Number(b?.longitude);
  if (b?.latitude != null && b?.longitude != null && Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng, approx: false };
  const center = provinceInfo(b?.province)?.center;
  return center ? { lat: center[0], lng: center[1], approx: true } : null;
}

/** Khoảng cách đường chim bay (km) giữa 2 toạ độ. */
export function distanceKm(a, b) {
  const R = 6371;
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "1,2 km" / "~45 km". */
export const formatKm = (km, approx) => `${approx ? '~' : ''}${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km`;
