/**
 * Phân tích chuỗi QR chuẩn trên thẻ Căn cước công dân gắn chip (Việt Nam).
 * Định dạng chuẩn: soCCCD|soCMNDCu|hoVaTen|ddMMyyyy|gioiTinh|diaChiThuongTru|ngayCap
 * Một số thẻ không có CMND cũ: soCCCD||hoVaTen|ddMMyyyy|gioiTinh|diaChiThuongTru|ngayCap
 */
export function parseVietnamCccdQr(rawText) {
  const parts = String(rawText || '')
    .trim()
    .split('|');

  if (parts.length < 6) {
    throw new Error('Chuỗi QR CCCD không đủ trường dữ liệu (cần định dạng chuẩn phân cách bằng "|")');
  }

  const cccd = parts[0].replace(/\D/g, '');
  if (!/^\d{12}$/.test(cccd)) {
    throw new Error('Số CCCD trong mã QR phải gồm 12 chữ số');
  }

  const fullName = (parts[2] || '').trim();
  const rawDob = (parts[3] || '').replace(/\D/g, '');
  const genderText = (parts[4] || '').trim().toLowerCase();
  const address = (parts[5] || '').trim();

  if (!fullName) {
    throw new Error('Thiếu họ và tên trong mã QR CCCD');
  }

  let dobIso = null;
  if (rawDob.length === 8) {
    dobIso = `${rawDob.slice(4, 8)}-${rawDob.slice(2, 4)}-${rawDob.slice(0, 2)}`;
  }

  const gender = genderText === 'nam' ? 'MALE' : genderText === 'nữ' || genderText === 'nu' ? 'FEMALE' : 'OTHER';

  return {
    cccd,
    fullName,
    dobIso,
    gender,
    address,
  };
}
