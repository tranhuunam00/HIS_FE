/**
 * API của website công khai. Phiên đăng nhập của người bệnh lưu ở khóa riêng (WEB_SESSION_KEYS),
 * tách khỏi token cổng nhân viên để tài khoản bệnh nhân không bao giờ lọt vào /admin.
 */

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

export const WEB_SESSION_KEYS = {
  ACCESS: 'dcare:web:access',
  REFRESH: 'dcare:web:refresh',
  USER: 'dcare:web:user',
};

/** Khóa token của cổng nhân viên (khớp STORAGE_KEYS ở modules/auth/constants). */
const STAFF_KEYS = { ACCESS: 'accessToken', REFRESH: 'refreshToken', BRANCH: 'activeBranchId' };

export const PATIENT_ROLE_NAME = 'PATIENT';

const SESSION_EVENT = 'dcare:web:session';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const readJson = async (res) => {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const errorMessage = (body, fallback) => {
  const m = body?.message;
  if (Array.isArray(m)) return m[0];
  return m || fallback;
};

export const getWebSession = () => {
  const token = localStorage.getItem(WEB_SESSION_KEYS.ACCESS);
  if (!token) return null;
  try {
    return { token, user: JSON.parse(localStorage.getItem(WEB_SESSION_KEYS.USER) || 'null') };
  } catch {
    return { token, user: null };
  }
};

const notify = () => window.dispatchEvent(new Event(SESSION_EVENT));

export const onWebSessionChange = (cb) => {
  window.addEventListener(SESSION_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(SESSION_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
};

export const clearWebSession = () => {
  Object.values(WEB_SESSION_KEYS).forEach((k) => localStorage.removeItem(k));
  notify();
};

async function refreshWebToken() {
  const refresh = localStorage.getItem(WEB_SESSION_KEYS.REFRESH);
  if (!refresh) return false;
  const res = await fetch(`${BASE_URL}/auth/refresh`, { method: 'POST', headers: { Authorization: `Bearer ${refresh}` } });
  if (!res.ok) return false;
  const body = await readJson(res);
  if (!body?.accessToken) return false;
  localStorage.setItem(WEB_SESSION_KEYS.ACCESS, body.accessToken);
  if (body.newRefreshToken || body.refreshToken) localStorage.setItem(WEB_SESSION_KEYS.REFRESH, body.newRefreshToken || body.refreshToken);
  return true;
}

/** Gọi API; gửi kèm token người bệnh nếu đang đăng nhập trên website. */
async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = auth ? localStorage.getItem(WEB_SESSION_KEYS.ACCESS) : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 401 && token && retry) {
    if (await refreshWebToken()) return request(path, { method, body, auth, retry: false });
    clearWebSession();
  }
  const data = await readJson(res);
  if (!res.ok) throw new ApiError(errorMessage(data, 'Có lỗi xảy ra, vui lòng thử lại.'), res.status);
  return data;
}

const asList = (data) => (Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.items) ? data.items : []);

let branchesCache = null;

