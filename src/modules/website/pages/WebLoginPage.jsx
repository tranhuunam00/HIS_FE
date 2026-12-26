import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import GoogleSignInButton from '../../../components/Auth/GoogleSignInButton';
import { A, Icon } from '../design/kit';
import { ThemeButton } from '../design/SiteChrome';
import { useSoon } from '../design/hooks';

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
  [MODE.LOGIN]: ['Chào mừng trở lại', 'Đăng nhập để xem hồ sơ và lịch hẹn của cả nhà.'],
  [MODE.REGISTER]: ['Tạo tài khoản gia đình', 'Dùng chung tài khoản với ứng dụng D-CARE. Mã xác thực gửi về email của bạn.'],
  [MODE.FORGOT]: ['Quên mật khẩu', 'Nhập email đã đăng ký, chúng tôi gửi mã 6 số để đặt mật khẩu mới.'],
};

const PILLARS = [
  ['C', 'Toàn diện', 'Một đầu mối chăm sóc mọi thành viên.'],
  ['A', 'Liên tục', 'Hồ sơ theo suốt quá trình khám chữa.'],
  ['R', 'Kết nối', 'Chuyển tuyến, hồi chuyển khép kín.'],
  ['E', 'Dự phòng', 'Nhắc tiêm chủng, tầm soát đúng hạn.'],
];

const ALT_METHODS = [
  { t: 'Sinh trắc học', s: 'Passkey, vân tay', d: 'M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0' },
  { t: 'VNeID', s: 'Định danh điện tử', d: 'M3 5h18v14H3zM9 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM14 10h4M14 14h3' },
  { t: 'Mã QR', s: 'Quét bằng app', d: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2' },
];

const LABEL = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };
const INPUT = { height: '52px', borderRadius: '14px', border: '1.5px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '16px', padding: '0 14px', width: '100%', minWidth: '0' };
const GROUP = { display: 'flex', height: '52px', borderRadius: '14px', border: '1.5px solid var(--line)', background: 'var(--surface)', overflow: 'hidden' };
const GROUP_INPUT = { flex: '1', minWidth: '0', border: '0', background: 'transparent', color: 'var(--text)', font: 'inherit', fontSize: '16px', padding: '0 14px', outline: 'none' };
const PREFIX = { padding: '0 16px', display: 'flex', alignItems: 'center', fontWeight: '600', fontSize: '15px', color: 'var(--text)', borderRight: '1px solid var(--line)' };
const PRIMARY = { height: '54px', borderRadius: '14px', border: '0', background: 'var(--accent)', color: 'var(--on-accent)', font: 'inherit', fontWeight: '700', fontSize: '16px', cursor: 'pointer', boxShadow: '0 8px 20px rgba(0,133,123,0.25)' };
const TEXT_BTN = { height: '36px', border: '0', background: 'transparent', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer', padding: '0' };
const tabStyle = (on) => ({
  height: '44px', borderRadius: '10px', border: '0', font: 'inherit', fontSize: '15px', fontWeight: '700', cursor: 'pointer',
  ...(on ? { background: 'var(--surface)', color: 'var(--accent-ink)', boxShadow: '0 1px 3px rgba(12,34,64,0.12)' } : { background: 'transparent', color: 'var(--muted)' }),
});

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
      <label style={LABEL}>
        Email
        <span style={GROUP}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@email.com" autoComplete="email" style={GROUP_INPUT} />
          <button
            type="button"
            onClick={send}
            disabled={sending || wait > 0}
            style={{ border: '0', borderLeft: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '700', padding: '0 16px', cursor: sending || wait > 0 ? 'default' : 'pointer', whiteSpace: 'nowrap' }}
          >
            {sending ? 'Đang gửi…' : wait > 0 ? `Gửi lại (${wait}s)` : 'Gửi mã'}
          </button>
        </span>
      </label>
      <label style={LABEL}>
        Mã xác thực (6 số)
        <input
          inputMode="numeric"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="••••••"
          autoComplete="one-time-code"
          className="num"
          style={{ ...INPUT, fontSize: '22px', fontWeight: '700', letterSpacing: '10px', textAlign: 'center' }}
        />
      </label>
    </>
  );
}

