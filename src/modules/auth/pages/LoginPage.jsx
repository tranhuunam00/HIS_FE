import { useCallback, useState } from 'react';
import { Form, Input, Button, message } from 'antd';
import {
  UserOutlined,
  LockOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
  MedicineBoxOutlined,
  WalletOutlined,
  CalendarOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import BrandLogo from '../../../components/Brand/BrandLogo';
import { BRAND } from '../../../constants/brand';
import { clearCurrentUserCache, loadCurrentUser } from '../../../hooks/usePermissions';
import { PATIENT_ROLE } from '../../../constants/app';
import './LoginPage.css';

const MODULE_HIGHLIGHTS = [
  { key: 'reception', icon: <TeamOutlined />, label: 'Tiếp đón' },
  { key: 'medical', icon: <MedicineBoxOutlined />, label: 'Khám bệnh' },
  { key: 'billing', icon: <WalletOutlined />, label: 'Thu ngân' },
  { key: 'schedule', icon: <CalendarOutlined />, label: 'Lịch làm việc' },
];

const BACKEND_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const clearLoginTokens = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  clearCurrentUserCache();
};

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [need2Fa, setNeed2Fa] = useState(false);
  const navigate = useNavigate();

  /** Lưu phiên rồi hỏi /auth/me để chặn tài khoản bệnh nhân; trả về true nếu vào được cổng nhân viên. */
  const startStaffSession = useCallback(
    async ({ accessToken, refreshToken }) => {
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      // Phiên mới: bỏ thông tin người dùng/chi nhánh của phiên trước
      localStorage.removeItem('activeBranchId');
      clearCurrentUserCache();

      let me;
      try {
        me = await loadCurrentUser(true);
      } catch (meErr) {
        // Đăng nhập đúng nhưng chưa đọc được hồ sơ (mạng chập chờn): không để lại phiên dở dang
        console.error(meErr);
        clearLoginTokens();
        message.error('Đăng nhập thành công nhưng không tải được thông tin tài khoản. Vui lòng thử lại.');
        return;
      }
      if (me?.roleName === PATIENT_ROLE) {
        clearLoginTokens();
        message.error('Tài khoản bệnh nhân vui lòng dùng ứng dụng D-CARE dành cho bệnh nhân.');
        return;
      }

      message.success('Đăng nhập thành công!');
      navigate('/admin/org');
    },
    [navigate],
  );

  const handleLogin = async (values) => {
    try {
      setLoading(true);
      const res = await axios.post(`${BACKEND_URL}/auth/login`, {
        email: values.username.trim(),
        password: values.password,
        ...(values.totpCode?.trim() ? { totpCode: values.totpCode.trim() } : {}),
      });
      await startStaffSession(res.data);
    } catch (err) {
      console.error(err);
      const data = err.response?.data;
      if (data?.requiresTwoFactor) {
        setNeed2Fa(true);
        message.info(data.message || 'Vui lòng nhập mã 2FA 6 số từ ứng dụng Authenticator.');
      } else {
        message.error(data?.message || 'Tên đăng nhập hoặc mật khẩu không chính xác');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <aside className="login-brand">
        <BrandLogo size={40} variant="light" subtitle={BRAND.TAGLINE} />

        <div>
          <h2 className="login-brand-headline">Một nơi cho toàn bộ ca làm việc của phòng khám.</h2>
          <p className="login-brand-text">
            Tiếp đón bệnh nhân, khám, chỉ định, thu ngân và xếp lịch bác sĩ trên cùng một hệ thống.
          </p>
          <ul className="login-modules">
            {MODULE_HIGHLIGHTS.map((m) => (
              <li key={m.key}>
                {m.icon}
                {m.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="login-brand-foot">© {new Date().getFullYear()} {BRAND.NAME}</div>
      </aside>

      <main className="login-form-col">
        <div className="login-card">
          <div className="login-card-mobile-logo">
            <BrandLogo size={36} subtitle={BRAND.TAGLINE} />
          </div>

          <h1>Đăng nhập</h1>
          <p className="login-card-sub">Dùng tài khoản nhân viên được cấp để vào hệ thống.</p>

          <Form name="login_form" layout="vertical" size="middle" onFinish={handleLogin} requiredMark={false}>
            <Form.Item
              label="Tên đăng nhập"
              name="username"
              rules={[
                { required: true, message: 'Vui lòng nhập tên đăng nhập' },
                // Nhân viên không đăng nhập bằng email (email chỉ dành cho người bệnh)
                { pattern: /^[^@]+$/, message: 'Nhập tên đăng nhập được cấp, không dùng email' },
              ]}
            >
              <Input
                prefix={<UserOutlined style={{ color: '#bfbfbf' }} />}
                placeholder="vd: bs.nam"
                autoComplete="username"
                autoFocus
              />
            </Form.Item>

            <Form.Item
              label="Mật khẩu"
              name="password"
              rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}
            >
              <Input.Password
                prefix={<LockOutlined style={{ color: '#bfbfbf' }} />}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
              />
            </Form.Item>

            {need2Fa && (
              <Form.Item
                label="Mã xác thực 2FA (Authenticator)"
                name="totpCode"
                rules={[
                  { required: true, message: 'Nhập mã 6 chữ số' },
                  { pattern: /^\d{6}$/, message: 'Mã gồm đúng 6 chữ số' },
                ]}
              >
                <Input
                  prefix={<SafetyCertificateOutlined style={{ color: '#057f71' }} />}
                  placeholder="6 chữ số (vd: 123456)"
                  maxLength={6}
                  autoFocus
                />
              </Form.Item>
            )}

            <Button type="primary" htmlType="submit" loading={loading} block style={{ fontWeight: 600, marginTop: 4 }}>
              Đăng nhập
            </Button>
          </Form>

          <div className="login-card-foot">Quên mật khẩu? Liên hệ quản trị viên phòng khám để được cấp lại.</div>
        </div>
      </main>
    </div>
  );
}
