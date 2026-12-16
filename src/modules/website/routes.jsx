import { Navigate, Route } from 'react-router-dom';
import WebLayout from './WebLayout';
import HomePage from './pages/HomePage';
import BookingPage from './pages/BookingPage';
import LibraryPage from './pages/LibraryPage';
import WebLoginPage from './pages/WebLoginPage';
import ComingSoonPage from './pages/ComingSoonPage';
import ScreeningRedirect from './pages/ScreeningRedirect';
import { WEB_ROUTES } from './data/site';

/** Trang của đợt 2–3 (đang làm), có tiêu đề đúng như thiết kế. */
const LATER_PAGES = [
  { path: WEB_ROUTES.PACKAGES, title: 'Gói bác sĩ gia đình theo năm', sub: 'Bảng so sánh chi tiết các gói thành viên đang được hoàn thiện.' },
  { path: WEB_ROUTES.DOCTORS, title: 'Bác sĩ gia đình', sub: 'Danh sách bác sĩ theo chi nhánh, chuyên môn và ngôn ngữ đang được hoàn thiện.' },
  { path: WEB_ROUTES.BRANCHES, title: 'Hệ thống chi nhánh', sub: 'Bảng 34 chi nhánh theo tỉnh thành đang được hoàn thiện.' },
  { path: WEB_ROUTES.ABOUT, title: 'Về D-CARE', sub: 'Sứ mệnh, đội ngũ và pháp lý của D-CARE đang được cập nhật.' },
  { path: WEB_ROUTES.SUPPORT, title: 'Trung tâm hỗ trợ', sub: 'Câu hỏi thường gặp và biểu mẫu gửi yêu cầu đang được hoàn thiện.' },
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
    {LATER_PAGES.map((p) => (
      <Route key={p.path} path={p.path} element={<ComingSoonPage title={p.title} sub={p.sub} />} />
    ))}
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route>
);
