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
const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;
/** Thông báo 401 mặc định của POST /auth/login khi sai tài khoản hoặc mật khẩu. */
const WRONG_CREDENTIALS_SERVER_MESSAGE = 'Email hoặc mật khẩu không chính xác';
const BUSY_MESSAGE = 'Hệ thống đang nhận nhiều lượt truy cập, vui lòng thử lại sau ít phút.';
const OFFLINE_MESSAGE = 'Không kết nối được máy chủ, vui lòng kiểm tra mạng và thử lại.';

/** Bản sao lần tải thành công gần nhất của API công khai (chỉ đọc): dùng khi máy chủ bận/lỗi/mất mạng. */
const LAST_GOOD_PREFIX = 'dcare:web:last:';
const saveLastGood = (path, data) => {
  try {
    localStorage.setItem(LAST_GOOD_PREFIX + path, JSON.stringify(data));
  } catch {
    // Hết dung lượng lưu trữ: bỏ qua, lần sau tải lại từ máy chủ
  }
};
const readLastGood = (path) => {
  try {
    const raw = localStorage.getItem(LAST_GOOD_PREFIX + path);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
};

/** Lỗi có thể dùng bản sao cũ: bận (429), lỗi máy chủ (5xx), mất mạng (status 0). */
const isTransient = (status) => status === 0 || status === TOO_MANY_REQUESTS || status >= SERVER_ERROR;

async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = auth ? localStorage.getItem(WEB_SESSION_KEYS.ACCESS) : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  const publicRead = method === 'GET' && !auth;
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    const last = publicRead ? readLastGood(path) : undefined;
    if (last !== undefined) return markStale(path, last);
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }
  if (res.status === 401 && token && retry) {
    if (await refreshWebToken()) return request(path, { method, body, auth, retry: false });
    clearWebSession();
  }
  const data = await readJson(res);
  if (!res.ok) {
    if (publicRead && isTransient(res.status)) {
      const last = readLastGood(path);
      if (last !== undefined) return markStale(path, last);
    }
    const fallback = res.status === TOO_MANY_REQUESTS ? BUSY_MESSAGE : 'Có lỗi xảy ra, vui lòng thử lại.';
    // Không đưa thông báo kỹ thuật (ThrottlerException, lỗi máy chủ) ra cho người dùng
    throw new ApiError(res.status === TOO_MANY_REQUESTS || res.status >= SERVER_ERROR ? fallback : errorMessage(data, fallback), res.status);
  }
  if (publicRead) saveLastGood(path, data);
  return data;
}

/** Chi nhánh từ bản sao cũ: vẫn đặt được ghim bản đồ, nhưng không báo tình trạng tiếp nhận đã cũ. */
function markStale(path, data) {
  if (!path.startsWith('/website/branches')) return data;
  const strip = (b) => ({ ...b, liveStatus: 'UNKNOWN', waitingCount: null, freeSlotsToday: null, estimatedWaitMinutes: null });
  if (Array.isArray(data)) return data.map(strip);
  if (Array.isArray(data?.items)) return { ...data, items: data.items.map(strip) };
  if (Array.isArray(data?.data)) return { ...data, data: data.data.map(strip) };
  return data;
}

const asList = (data) => (Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.items) ? data.items : []);

/** POST công khai cho đăng ký / mã email: giữ nguyên thông báo của máy chủ (kể cả 429 "đợi N giây"). */
async function authPost(path, body) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError(OFFLINE_MESSAGE, 0);
  }
  const data = await readJson(res);
  if (!res.ok) {
    const fallback = res.status === TOO_MANY_REQUESTS ? BUSY_MESSAGE : 'Có lỗi xảy ra, vui lòng thử lại.';
    throw new ApiError(res.status >= SERVER_ERROR ? fallback : errorMessage(data, fallback), res.status);
  }
  return data;
}

