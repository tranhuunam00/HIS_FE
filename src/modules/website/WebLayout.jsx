import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import './website.css';
import { BrandLockup, Toast } from './components/ui';
import { useContact } from './hooks';
import { FOOTER_COLUMNS, MAIN_NAV, TOP_LINKS, WEB_ROUTES } from './data/site';
import { webApi } from './services/webApi';
import { useWebSession, useWebTheme } from './utils';

function NavDropdown({ item }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);
  const active = item.children.some((c) => location.pathname === c.to);
  return (
    <div className="w-nav__drop" ref={ref}>
      <button type="button" className={`w-nav__link${active ? ' is-active' : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {item.label} <ChevronDown size={15} />
      </button>
      {open && (
        <div className="w-nav__menu">
          {item.children.map((c) => (
            <Link key={c.to} to={c.to} onClick={() => setOpen(false)}>
              {c.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/** Menu cho tablet, điện thoại (thanh điều hướng chính ẩn dưới 1180px). */
function MobileMenu({ session, loginTo, theme, toggleTheme }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const [path, setPath] = useState(location.pathname);
  if (path !== location.pathname) {
    // Sang trang khác thì đóng menu
    setPath(location.pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  const links = MAIN_NAV.flatMap((item) => item.children || [item]);
  return (
    <>
      <button type="button" className="w-icon-btn w-menu-btn" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={19} /> : <Menu size={19} />}
      </button>
      {open && (
        <nav className="w-mobile-nav" aria-label="Điều hướng chính">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'is-active' : undefined)}>
              {l.label}
            </NavLink>
          ))}
          <button type="button" className="w-mobile-nav__theme" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />} {theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
          </button>
          {session ? (
            <Link to={WEB_ROUTES.ACCOUNT} className="w-btn w-btn--outline w-btn--block">
              Tài khoản của tôi
            </Link>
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

export default function WebLayout() {
  const CONTACT = useContact();
  const session = useWebSession();
  const [theme, toggleTheme] = useWebTheme();
  const [toast, setToast] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const clearToast = useCallback(() => setToast(''), []);

  // Sang trang mới: lên đầu trang, hoặc cuộn tới mục #id nếu có
  useEffect(() => {
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  const logout = () => {
    webApi.logout();
    setToast('Đã đăng xuất.');
    navigate(WEB_ROUTES.HOME);
  };

  return (
    <div className="web" data-theme={theme}>
      <div className="w-topbar">
        <div className="w-container w-topbar__inner">
          <span>
            {CONTACT.hotline && (
              <>
                Tổng đài <a href={`tel:${CONTACT.hotlineTel}`}>{CONTACT.hotline}</a>
                {CONTACT.hours && ` · ${CONTACT.hours}`}
              </>
            )}
          </span>
          <nav aria-label="Chính sách">
            {TOP_LINKS.map((l) => (
              <Link key={l.label} to={l.to}>
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <header className="w-header">
        <div className="w-container w-header__inner">
          <BrandLockup />
          <nav className="w-nav" aria-label="Điều hướng chính">
            {MAIN_NAV.map((item) =>
              item.children ? (
                <NavDropdown key={item.label} item={item} />
              ) : (
                <NavLink key={item.to} to={item.to} className={({ isActive }) => `w-nav__link${isActive ? ' is-active' : ''}`}>
                  {item.label}
                </NavLink>
              ),
            )}
          </nav>
          <div className="w-header__actions">
            <button type="button" className="w-icon-btn w-theme-btn" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {session ? (
              <>
                <Link to={WEB_ROUTES.ACCOUNT} className="w-header__user" title="Tài khoản của tôi">
                  {session.user?.name || 'Tài khoản của tôi'}
                </Link>
                <button type="button" className="w-icon-btn" onClick={logout} aria-label="Đăng xuất" title="Đăng xuất">
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <Link to={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(location.pathname + location.search)}`} className="w-btn w-btn--ghost">
                Đăng nhập
              </Link>
            )}
            <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--primary w-header__book">
              Đặt lịch khám
            </Link>
            <MobileMenu session={session} theme={theme} toggleTheme={toggleTheme} loginTo={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(location.pathname + location.search)}`} />
          </div>
        </div>
      </header>

      <main className="w-main">
        <Outlet context={{ toast: setToast, session }} />
      </main>

      <footer className="w-footer">
        <div className="w-container">
          <div className="w-footer__grid">
            <div className="w-footer__brand">
              <BrandLockup />
              <p>Hệ thống phòng khám bác sĩ gia đình – vì một sức khỏe tốt hơn cho mọi người.</p>
            </div>
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} className="w-footer__col">
                <h4>{col.title}</h4>
                {col.links.map((l) => (
                  <Link key={l.label} to={l.to}>
                    {l.label}
                  </Link>
                ))}
              </div>
            ))}
            <div className="w-footer__col">
              <h4>Liên hệ</h4>
              <span>
                {CONTACT.hotline && (
                  <>
                    Tổng đài: <a href={`tel:${CONTACT.hotlineTel}`}><b>{CONTACT.hotline}</b></a>
                  </>
                )}
              </span>
              {CONTACT.email && <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>}
              <span>{CONTACT.hours}</span>
            </div>
          </div>
          <div className="w-footer__legal">© D-CARE · Dữ liệu cá nhân được bảo vệ theo Nghị định 13/2023/NĐ-CP</div>
        </div>
      </footer>

      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}
