import { Navigate, Route } from 'react-router-dom';
import WebLayout from './WebLayout';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import LibraryPage from './pages/LibraryPage';
import WebLoginPage from './pages/WebLoginPage';
import AccountPage from './pages/AccountPage';
import ScreeningRedirect from './pages/ScreeningRedirect';
import PackagesPage from './pages/PackagesPage';
import DoctorsPage from './pages/DoctorsPage';
import BranchesPage from './pages/BranchesPage';
import AboutPage from './pages/AboutPage';
import SupportPage from './pages/SupportPage';
import PolicyPage from './pages/PolicyPage';
import ProcessPage from './pages/ProcessPage';
import { WEB_ROUTES } from './data/site';

/** Website công khai cho người dùng (PDF trang 1–44). Cổng nhân viên vẫn ở /login và /admin/*. */
export const websiteRoutes = (
  <Route element={<WebLayout />}>
    <Route index element={<HomePage />} />
    <Route path={WEB_ROUTES.BOOKING} element={<BookingPage />} />
    <Route path={WEB_ROUTES.LOGIN} element={<WebLoginPage />} />
    <Route path={WEB_ROUTES.ACCOUNT} element={<AccountPage />} />
    <Route path={WEB_ROUTES.LIBRARY} element={<LibraryPage />} />
    <Route path={WEB_ROUTES.SCREENING} element={<ScreeningRedirect />} />
    <Route path={WEB_ROUTES.PACKAGES} element={<PackagesPage />} />
    <Route path={WEB_ROUTES.DOCTORS} element={<DoctorsPage />} />
    <Route path={WEB_ROUTES.BRANCHES} element={<BranchesPage />} />
    <Route path={WEB_ROUTES.ABOUT} element={<AboutPage />} />
    <Route path={WEB_ROUTES.SUPPORT} element={<SupportPage />} />
    <Route path={WEB_ROUTES.POLICY} element={<PolicyPage />} />
    <Route path={WEB_ROUTES.QUALITY} element={<Navigate to={`${WEB_ROUTES.POLICY}#kiem-soat-chat-luong`} replace />} />
    <Route path={`${WEB_ROUTES.QUALITY}/:slug`} element={<ProcessPage kind="QUALITY_PROCESS" />} />
    <Route path="/huong-dan" element={<Navigate to={WEB_ROUTES.SUPPORT} replace />} />
    <Route path="/huong-dan/:slug" element={<ProcessPage kind="GUIDE" />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>
);