/** Lưu phiên sau khi đăng nhập: bệnh nhân ở lại website, nhân viên dùng phiên của cổng nhân viên. */
async function startSession(body) {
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
  localStorage.setItem(STAFF_KEYS.ACCESS, accessToken);
  localStorage.setItem(STAFF_KEYS.REFRESH, refreshToken || '');
  localStorage.removeItem(STAFF_KEYS.BRANCH);
  return { kind: 'staff', me };
}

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
      // 401 chung (sai tài khoản/mật khẩu) → câu thân thiện; 401 có lý do riêng (vd. nhân viên dùng email) → giữ lời máy chủ
      const serverMessage = errorMessage(body, '');
      const wrongCredentials = res.status === 401 && (!serverMessage || serverMessage === WRONG_CREDENTIALS_SERVER_MESSAGE);
      throw new ApiError(
        wrongCredentials ? 'Số điện thoại/email hoặc mật khẩu không đúng.' : serverMessage || 'Không đăng nhập được, vui lòng thử lại.',
        res.status,
      );
    }
    return startSession(body);
  },

  /** Đăng nhập bằng Google (ID token từ Google Identity Services); máy chủ tự tạo hồ sơ bệnh nhân nếu chưa có. */
  async loginWithGoogle(idToken) {
    const body = await authPost('/auth/google', { idToken });
    return startSession(body);
  },

  logout: clearWebSession,

  /** Gửi mã 6 số qua email (purpose: REGISTER | RESET_PASSWORD). */
  requestEmailCode: (email, purpose) => authPost('/auth/email-codes', { email: email.trim(), purpose }),

  /** Tạo tài khoản bệnh nhân (dùng chung với app), cần mã email. */
  registerPatient: (payload) => authPost('/auth/patient-register', payload),

  /** Đặt lại mật khẩu bằng mã gửi qua email. */
  resetPasswordWithCode: ({ email, code, newPassword }) =>
    authPost('/auth/forgot-password/reset', { email: email.trim(), code, newPassword }),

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

  /** Lịch hẹn của một hồ sơ (backend chỉ trả hồ sơ thuộc tài khoản). */
  getAppointments: (patientId) => request(`/appointments?patientId=${encodeURIComponent(patientId)}`).then(asList),

  /** Lượt khám của một hồ sơ (cùng API màn Kết quả khám của app). */
  getVisits: (patientId) => request(`/visits?patientId=${encodeURIComponent(patientId)}`).then(asList),
  getActivity: (patientId) => request(`/realtime/patients/${patientId}/activity`),

  /** Dịch vụ & kết quả của một lượt khám (API dành cho bệnh nhân, kiểm tra quyền sở hữu). */
  getVisitServices: (visitId) => request(`/visits/${encodeURIComponent(visitId)}/services`),
  getResultFileLink: (visitId, itemId, fileId) =>
    request(`/visits/${encodeURIComponent(visitId)}/services/${encodeURIComponent(itemId)}/files/${encodeURIComponent(fileId)}`),

  /** Bệnh nhân tự hủy lịch hẹn (backend chặn khi còn dưới 60 phút). */
  cancelAppointment: (id, reason) => request(`/appointments/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: { reason: reason || undefined } }),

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

  /** Tải ảnh triệu chứng / chỉ số máy đo lên khi đặt lịch (dùng được cả khi chưa đăng nhập). */
  async uploadSymptomImage(file) {
    const form = new FormData();
    form.append('file', file);
    const token = localStorage.getItem(WEB_SESSION_KEYS.ACCESS);
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    let res;
    try {
      res = await fetch(`${BASE_URL}/website/symptom-uploads`, { method: 'POST', headers, body: form });
    } catch {
      throw new ApiError(OFFLINE_MESSAGE, 0);
    }
    const data = await readJson(res);
    if (!res.ok) throw new ApiError(errorMessage(data, 'Không tải được ảnh lên, vui lòng thử lại.'), res.status);
    return data;
  },

  getMyHousehold: () => request('/care/households/mine'),

  getHomeVitals: (patientId, days = 30) => request(`/care/patients/${encodeURIComponent(patientId)}/vitals?days=${days}`).then(asList),

  getIntakes: (patientId, from, to) =>
    request(`/care/patients/${encodeURIComponent(patientId)}/intakes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then(asList),

  saveScreening: (patientId, dto) => request(`/care/patients/${encodeURIComponent(patientId)}/screenings`, { method: 'POST', body: dto }),

  /** Cảnh báo chỉ số / quá hạn của người bệnh (Tổng quan tài khoản). */
  getAlerts: (patientId) => request(`/care/patients/${encodeURIComponent(patientId)}/alerts`).then(asList),

  /** Phiếu chuyển tuyến điện tử (kèm OTP khi còn hiệu lực). */
  getReferrals: (patientId) => request(`/care/patients/${encodeURIComponent(patientId)}/referrals`).then(asList),

  /** Sổ tiêm chủng (phòng khám ghi nhận + tự khai báo). */
  getVaccinations: (patientId) => request(`/care/patients/${encodeURIComponent(patientId)}/vaccinations`).then(asList),

  /** Tự khai báo mũi đã tiêm nơi khác (giống app: vaccineCode = mã mũi trong lịch tiêm). */
  addVaccination: (patientId, dto) => request(`/care/patients/${encodeURIComponent(patientId)}/vaccinations`, { method: 'POST', body: dto }),

  /** Kết quả tự sàng lọc đã lưu vào hồ sơ. */
  getScreenings: (patientId) => request(`/care/patients/${encodeURIComponent(patientId)}/screenings`).then(asList),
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
