import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { Eyebrow } from '../components/ui';
import GoogleSignInButton from '../../../components/Auth/GoogleSignInButton';

/** Chỉ cho quay lại trang nội bộ của website (chặn chuyển hướng ra ngoài). */
const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/admin') ? value : WEB_ROUTES.HOME);

const MODE = { LOGIN: 'login', REGISTER: 'register', FORGOT: 'forgot' };
const EMAIL_CODE_PURPOSE = { REGISTER: 'REGISTER', RESET_PASSWORD: 'RESET_PASSWORD' };
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^\d{6}$/;
const MIN_PASSWORD = 6;
const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Nam' },
  { value: 'FEMALE', label: 'Nữ' },
  { value: 'OTHER', label: 'Khác' },
];
const RESEND_SECONDS = 60;

const TITLES = {
  [MODE.LOGIN]: ['Đăng nhập', 'Người bệnh và nhân viên D-CARE dùng chung trang này.'],
  [MODE.REGISTER]: ['Tạo tài khoản', 'Dùng chung tài khoản với ứng dụng D-CARE. Mã xác thực gửi về email của bạn.'],
  [MODE.FORGOT]: ['Quên mật khẩu', 'Nhập email đã đăng ký, chúng tôi gửi mã 6 số để đặt mật khẩu mới.'],
};

/** Ô email + nút "Gửi mã" (đếm ngược) + ô mã 6 số. */
function EmailCodeFields({ email, setEmail, code, setCode, purpose, onError, onInfo }) {
  const [wait, setWait] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!wait) return undefined;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (!EMAIL_PATTERN.test(email.trim())) {
      onError('Email không hợp lệ.');
      return;
    }
    setSending(true);
    onError('');
    try {
      const res = await webApi.requestEmailCode(email, purpose);
      onInfo(res?.message || 'Đã gửi mã xác thực, vui lòng kiểm tra email.');
      setWait(RESEND_SECONDS);
    } catch (err) {
      onError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <label className="w-field">
        <span>Email</span>
        <div className="w-auth__code-row">
          <input className="w-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@email.com" autoComplete="email" />
          <button type="button" className="w-btn w-btn--outline" onClick={send} disabled={sending || wait > 0}>
            {sending ? 'Đang gửi…' : wait > 0 ? `Gửi lại (${wait}s)` : 'Gửi mã'}
          </button>
        </div>
      </label>
      <label className="w-field">
        <span>Mã xác thực (6 số)</span>
        <input
          className="w-input w-auth__code"
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="••••••"
          autoComplete="one-time-code"
        />
      </label>
    </>
  );
}

