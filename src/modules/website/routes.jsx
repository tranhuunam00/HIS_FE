import { Navigate, Route } from 'react-router-dom';
import WebLayout from './WebLayout';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import LibraryPage from './pages/LibraryPage';
import WebLoginPage from './pages/WebLoginPage';
import AccountShell from './account/AccountShell';
import OverviewPage from './account/OverviewPage';
import HealthRecordPage from './account/HealthRecordPage';
import TelehealthPage from './account/TelehealthPage';
import ReferralPage from './account/ReferralPage';
import PreventionPage from './account/PreventionPage';
import ScreeningRedirect from './pages/ScreeningRedirect';
import HomeCarePage from './pages/HomeCarePage';
import SpecialistPage from './pages/SpecialistPage';
import GeneralCheckupPage from './pages/GeneralCheckupPage';
import TelehealthInfoPage from './pages/TelehealthInfoPage';
import KeepQueryRedirect from './pages/KeepQueryRedirect';
import DoctorsPage from './pages/DoctorsPage';
import DoctorDetailPage from './pages/DoctorDetailPage';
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
    <Route path={WEB_ROUTES.ACCOUNT} element={<AccountShell />}>
      <Route index element={<OverviewPage />} />
      <Route path="ho-so" element={<HealthRecordPage />} />
      <Route path="kham-truc-tuyen" element={<TelehealthPage />} />
      <Route path="ket-noi" element={<ReferralPage />} />
      <Route path="du-phong" element={<PreventionPage />} />
    </Route>
    <Route path={WEB_ROUTES.LIBRARY} element={<LibraryPage />} />
    <Route path={WEB_ROUTES.SCREENING} element={<ScreeningRedirect />} />
    <Route path={WEB_ROUTES.HOME_CARE} element={<HomeCarePage />} />
    <Route path={WEB_ROUTES.SPECIALIST} element={<SpecialistPage />} />
    <Route path={WEB_ROUTES.GENERAL} element={<GeneralCheckupPage />} />
    <Route path={WEB_ROUTES.TELEHEALTH} element={<TelehealthInfoPage />} />
    <Route path={WEB_ROUTES.PACKAGES} element={<KeepQueryRedirect to={WEB_ROUTES.HOME_CARE} hash="goi" />} />
    <Route path={WEB_ROUTES.DOCTORS} element={<DoctorsPage />} />
    <Route path={`${WEB_ROUTES.DOCTORS}/:id`} element={<DoctorDetailPage />} />
    <Route path={WEB_ROUTES.BRANCHES} element={<Navigate to={`${WEB_ROUTES.DOCTORS}#chi-nhanh`} replace />} />
    <Route path={WEB_ROUTES.ABOUT} element={<AboutPage />} />
    <Route path={WEB_ROUTES.SUPPORT} element={<SupportPage />} />
    <Route path={WEB_ROUTES.POLICY} element={<PolicyPage key="privacy" page="privacy" />} />
    <Route path={`${WEB_ROUTES.POLICY}/thanh-toan`} element={<PolicyPage key="payment" page="payment" />} />
    <Route path={WEB_ROUTES.QUALITY} element={<PolicyPage key="quality" page="quality" />} />
    <Route path={`${WEB_ROUTES.QUALITY}/:slug`} element={<ProcessPage kind="QUALITY_PROCESS" />} />
    <Route path="/huong-dan" element={<Navigate to={WEB_ROUTES.SUPPORT} replace />} />
    <Route path="/huong-dan/:slug" element={<ProcessPage kind="GUIDE" />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>
);
