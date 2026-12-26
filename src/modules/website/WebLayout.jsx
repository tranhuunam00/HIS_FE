import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import './website.css';
import { Toast } from './components/ui';
import { useContact } from './hooks';
import { WEB_ROUTES } from './data/site';
import { SiteFooter, SiteHeader } from './design/SiteChrome';
import { webApi } from './services/webApi';
import { useWebSession, useWebTheme } from './utils';

export default function WebLayout() {
  const CONTACT = useContact();
  const session = useWebSession();
  const [theme, toggleTheme] = useWebTheme();
  const [toast, setToast] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const clearToast = useCallback(() => setToast(''), []);

  // Sang trang mới: lên đầu trang, hoặc cuộn tới mục #id nếu có
  // (dữ liệu tải sau làm mục bị đẩy xuống → cuộn lại vài lần cho tới khi người dùng tự cuộn)
  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const id = decodeURIComponent(location.hash.slice(1));
    let userMoved = false;
    const stop = () => (userMoved = true);
    const go = (behavior) => {
      if (userMoved) return;
      document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' });
    };
    if (document.getElementById(id)) go('smooth');
    else window.scrollTo(0, 0);
    const timers = [400, 1000, 2000].map((ms) => setTimeout(() => go('auto'), ms));
    window.addEventListener('wheel', stop, { passive: true });
    window.addEventListener('touchmove', stop, { passive: true });
    window.addEventListener('keydown', stop);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchmove', stop);
      window.removeEventListener('keydown', stop);
    };
  }, [location.pathname, location.hash]);

  // Rời trang trước rồi mới xoá phiên: nếu xoá ngay, trang tài khoản (chưa kịp gỡ) sẽ tự chuyển sang /dang-nhap.
  const pendingLogout = useRef(false);
  useEffect(() => {
    if (pendingLogout.current && location.pathname === WEB_ROUTES.HOME) {
      pendingLogout.current = false;
      webApi.logout();
    }
  }, [location.pathname]);
  const logout = () => {
    setToast('Đã đăng xuất.');
    if (location.pathname === WEB_ROUTES.HOME) {
      webApi.logout();
      return;
    }
    pendingLogout.current = true;
    navigate(WEB_ROUTES.HOME);
  };

  const loginTo = `${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(location.pathname + location.search)}`;
  // W2.1 Đăng nhập là trang riêng, không có đầu/chân trang chung
  const bare = location.pathname === WEB_ROUTES.LOGIN;

  return (
    <div className="web" data-theme={theme}>
      {!bare && <SiteHeader contact={CONTACT} session={session} theme={theme} toggleTheme={toggleTheme} loginTo={loginTo} onLogout={logout} />}
      <main className="w-main">
        <Outlet context={{ toast: setToast, session, theme, toggleTheme, contact: CONTACT, logout }} />
      </main>
      {!bare && <SiteFooter contact={CONTACT} />}
      <Toast message={toast} onDone={clearToast} />
    </div>
  );
}
