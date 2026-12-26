/* Thanh đầu trang + chân trang theo thiết kế (giống nhau ở mọi bảng W*, trừ W2.1 Đăng nhập). */
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { A } from './kit';
import { initials } from './tokens';

const LOGO = '/website/d/c9e6ec087749.png';

/** Menu phụ (dải trên cùng). match: các đường dẫn làm mục này sáng lên. */
const UTIL = [
  { label: 'Về D-CARE', to: '/gioi-thieu', match: ['/gioi-thieu'] },
  { label: 'Chính sách bảo mật', to: '/chinh-sach#bao-mat', match: ['/chinh-sach'] },
  { label: 'Kiểm soát chất lượng', to: '/chinh-sach/kiem-soat-chat-luong', match: ['/chinh-sach/kiem-soat-chat-luong'] },
];

/** Menu chính. */
const NAV = [
  { label: 'Khám tại nhà', to: '/kham-tai-nha' },
  { label: 'Khám chuyên khoa', to: '/kham-chuyen-khoa' },
  { label: 'Khám tổng quát', to: '/kham-tong-quat' },
  { label: 'Khám từ xa', to: '/kham-tu-xa' },
  { label: 'Thư viện sức khỏe', to: '/thu-vien' },
  { label: 'Hỗ trợ', to: '/ho-tro', also: ['/huong-dan', '/chinh-sach/thanh-toan'] },
];

const navStyle = (on) => ({
  height: '36px',
  padding: '0 8px',
  borderRadius: '8px',
  whiteSpace: 'nowrap',
  display: 'flex',
  alignItems: 'center',
  textDecoration: 'none',
  fontSize: '12px',
  letterSpacing: '0.2px',
  textTransform: 'uppercase',
  color: on ? 'var(--accent-ink)' : 'var(--muted)',
  background: on ? 'var(--accent-soft)' : 'transparent',
  fontWeight: on ? '700' : '600',
  ...(on ? { boxShadow: 'inset 0 -2px 0 var(--accent)' } : {}),
});

const utilStyle = (on) => ({
  height: '26px',
  padding: '0 10px',
  borderRadius: '999px',
  display: 'flex',
  alignItems: 'center',
  textDecoration: 'none',
  fontSize: '11px',
  letterSpacing: '0.4px',
  textTransform: 'uppercase',
  whiteSpace: 'nowrap',
  background: on ? 'var(--surface)' : 'transparent',
  color: on ? 'var(--accent-ink)' : 'var(--muted)',
  fontWeight: on ? '700' : '600',
  ...(on ? { boxShadow: 'inset 0 0 0 1.5px var(--accent)' } : {}),
});

const findStyle = (on) => ({
  height: '26px',
  padding: '0 10px',
  borderRadius: '999px',
  background: on ? 'var(--feature)' : 'var(--accent)',
  color: on ? 'var(--feature-text)' : 'var(--on-accent)',
  textDecoration: 'none',
  fontSize: '11px',
  fontWeight: '700',
  letterSpacing: '0.4px',
  textTransform: 'uppercase',
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  whiteSpace: 'nowrap',
  ...(on ? { boxShadow: '0 0 0 2px var(--surface-2), 0 0 0 4px var(--accent)' } : {}),
});

const startsWith = (path, base) => path === base || path.startsWith(`${base}/`);

function utilActive(path, item) {
  if (item.to.startsWith('/chinh-sach#')) return path === '/chinh-sach';
  return item.match.some((m) => startsWith(path, m));
}

export function BrandMark({ size = 'sm' }) {
  const lg = size === 'lg';
  return (
    <A href="/" aria-label="D-CARE – An tâm từng nhịp sống – Trang chủ" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none' }}>
      <span style={{ width: lg ? '48px' : '40px', height: lg ? '48px' : '40px', borderRadius: lg ? '12px' : '10px', background: 'var(--logo-bg)', padding: lg ? '4px' : '3px', display: 'flex', flex: '0 0 auto' }}>
        <img src={LOGO} alt="" width={lg ? 40 : 34} height={lg ? 40 : 34} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: '1px', lineHeight: '1.1' }}>
        <span style={{ fontWeight: '800', fontSize: lg ? '22px' : '18px', letterSpacing: '0.2px', color: 'var(--brand-navy)' }}>D-CARE</span>
        <span className="w-brand-tag" style={{ fontSize: lg ? '13px' : '11px', fontWeight: '500', color: 'var(--accent-ink)', whiteSpace: 'nowrap' }}>An tâm từng nhịp sống</span>
      </span>
    </A>
  );
}

