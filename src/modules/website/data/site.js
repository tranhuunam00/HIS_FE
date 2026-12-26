/**
 * Nội dung tĩnh của website D-CARE (theo thiết kế PDF trang 1–5).
 * Liên hệ, gói, nội dung thư viện… lấy từ API /website/* (quản trị nhập ở /admin).
 */

/** Đường dẫn các trang website. */
export const WEB_ROUTES = {
  HOME: '/',
  BOOKING: '/dat-lich',
  LOGIN: '/dang-nhap',
  ACCOUNT: '/tai-khoan',
  PACKAGES: '/goi-dich-vu',
  HOME_CARE: '/kham-tai-nha',
  SPECIALIST: '/kham-chuyen-khoa',
  GENERAL: '/kham-tong-quat',
  TELEHEALTH: '/kham-tu-xa',
  DOCTORS: '/bac-si',
  BRANCHES: '/chi-nhanh',
  ABOUT: '/gioi-thieu',
  SUPPORT: '/ho-tro',
  LIBRARY: '/thu-vien',
  SCREENING: '/tu-sang-loc',
  POLICY: '/chinh-sach',
  QUALITY: '/chinh-sach/kiem-soat-chat-luong',
};

export const TOP_LINKS = [
  { label: 'Chính sách bảo mật', to: `${WEB_ROUTES.POLICY}#bao-mat` },
  { label: 'Chính sách thanh toán', to: `${WEB_ROUTES.POLICY}/thanh-toan#thanh-toan` },
  { label: 'Chính sách hoàn tiền', to: `${WEB_ROUTES.POLICY}/thanh-toan#hoan-tien` },
  { label: 'Kiểm soát chất lượng', to: WEB_ROUTES.QUALITY },
];

export const MAIN_NAV = [
  {
    label: 'Giới thiệu',
    to: WEB_ROUTES.ABOUT,
    children: [
      { label: 'Về D-CARE', to: WEB_ROUTES.ABOUT },
      { label: 'Hệ thống chi nhánh', to: WEB_ROUTES.BRANCHES },
      { label: 'Chính sách & chất lượng', to: WEB_ROUTES.POLICY },
    ],
  },
  { label: 'Gói dịch vụ', to: WEB_ROUTES.PACKAGES },
  { label: 'Bác sĩ gia đình', to: WEB_ROUTES.DOCTORS },
  { label: 'Thư viện sức khỏe', to: WEB_ROUTES.LIBRARY },
  { label: 'Hỗ trợ', to: WEB_ROUTES.SUPPORT },
];

export const FOOTER_COLUMNS = [
  {
    title: 'Dịch vụ',
    links: [
      { label: 'Khám ban đầu', to: `${WEB_ROUTES.BOOKING}?need=Khám bệnh` },
      { label: 'Bệnh mạn tính', to: `${WEB_ROUTES.BOOKING}?need=Bệnh mạn tính` },
      { label: 'Tầm soát & tiêm chủng', to: `${WEB_ROUTES.BOOKING}?need=Tầm soát` },
      { label: 'Khám từ xa', to: `${WEB_ROUTES.BOOKING}?mode=remote` },
    ],
  },
  {
    title: 'Về D-CARE',
    links: [
      { label: 'Giới thiệu', to: WEB_ROUTES.ABOUT },
      { label: 'Trung tâm hỗ trợ', to: WEB_ROUTES.SUPPORT },
      { label: 'Cơ sở liên kết', to: WEB_ROUTES.BRANCHES },
      { label: 'Thư viện sức khỏe', to: WEB_ROUTES.LIBRARY },
      { label: 'Tự sàng lọc', to: WEB_ROUTES.SCREENING },
    ],
  },
  {
    title: 'Chính sách',
    links: [
      { label: 'Bảo mật', to: `${WEB_ROUTES.POLICY}#bao-mat` },
      { label: 'Thanh toán', to: `${WEB_ROUTES.POLICY}/thanh-toan#thanh-toan` },
      { label: 'Hoàn tiền', to: `${WEB_ROUTES.POLICY}/thanh-toan#hoan-tien` },
      { label: 'Kiểm soát chất lượng', to: WEB_ROUTES.QUALITY },
    ],
  },
];

/** 4 trụ cột C.A.R.E. */
export const PILLARS = [
  {
    letter: 'C',
    en: 'Comprehensive',
    title: 'Toàn diện',
    text: 'Mọi độ tuổi: phòng bệnh, khám ban đầu, cấp – mạn tính đến phục hồi chức năng.',
    about: 'Chăm sóc và hỗ trợ toàn diện cho mọi độ tuổi: phòng bệnh, khám ban đầu, điều trị cấp – mạn tính đến phục hồi chức năng.',
  },
  {
    letter: 'A',
    en: 'Always-on',
    title: 'Liên tục',
    text: 'Hồ sơ sức khỏe gia đình xuyên suốt, theo dõi lúc khỏe lẫn lúc ốm.',
    about: 'Theo dõi và chăm sóc liên tục – đồng hành lâu dài lúc khỏe lẫn lúc ốm, hồ sơ sức khỏe xuyên suốt.',
  },
  {
    letter: 'R',
    en: 'Referral',
    title: 'Kết nối',
    text: 'Người gác cổng: chuyển đúng chuyên khoa và nhận kết quả hồi chuyển.',
    about: 'Kết nối con người với tri thức y khoa – “người gác cổng” chuyển tuyến đúng chỗ và nhận hồi chuyển.',
  },
  {
    letter: 'E',
    en: 'Early Prevention',
    title: 'Dự phòng',
    text: 'Tầm soát sớm, tiêm chủng, dinh dưỡng – lối sống từ gia đình.',
    about: 'Dự phòng, tầm soát từ sớm theo nguyên lý y học gia đình – tác động từ gia đình và môi trường sống.',
  },
];

export const HERO_BULLETS = ['1 Bác sĩ + 1 Điều dưỡng cố định', 'Hồ sơ cả nhà trên 1 app', 'Kết nối chuyên khoa tuyến trên'];

export const FAMILY_DOCTOR_STEPS = [
  { strong: 'Chọn bác sĩ', rest: ' theo chi nhánh, chuyên môn, ngôn ngữ' },
  { strong: 'Thêm thành viên', rest: ' – ông bà, bố mẹ, con nhỏ' },
  { strong: 'Chọn gói năm', rest: ' và thanh toán trực tuyến' },
];

/** Ảnh minh họa bác sĩ theo bản thiết kế – dùng khi bác sĩ chưa có ảnh thật, chọn theo giới tính. */
export const DOCTOR_ART = {
  FEMALE: ['/website/d/bed8d5e756bf.jpg', '/website/d/a286e0ec0e14.jpg'],
  MALE: ['/website/d/a6748167432f.jpg'],
};

/** Vòng chuyển tuyến 4 bước. */
export const REFERRAL_STEPS = [
  { no: '01', title: 'Khám với BSGĐ', text: 'Tại phòng khám, tại nhà hoặc khám từ xa.' },
  { no: '02', title: 'Phiếu chuyển tuyến điện tử', text: 'Tóm tắt bệnh sử, xét nghiệm đã làm, mã QR hiệu lực 72 giờ.' },
  { no: '03', title: 'Khám chuyên khoa', text: 'Bác sĩ tuyến trên quét QR, xác thực OTP để xem hồ sơ.' },
  { no: '04', title: 'Hồi chuyển & theo dõi', text: 'Kết quả quay về D-CARE, BSGĐ cập nhật phác đồ.', dark: true },
];
