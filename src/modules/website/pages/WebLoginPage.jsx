import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { useContact } from '../hooks';
import { webApi } from '../services/webApi';
import { Eyebrow } from '../components/ui';

/** Chỉ cho quay lại trang nội bộ của website (chặn chuyển hướng ra ngoài). */
const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/admin') ? value : WEB_ROUTES.HOME);

export default function WebLoginPage() {
  const CONTACT = useContact();
  const { toast } = useOutletContext();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Vui lòng nhập số điện thoại (hoặc email) và mật khẩu.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await webApi.login(identifier, password);
      if (result.kind === 'staff') {
        // Tài khoản nhân viên: sang cổng nhân viên
        window.location.assign('/admin/org');
        return;
      }
      toast('Đăng nhập thành công.');
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-auth">
      <div className="w-auth__intro">
        <Eyebrow light>Tài khoản D-CARE</Eyebrow>
        <h1>Hồ sơ sức khỏe cả nhà ở một nơi</h1>
        <p>Đăng nhập để đặt lịch bằng hồ sơ có sẵn, xem lịch hẹn và kết quả khám. Dùng chung tài khoản với ứng dụng D-CARE.</p>
        <img src="/website/hero-family.webp" alt="" />
      </div>
      <form className="w-card w-auth__card" onSubmit={submit} noValidate>
        <h2>Đăng nhập</h2>
        <p>Người bệnh và nhân viên D-CARE dùng chung trang này.</p>
        <label className="w-field">
          <span>Số điện thoại hoặc email</span>
          <input className="w-input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="09xx xxx xxx" autoComplete="username" />
        </label>
        <label className="w-field">
          <span>Mật khẩu</span>
          <input className="w-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
        </label>
        {error && <div className="w-error">{error}</div>}
        <button type="submit" className="w-btn w-btn--primary w-btn--block" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
        <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--outline w-btn--block">
          Đặt lịch không cần tài khoản
        </Link>
        <p className="w-auth__hint">
          Quên mật khẩu? Gọi tổng đài{' '}
          <a href={`tel:${CONTACT.hotlineTel}`}>
            <b>{CONTACT.hotline || '…'}</b>
          </a>{' '}
          để được cấp lại.
        </p>
      </form>
    </div>
  );
}