export default function WebLoginPage() {
  const { toast } = useOutletContext();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [mode, setMode] = useState(MODE.LOGIN);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('MALE');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setInfo('');
    setPassword('');
    setConfirm('');
    setCode('');
  };

  const afterLogin = useCallback(
    (result) => {
      if (result.kind === 'staff') {
        // Tài khoản nhân viên: sang cổng nhân viên
        window.location.assign('/admin/org');
        return;
      }
      toast('Đăng nhập thành công.');
      navigate(safeNext(params.get('next')), { replace: true });
    },
    [navigate, params, toast],
  );

  const handleGoogle = useCallback(
    async (response) => {
      if (!response?.credential) {
        setError('Google không trả về mã xác thực. Vui lòng thử lại.');
        return;
      }
      setLoading(true);
      setError('');
      try {
        afterLogin(await webApi.loginWithGoogle(response.credential));
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [afterLogin],
  );

  const finishLogin = async (id, pw) => {
    afterLogin(await webApi.login(id, pw));
  };

  const validateNewPassword = () => {
    if (password.length < MIN_PASSWORD) return `Mật khẩu cần ít nhất ${MIN_PASSWORD} ký tự.`;
    if (password !== confirm) return 'Mật khẩu nhập lại không khớp.';
    return '';
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    let problem = '';
    if (mode === MODE.LOGIN) {
      if (!identifier.trim() || !password) problem = 'Vui lòng nhập số điện thoại (hoặc email) và mật khẩu.';
    } else {
      if (mode === MODE.REGISTER && fullName.trim().length < 2) problem = 'Vui lòng nhập họ tên.';
      else if (!EMAIL_PATTERN.test(email.trim())) problem = 'Email không hợp lệ.';
      else if (!CODE_PATTERN.test(code)) problem = 'Mã xác thực gồm 6 chữ số.';
      else problem = validateNewPassword();
    }
    if (problem) {
      setError(problem);
      return;
    }
    setLoading(true);
    try {
      if (mode === MODE.LOGIN) {
        await finishLogin(identifier, password);
      } else if (mode === MODE.REGISTER) {
        // Đăng ký bằng email (chưa có OTP SMS nên không hỏi số điện thoại), giống app
        await webApi.registerPatient({ fullName: fullName.trim(), email: email.trim(), emailCode: code, password, dob: dob || undefined, gender });
        await finishLogin(email.trim(), password);
      } else {
        await webApi.resetPasswordWithCode({ email, code, newPassword: password });
        switchMode(MODE.LOGIN);
        setIdentifier(email.trim());
        setInfo('Đã đặt mật khẩu mới. Vui lòng đăng nhập lại.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const [title, subtitle] = TITLES[mode];
  const codeProps = { email, setEmail, code, setCode, onError: setError, onInfo: setInfo };

  return (
    <div className="w-auth">
      <div className="w-auth__intro">
        <Eyebrow light>Tài khoản D-CARE</Eyebrow>
        <h1>Hồ sơ sức khỏe cả nhà ở một nơi</h1>
        <p>Đăng nhập để đặt lịch bằng hồ sơ có sẵn, xem lịch hẹn và kết quả khám. Dùng chung tài khoản với ứng dụng D-CARE.</p>
        <img src="/website/hero-family.webp" alt="" />
      </div>
      <form className="w-card w-auth__card" onSubmit={submit} noValidate>
        <h2>{title}</h2>
        <p>{subtitle}</p>

        {mode === MODE.LOGIN && (
          <>
            <label className="w-field">
              <span>Số điện thoại hoặc email</span>
              <input className="w-input" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="09xx xxx xxx" autoComplete="username" />
            </label>
            <label className="w-field">
              <span className="w-auth__label-row">
                Mật khẩu
                <button type="button" className="w-auth__link" onClick={() => switchMode(MODE.FORGOT)}>Quên mật khẩu?</button>
              </span>
              <input className="w-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </label>
          </>
        )}

        {mode === MODE.REGISTER && (
          <>
            <label className="w-field">
              <span>Họ và tên</span>
              <input className="w-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nguyễn Văn A" autoComplete="name" />
            </label>
            <div className="w-auth__row">
              <label className="w-field">
                <span>Ngày sinh</span>
                <input className="w-input" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              </label>
              <label className="w-field">
                <span>Giới tính</span>
                <select className="w-select" value={gender} onChange={(e) => setGender(e.target.value)}>
                  {GENDER_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>{g.label}</option>
                  ))}
                </select>
              </label>
            </div>
            <EmailCodeFields {...codeProps} purpose={EMAIL_CODE_PURPOSE.REGISTER} />
          </>
        )}

        {mode === MODE.FORGOT && <EmailCodeFields {...codeProps} purpose={EMAIL_CODE_PURPOSE.RESET_PASSWORD} />}

        {mode !== MODE.LOGIN && (
          <>
            <label className="w-field">
              <span>{mode === MODE.FORGOT ? 'Mật khẩu mới' : 'Mật khẩu'}</span>
              <input className="w-input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Ít nhất ${MIN_PASSWORD} ký tự`} autoComplete="new-password" />
            </label>
            <label className="w-field">
              <span>Nhập lại mật khẩu</span>
              <input className="w-input" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" autoComplete="new-password" />
            </label>
          </>
        )}

        {info && <div className="w-auth__info">{info}</div>}
        {error && <div className="w-error">{error}</div>}
        <button type="submit" className="w-btn w-btn--primary w-btn--block" disabled={loading}>
          {loading ? 'Đang xử lý…' : mode === MODE.LOGIN ? 'Đăng nhập' : mode === MODE.REGISTER ? 'Tạo tài khoản' : 'Đặt mật khẩu mới'}
        </button>

        {mode !== MODE.FORGOT && (
          <>
            <div className="w-auth__or">hoặc</div>
            <GoogleSignInButton onCredential={handleGoogle} />
          </>
        )}

        {mode === MODE.LOGIN ? (
          <>
            <button type="button" className="w-btn w-btn--outline w-btn--block" onClick={() => switchMode(MODE.REGISTER)}>
              Tạo tài khoản mới
            </button>
            <Link to={WEB_ROUTES.BOOKING} className="w-auth__hint">
              Đặt lịch không cần tài khoản
            </Link>
          </>
        ) : (
          <button type="button" className="w-auth__link w-auth__hint" onClick={() => switchMode(MODE.LOGIN)}>
            ← Quay lại đăng nhập
          </button>
        )}
      </form>
    </div>
  );
}
