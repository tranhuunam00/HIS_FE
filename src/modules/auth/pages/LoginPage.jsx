import React, { useState } from 'react';
import { Form, Input, Button, message } from 'antd';
import {
  MailOutlined,
  LockOutlined,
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

const clearLoginTokens = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  clearCurrentUserCache();
};

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (values) => {
    try {
      setLoading(true);
      const backendUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
      const res = await axios.post(`${backendUrl}/auth/login`, {
        email: values.email,
        password: values.password,
      });

      const { accessToken, refreshToken } = res.data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      // Phiên mới: bỏ thông tin người dùng/chi nhánh của phiên trước
      localStorage.removeItem('activeBranchId');
      clearCurrentUserCache();

      // Phản hồi đăng nhập không kèm vai trò → hỏi /auth/me để chặn tài khoản bệnh nhân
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
    } catch (err) {
      console.error(err);
      message.error(err.response?.data?.message || 'Email hoặc mật khẩu không chính xác');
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
              label="Email"
              name="email"
              rules={[{ required: true, message: 'Vui lòng nhập email hoặc tài khoản' }]}
            >
              <Input
                prefix={<MailOutlined style={{ color: '#bfbfbf' }} />}
                placeholder="ten@daocare.vn"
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

            <Button type="primary" htmlType="submit" loading={loading} block style={{ fontWeight: 600, marginTop: 4 }}>
              Đăng nhập
            </Button>
          </Form>

          <div className="login-card-foot">Quên mật khẩu? Liên hệ quản trị viên phòng khám.</div>
        </div>
      </main>
    </div>
  );
}
