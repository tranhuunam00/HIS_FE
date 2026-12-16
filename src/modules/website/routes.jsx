import { Navigate, Route } from 'react-router-dom';
import WebLayout from './WebLayout';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import LibraryPage from './pages/LibraryPage';
import WebLoginPage from './pages/WebLoginPage';
import ComingSoonPage from './pages/ComingSoonPage';
import ScreeningRedirect from './pages/ScreeningRedirect';
import PackagesPage from './pages/PackagesPage';
import DoctorsPage from './pages/DoctorsPage';
import BranchesPage from './pages/BranchesPage';
import AboutPage from './pages/AboutPage';
import SupportPage from './pages/SupportPage';
import { WEB_ROUTES } from './data/site';

/** Trang của đợt 3 (đang làm), có tiêu đề đúng như thiết kế. */
const LATER_PAGES = [
  { path: WEB_ROUTES.POLICY, title: 'Chính sách & kiểm soát chất lượng', sub: 'Chính sách bảo mật, thanh toán, hoàn tiền đang được cập nhật.' },
  { path: `${WEB_ROUTES.QUALITY}/*`, title: 'Kiểm soát chất lượng', sub: 'Quy trình kiểm soát chất lượng từng dịch vụ đang được cập nhật.' },
  { path: WEB_ROUTES.QUALITY, title: 'Kiểm soát chất lượng', sub: 'Quy trình kiểm soát chất lượng từng dịch vụ đang được cập nhật.' },
  { path: '/huong-dan/*', title: 'Hướng dẫn sử dụng dịch vụ', sub: 'Hướng dẫn đặt lịch, thanh toán và dùng thẻ BHYT đang được cập nhật.' },
];

/** Website công khai cho người dùng (PDF trang 1–44). Cổng nhân viên vẫn ở /login và /admin/*. */
export const websiteRoutes = (
  <Route element={<WebLayout />}>
    <Route index element={<HomePage />} />
    <Route path={WEB_ROUTES.BOOKING} element={<BookingPage />} />
    <Route path={WEB_ROUTES.LOGIN} element={<WebLoginPage />} />
    <Route path={WEB_ROUTES.LIBRARY} element={<LibraryPage />} />
    <Route path={WEB_ROUTES.SCREENING} element={<ScreeningRedirect />} />
    <Route path={WEB_ROUTES.PACKAGES} element={<PackagesPage />} />
    <Route path={WEB_ROUTES.DOCTORS} element={<DoctorsPage />} />
    <Route path={WEB_ROUTES.BRANCHES} element={<BranchesPage />} />
    <Route path={WEB_ROUTES.ABOUT} element={<AboutPage />} />
    <Route path={WEB_ROUTES.SUPPORT} element={<SupportPage />} />
    {LATER_PAGES.map((p) => (
      <Route key={p.path} path={p.path} element={<ComingSoonPage title={p.title} sub={p.sub} />} />
    ))}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>
);
