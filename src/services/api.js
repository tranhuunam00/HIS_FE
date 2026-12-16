import axios from 'axios';
import { message } from 'antd';

/** Header gửi chi nhánh đang chọn (khớp ACTIVE_BRANCH_HEADER ở backend). */
const ACTIVE_BRANCH_HEADER = 'X-Branch-Id';
/** Mã lỗi 403 theo chi nhánh do backend trả về. */
const BRANCH_ERROR_CODES = ['BRANCH_OUT_OF_SCOPE', 'BRANCH_PERMISSION_DENIED'];

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Chi nhánh đang chọn: backend dùng để kiểm bảng quyền với dữ liệu không gắn chi nhánh (hồ sơ bệnh nhân...)
    const activeBranchId = localStorage.getItem('activeBranchId');
    if (activeBranchId) {
      config.headers[ACTIVE_BRANCH_HEADER] = activeBranchId;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    // Chặn theo chi nhánh (ngoài phạm vi tài khoản / thiếu quyền ở bảng quyền): báo rõ, gộp thành 1 thông báo,
    // thay vì để trang hiện danh sách trống. Nhận diện theo mã lỗi backend, không dò câu chữ.
    const { code, message: errorMessage } = error.response?.data || {};
    if (error.response?.status === 403 && BRANCH_ERROR_CODES.includes(code)) {
      message.error({ key: 'branch-403', content: `${errorMessage}. Hãy chọn chi nhánh khác hoặc liên hệ quản trị viên.`, duration: 6 });
    }
    // Handle token refresh logic if needed
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const res = await axios.post(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refreshToken}` }
          });
          const { accessToken, newRefreshToken } = res.data;
          localStorage.setItem('accessToken', accessToken);
          if (newRefreshToken) {
            localStorage.setItem('refreshToken', newRefreshToken);
          }
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Clear tokens and redirect to login if refresh fails
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