export function ThemeButton({ theme, toggleTheme, className }) {
  return (
    <button
      type="button"
      className={className}
      onClick={toggleTheme}
      aria-label={theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
      style={{ width: '40px', height: '40px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
    >
      {theme === 'dark' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      )}
    </button>
  );
}

/** Menu thu gọn cho màn hình hẹp (thiết kế ẩn menu chính dưới 900px). */
function MobileMenu({ session, loginTo, onLogout, theme, toggleTheme }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const [path, setPath] = useState(location.pathname);
  if (path !== location.pathname) {
    setPath(location.pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="w-icon-btn w-menu-btn" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={19} /> : <Menu size={19} />}
      </button>
      {open && (
        <nav className="w-mobile-nav" aria-label="Điều hướng chính">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
            Trang chủ
          </NavLink>
          {NAV.map((l) => (
            <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
              {l.label}
            </NavLink>
          ))}
          <NavLink to="/bac-si" className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
            Tìm bác sĩ
          </NavLink>
          {UTIL.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
          {toggleTheme && (
            <button type="button" className="w-mobile-nav__theme" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />} {theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}
            </button>
          )}
          {session ? (
            <>
              <Link to="/tai-khoan" className="w-btn w-btn--outline w-btn--block">
                Tài khoản của tôi
              </Link>
              <button type="button" className="w-btn w-btn--ghost w-btn--block" onClick={onLogout}>
                Đăng xuất
              </button>
            </>
          ) : (
            <Link to={loginTo} className="w-btn w-btn--outline w-btn--block">
              Đăng nhập
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

export function SiteHeader({ contact, session, theme, toggleTheme, loginTo, onLogout }) {
  const { pathname } = useLocation();
  const findOn = startsWith(pathname, '/bac-si') || startsWith(pathname, '/chi-nhanh');
  const userName = session?.user?.name || session?.user?.fullName || '';
  return (
    <header className="w-site-header" style={{ position: 'sticky', top: 0, zIndex: 30, background: 'var(--bg)', borderBottom: '1px solid var(--line)' }}>
      <div className="w-util-bar" style={{ borderBottom: '1px solid var(--line)', background: 'var(--surface-2)' }}>
        <nav aria-label="Menu phụ" style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 24px', minHeight: '36px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '6px 20px' }}>
          <span className="hide-sm" style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {contact.hotline && (
              <>
                Tổng đài{' '}
                <a href={`tel:${contact.hotlineTel}`} style={{ color: 'var(--text)', fontWeight: '700', textDecoration: 'none' }}>
                  {contact.hotline}
                </a>
                {contact.hours && ` · ${contact.hours}`}
              </>
            )}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 6px', padding: '5px 0' }}>
            <A href="/bac-si#tim-bac-si" className="util-find" aria-current={findOn ? 'page' : undefined} style={findStyle(findOn)}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3" />
              </svg>
              Tìm bác sĩ
            </A>
            {UTIL.map((u) => {
              const on = utilActive(pathname, u);
              return (
                <A key={u.label} href={u.to} className="util-i" aria-current={on ? 'page' : undefined} style={utilStyle(on)}>
                  {u.label}
                </A>
              );
            })}
          </div>
        </nav>
      </div>
      <div className="w-head-row" style={{ maxWidth: '1280px', margin: '0 auto', padding: '12px 24px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', position: 'relative' }}>
        <BrandMark />
        <nav aria-label="Điều hướng chính" className="hide-sm w-main-nav" style={{ display: 'flex', alignItems: 'center', gap: '0', flex: '1 1 auto' }}>
          <A
            href="/"
            className="nav-i"
            aria-label="Trang chủ"
            aria-current={pathname === '/' ? 'page' : undefined}
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: '0 0 auto',
              color: pathname === '/' ? 'var(--accent-ink)' : 'var(--muted)',
              background: pathname === '/' ? 'var(--accent-soft)' : 'transparent',
              ...(pathname === '/' ? { boxShadow: 'inset 0 -2px 0 var(--accent)' } : {}),
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
            </svg>
          </A>
          {NAV.map((n) => {
            const on = startsWith(pathname, n.to) || (n.also || []).some((b) => startsWith(pathname, b));
            return (
              <A key={n.to} href={n.to} className="nav-i" aria-current={on ? 'page' : undefined} style={navStyle(on)}>
                {n.label}
              </A>
            );
          })}
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' }}>
          <ThemeButton className="w-theme-btn" theme={theme} toggleTheme={toggleTheme} />
          {session ? (
            <>
              <A
                href="/tai-khoan"
                aria-label={`Tài khoản của tôi: ${userName}`}
                title={userName || 'Tài khoản của tôi'}
                style={{ width: '40px', height: '40px', borderRadius: '50%', border: '2px solid var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', position: 'relative' }}
              >
                <span style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '13px', fontWeight: '700' }}>
                  {initials(userName) || 'TK'}
                </span>
              </A>
              <button type="button" className="hide-sm" onClick={onLogout} aria-label="Đăng xuất" title="Đăng xuất" style={{ width: '40px', height: '40px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <A href={loginTo} className="hide-sm" style={{ height: '40px', padding: '0 10px', borderRadius: '10px', display: 'flex', alignItems: 'center', textDecoration: 'none', fontSize: '14px', fontWeight: '600', color: 'var(--text)' }}>
              Đăng nhập
            </A>
          )}
          <A href="/dat-lich" style={{ height: '40px', padding: '0 16px', borderRadius: '10px', display: 'flex', alignItems: 'center', textDecoration: 'none', fontSize: '14px', fontWeight: '600', color: 'var(--on-accent)', background: 'var(--accent)', whiteSpace: 'nowrap' }}>
            <span className="w-cta-long">Đặt lịch khám</span>
            <span className="w-cta-short">Đặt lịch</span>
          </A>
          <MobileMenu session={session} loginTo={loginTo} onLogout={onLogout} theme={theme} toggleTheme={toggleTheme} />
        </div>
      </div>
    </header>
  );
}

const footLink = { color: 'var(--muted)', textDecoration: 'none' };

export function SiteFooter({ contact }) {
  return (
    <footer style={{ borderTop: '1px solid var(--line)', background: 'var(--bg)' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px', display: 'flex', flexWrap: 'wrap', gap: '32px', justifyContent: 'space-between', fontSize: '14px', color: 'var(--muted)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '320px' }}>
          <BrandMark size="lg" />
          <span>Hệ thống phòng khám bác sĩ gia đình – vì một sức khỏe tốt hơn cho mọi người.</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ color: 'var(--text)' }}>Dịch vụ</strong>
          <A href="/kham-tai-nha" style={footLink}>Khám tại nhà</A>
          <A href="/kham-chuyen-khoa" style={footLink}>Khám chuyên khoa</A>
          <A href="/kham-tong-quat" style={footLink}>Khám tổng quát</A>
          <A href="/kham-tu-xa" style={footLink}>Khám từ xa</A>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ color: 'var(--text)' }}>Về D-CARE</strong>
          <A href="/gioi-thieu" style={footLink}>Giới thiệu</A>
          <A href="/chinh-sach#bao-mat" style={footLink}>Chính sách bảo mật</A>
          <A href="/chinh-sach/kiem-soat-chat-luong" style={footLink}>Kiểm soát chất lượng</A>
          <A href="/thu-vien" style={footLink}>Thư viện sức khỏe</A>
          <A href="/thu-vien#sang-loc" style={footLink}>Tự sàng lọc</A>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ color: 'var(--text)' }}>Hỗ trợ</strong>
          <A href="/ho-tro" style={footLink}>Trung tâm hỗ trợ</A>
          <A href="/ho-tro#huong-dan" style={footLink}>Hướng dẫn sử dụng dịch vụ</A>
          <A href="/chinh-sach/thanh-toan#thanh-toan" style={footLink}>Chính sách thanh toán</A>
          <A href="/chinh-sach/thanh-toan#hoan-tien" style={footLink}>Chính sách hoàn tiền</A>
          <A href="/ho-tro#danh-ba" style={footLink}>Cơ sở liên kết</A>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ color: 'var(--text)' }}>Liên hệ</strong>
          {contact.hotline && (
            <span>
              Tổng đài:{' '}
              <a href={`tel:${contact.hotlineTel}`} style={{ color: 'var(--text)', fontWeight: '700', textDecoration: 'none' }}>
                {contact.hotline}
              </a>
            </span>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}`} style={{ color: 'var(--text)', textDecoration: 'none' }}>
              {contact.email}
            </a>
          )}
          {contact.hours && <span>{contact.hours}</span>}
        </div>
        <div style={{ flexBasis: '100%', borderTop: '1px solid var(--line)', paddingTop: '16px', fontSize: '12px' }}>© D-CARE · Dữ liệu cá nhân được bảo vệ theo Luật Bảo vệ dữ liệu cá nhân 2025</div>
      </div>
    </footer>
  );
}