export default function WebLoginPage() {
  const { toast, theme, toggleTheme, contact } = useOutletContext();
  const soon = useSoon();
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
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(true);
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
      if (!problem && mode === MODE.REGISTER && !agree) problem = 'Vui lòng đồng ý với Chính sách bảo mật để tạo tài khoản.';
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
  // Ô định danh: số điện thoại hiện tiền tố +84 như thiết kế, gõ email thì đổi sang biểu tượng thư
  const looksEmail = /[@a-zA-Z]/.test(identifier);
  const hotline = contact?.hotline;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <header style={{ maxWidth: '1440px', width: '100%', margin: '0 auto', padding: '20px 32px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <A href="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '40px', padding: '0 14px', borderRadius: '10px', color: 'var(--muted)', textDecoration: 'none', fontSize: '14px', fontWeight: '600' }}>
          <Icon name="back" size={16} /> Về trang chủ
        </A>
        <ThemeButton theme={theme} toggleTheme={toggleTheme} />
      </header>
      <div className="w-login" style={{ flex: '1', maxWidth: '1440px', width: '100%', margin: '0 auto', padding: '16px 32px 32px', display: 'grid', gridTemplateColumns: 'minmax(0, 1.08fr) minmax(0, 1fr)', gap: '32px' }}>
        <section
          aria-label="D-CARE"
          className="w-login__brand"
          style={{ position: 'relative', overflow: 'hidden', borderRadius: '32px', background: 'radial-gradient(110% 80% at 30% 0%, var(--brand-blue) 0%, var(--feature) 55%, var(--feature-2) 100%)', color: 'var(--feature-text)', padding: '56px 56px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '40px' }}
        >
          <span aria-hidden="true" style={{ position: 'absolute', width: '520px', height: '520px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)', top: '-220px', right: '-200px' }} />
          <span aria-hidden="true" style={{ position: 'absolute', width: '360px', height: '360px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.08)', bottom: '-160px', left: '-120px' }} />
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <span style={{ width: '128px', height: '128px', borderRadius: '50%', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 12px rgba(255,255,255,0.12), 0 18px 44px rgba(4,20,40,0.35)' }}>
              <img src="/website/d/c9e6ec087749.png" alt="" width="96" height="96" style={{ width: '96px', height: '96px', display: 'block', objectFit: 'contain' }} />
            </span>
            <strong style={{ marginTop: '28px', fontSize: '52px', lineHeight: '1', fontWeight: '800', letterSpacing: '1.5px' }}>D-CARE</strong>
            <span style={{ marginTop: '10px', fontSize: '18px', fontWeight: '600', color: 'var(--feature-accent)' }}>An tâm từng nhịp sống</span>
            <h1 style={{ margin: '24px 0 0', fontSize: '34px', lineHeight: '1.15', letterSpacing: '-0.8px', fontWeight: '700', color: 'inherit' }}>Bác sĩ riêng cho cả nhà</h1>
            <p style={{ margin: '10px 0 0', fontSize: '16px', lineHeight: '1.6', color: 'var(--feature-muted)', maxWidth: '460px', textAlign: 'left' }}>
              Một tài khoản cho hồ sơ sức khỏe cả gia đình, đặt lịch khám, khám từ xa và nhận kết quả – dùng chung trên web và ứng dụng.
            </p>
          </div>
          <div className="w-login__pillars" style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
            {PILLARS.map(([k, t, s]) => (
              <div key={k} style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)', borderRadius: '16px', padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                <strong style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(111,227,207,0.16)', color: 'var(--feature-accent)', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{k}</strong>
                <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', textAlign: 'left' }}>
                  <strong style={{ fontSize: '15px' }}>{t}</strong>
                  <span style={{ fontSize: '13px', lineHeight: '1.45', color: 'var(--feature-muted)' }}>{s}</span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Đăng nhập, đăng ký" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '8px 24px' }}>
          <form onSubmit={submit} noValidate style={{ width: '100%', maxWidth: '440px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <h2 style={{ margin: '0', fontSize: '30px', letterSpacing: '-0.8px', fontWeight: '700' }}>{title}</h2>
              <span style={{ fontSize: '15px', color: 'var(--muted)' }}>{subtitle}</span>
            </div>
            <div role="tablist" aria-label="Đăng nhập hoặc đăng ký" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', padding: '4px', borderRadius: '14px', background: 'var(--surface-2)' }}>
              {[
                [MODE.LOGIN, 'Đăng nhập'],
                [MODE.REGISTER, 'Đăng ký'],
              ].map(([m, t]) => (
                <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => switchMode(m)} style={tabStyle(mode === m)}>
                  {t}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {mode === MODE.LOGIN && (
                <>
                  <label style={LABEL}>
                    Số điện thoại hoặc email
                    <span style={{ ...GROUP, borderColor: 'var(--accent)' }}>
                      <span style={PREFIX}>{looksEmail ? <Icon name="mail" size={16} /> : '+84'}</span>
                      <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="0912 345 678" autoComplete="username" aria-label="Số điện thoại hoặc email" style={GROUP_INPUT} />
                    </span>
                  </label>
                  <label style={LABEL}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      Mật khẩu
                      <button type="button" onClick={() => switchMode(MODE.FORGOT)} style={{ ...TEXT_BTN, height: 'auto', fontSize: '13px' }}>
                        Quên mật khẩu?
                      </button>
                    </span>
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" style={INPUT} />
                  </label>
                  <label style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '14px', color: 'var(--muted)' }}>
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)' }} /> Ghi nhớ đăng nhập trên thiết bị này
                  </label>
                </>
              )}

              {mode === MODE.REGISTER && (
                <>
                  <label style={LABEL}>
                    Họ và tên chủ hộ
                    <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="NGUYỄN VĂN A" autoComplete="name" style={INPUT} />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <label style={LABEL}>
                      Ngày sinh
                      <input type="date" value={dob} onChange={(e) => setDob(e.target.value)} style={INPUT} />
                    </label>
                    <label style={LABEL}>
                      Giới tính
                      <select value={gender} onChange={(e) => setGender(e.target.value)} style={INPUT}>
                        {GENDER_OPTIONS.map((g) => (
                          <option key={g.value} value={g.value}>
                            {g.label}
                          </option>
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
                  <label style={LABEL}>
                    {mode === MODE.FORGOT ? 'Mật khẩu mới' : 'Mật khẩu'}
                    <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`Ít nhất ${MIN_PASSWORD} ký tự`} autoComplete="new-password" style={INPUT} />
                  </label>
                  <label style={LABEL}>
                    Nhập lại mật khẩu
                    <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••••••" autoComplete="new-password" style={INPUT} />
                  </label>
                </>
              )}

              {mode === MODE.REGISTER && (
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)' }}>
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', marginTop: '1px', flex: '0 0 auto' }} />
                  <span>
                    Tôi đồng ý với <A href="/chinh-sach#bao-mat" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>Chính sách bảo mật</A> và cho phép D-CARE xử lý dữ liệu sức khỏe theo Luật Bảo vệ dữ liệu cá nhân 2025.
                  </span>
                </label>
              )}

              {info && (
                <div role="status" style={{ padding: '12px 14px', borderRadius: '12px', background: 'var(--ok-soft)', color: 'var(--ok)', fontSize: '14px', lineHeight: '1.5' }}>
                  {info}
                </div>
              )}
              {error && (
                <div role="alert" style={{ padding: '12px 14px', borderRadius: '12px', background: 'var(--danger-soft)', color: 'var(--danger)', fontSize: '14px', lineHeight: '1.5' }}>
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} style={{ ...PRIMARY, opacity: loading ? 0.7 : 1 }}>
                {loading ? 'Đang xử lý…' : mode === MODE.LOGIN ? 'Đăng nhập' : mode === MODE.REGISTER ? 'Tạo tài khoản' : 'Đặt mật khẩu mới'}
              </button>
              {mode === MODE.LOGIN && (
                <button type="button" onClick={soon} style={TEXT_BTN}>
                  Nhận mã OTP qua SMS / Zalo để đăng nhập
                </button>
              )}
              {mode === MODE.FORGOT && (
                <button type="button" onClick={() => switchMode(MODE.LOGIN)} style={TEXT_BTN}>
                  ← Quay lại đăng nhập
                </button>
              )}
            </div>

            {mode !== MODE.FORGOT && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px', color: 'var(--muted)' }}>
                  <span style={{ flex: '1', height: '1px', background: 'var(--line)' }} />
                  hoặc xác thực bằng
                  <span style={{ flex: '1', height: '1px', background: 'var(--line)' }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <GoogleSignInButton onCredential={handleGoogle} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px' }}>
                  {ALT_METHODS.map((m) => (
                    <button
                      key={m.t}
                      type="button"
                      onClick={soon}
                      style={{ height: '76px', borderRadius: '14px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '0 8px' }}
                    >
                      <span style={{ color: 'var(--accent-ink)', display: 'flex' }}>
                        <Icon d={m.d} size={20} />
                      </span>
                      <strong style={{ fontSize: '13px' }}>{m.t}</strong>
                      <span style={{ fontSize: '11px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>{m.s}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '10px', paddingTop: '6px' }}>
              {hotline && (
                <a href={`tel:${contact.hotlineTel}`} style={{ height: '40px', padding: '0 16px', borderRadius: '999px', background: 'var(--surface-2)', color: 'var(--text)', textDecoration: 'none', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ color: 'var(--accent-ink)', display: 'flex' }}>
                    <Icon name="phone" size={16} />
                  </span>
                  Hỗ trợ kỹ thuật <strong className="num">{hotline}</strong>
                </a>
              )}
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Bản quyền © {new Date().getFullYear()} DAOGROUP Ltd Co</span>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
