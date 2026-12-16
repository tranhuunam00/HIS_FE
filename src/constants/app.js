export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
  ACTIVE_BRANCH_ID: 'activeBranchId',
};

/** Tài khoản được toàn quyền (giữ nguyên quy tắc cũ của hệ thống). */
export const SUPER_USER = {
  /** ADMIN cũng toàn quyền, khớp với PermissionsGuard ở backend */
  ROLES: ['SUPER_ADMIN', 'ADMIN'],
  USERNAME: 'admin',
  EMAIL: 'admin@hisdaocare.com',
};

/** Tài khoản bệnh nhân chỉ dùng app bệnh nhân, không vào cổng nhân viên. */
export const PATIENT_ROLE = 'PATIENT';

/** Tắt tạm chức năng hoàn tiền theo yêu cầu (bật lại khi backend sẵn sàng). */
export const FEATURE_FLAGS = {
  REFUND_ENABLED: false,
};

export const DEFAULT_PAGE_SIZE = 20;

/** Hình thức thanh toán dùng chung cho thu ngân và hóa đơn. */
export const PAYMENT_METHOD_META = {
  CASH: { label: 'Tiền mặt' },
  TRANSFER: { label: 'Chuyển khoản' },
  CARD: { label: 'Thẻ ngân hàng' },
};

/** Mã BIN VietQR theo tên ngân hàng cấu hình ở chi nhánh. */
export const VIETQR_BANK_BIN = {
  Vietcombank: '970436',
  Techcombank: '970407',
  BIDV: '970418',
  VietinBank: '970415',
  MBBank: '970422',
  ACB: '970416',
  VPBank: '970432',
  TPBank: '970423',
  Agribank: '970405',
  Sacombank: '970403',
};

/** Tài khoản nhận mặc định (giữ như cấu hình cũ) khi chi nhánh chưa khai báo ngân hàng. */
export const DEFAULT_VIETQR_ACCOUNT = {
  bankName: 'BIDV',
  bankAccountNo: '2152486504',
  bankAccountName: 'TRAN HUU NAM',
};