export const webApi = {
  /** Đăng nhập một cửa: bệnh nhân ở lại website, nhân viên được chuyển sang cổng nhân viên. */
  async login(identifier, password) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: identifier.trim(), password }),
    });
    const body = await readJson(res);
    if (!res.ok) {
      throw new ApiError(res.status === 401 ? 'Số điện thoại/email hoặc mật khẩu không đúng.' : errorMessage(body, 'Không đăng nhập được, vui lòng thử lại.'), res.status);
    }
    const { accessToken, refreshToken } = body || {};
    const meRes = await fetch(`${BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
    const me = await readJson(meRes);
    if (!meRes.ok || !me) throw new ApiError('Đăng nhập thành công nhưng không tải được thông tin tài khoản.', meRes.status);

    if (me.roleName === PATIENT_ROLE_NAME) {
      localStorage.setItem(WEB_SESSION_KEYS.ACCESS, accessToken);
      localStorage.setItem(WEB_SESSION_KEYS.REFRESH, refreshToken || '');
      const profiles = await request('/patients').then(asList).catch(() => []);
      const name = profiles[0]?.fullName || me.fullName || me.username || '';
      localStorage.setItem(WEB_SESSION_KEYS.USER, JSON.stringify({ id: me.id, name, username: me.username, email: me.email }));
      notify();
      return { kind: 'patient', me };
    }
    // Nhân viên: dùng phiên của cổng nhân viên như trang /login
    localStorage.setItem(STAFF_KEYS.ACCESS, accessToken);
    localStorage.setItem(STAFF_KEYS.REFRESH, refreshToken || '');
    localStorage.removeItem(STAFF_KEYS.BRANCH);
    return { kind: 'staff', me };
  },

  logout: clearWebSession,

  getBranches() {
    if (!branchesCache) {
      branchesCache = request('/branches', { auth: false })
        .then((data) => {
          const all = asList(data);
          const active = all.filter((b) => b.isActive !== false);
          return active.length ? active : all;
        })
        .catch((err) => {
          branchesCache = null;
          throw err;
        });
    }
    return branchesCache;
  },

  getDoctors({ branchId, specialtyId } = {}) {
    const q = new URLSearchParams({ title: 'DOCTOR' });
    if (branchId) q.set('branchId', branchId);
    if (specialtyId) q.set('specialtyId', specialtyId);
    return request(`/staff?${q}`, { auth: false }).then(asList);
  },

  getNurses: () => request('/staff?title=NURSE', { auth: false }).then(asList),

  getSpecialties: () => request('/specialties', { auth: false }).then(asList),

  getServices: () => request('/services', { auth: false }).then(asList),

  getDoctorBusySlots(doctorId, date, branchId) {
    const q = new URLSearchParams({ doctorId, date });
    if (branchId) q.set('branchId', branchId);
    return request(`/appointments/busy-slots?${q}`, { auth: false }).then(asList);
  },

  /** Hồ sơ thuộc tài khoản người bệnh đang đăng nhập. */
  getMyPatients: () => request('/patients').then(asList),

  /** Đặt lịch: có token người bệnh thì gắn hồ sơ, không thì đi luồng vãng lai theo số điện thoại. */
  createAppointment: (dto) => request('/appointments', { method: 'POST', body: dto }),

  // ───────── Nội dung website (bảng do quản trị nhập ở /admin) ─────────

  /** { contact, about, history, leaders, legal } */
  getSettings: () => cached('settings', () => request('/website/settings', { auth: false })),

  /** Số liệu hệ thống: chi nhánh, tỉnh thành, bác sĩ, hộ gia đình, cơ sở liên kết. */
  getStats: () => cached('stats', () => request('/website/stats', { auth: false })),

  /** { packages, benefits } */
  getCatalog: () => cached('catalog', () => request('/website/packages', { auth: false })),

  /** Nội dung đã xuất bản: kind = ARTICLE | SEASON | INFOGRAPHIC | FAQ | GUIDE | POLICY | QUALITY_PROCESS | SERVICE_LINE. */
  getContents(params = {}) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''));
    return cached(`contents?${q}`, () => request(`/website/contents?${q}`, { auth: false }).then(asList));
  },

  getContent: (slug) => request(`/website/contents/${encodeURIComponent(slug)}`, { auth: false }),

  getPartners(params = {}) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''));
    return request(`/website/partners?${q}`, { auth: false }).then(asList);
  },

  /** Bác sĩ công khai: phân công, lịch tuần, số hộ đang phụ trách, tỉ lệ gắn bó. */
  getPublicDoctors: () => cached('doctors', () => request('/website/doctors', { auth: false }).then(asList)),

  getPublicDoctor: (id) => request(`/website/doctors/${id}`, { auth: false }),

  /** Chi nhánh kèm số khung giờ trống hôm nay và tình trạng tiếp nhận (không cache: số liệu thời gian thực). */
  getPublicBranches: () => request('/website/branches', { auth: false }).then(asList),

  /** Đăng ký gói thành viên – điều dưỡng gọi lại xác nhận. */
  createRegistration: (dto) => request('/website/registrations', { method: 'POST', body: dto }),

  createSupportRequest: (dto) => request('/website/support-requests', { method: 'POST', body: dto }),
};

/** Cache trong phiên cho dữ liệu ít đổi; lỗi thì bỏ cache để lần sau gọi lại. */
const cache = new Map();
function cached(key, load) {
  if (!cache.has(key)) {
    cache.set(
      key,
      load().catch((err) => {
        cache.delete(key);
        throw err;
      }),
    );
  }
  return cache.get(key);
}
