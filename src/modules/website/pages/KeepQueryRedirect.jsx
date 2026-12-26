import { Navigate, useLocation } from 'react-router-dom';

/** Chuyển đường dẫn cũ sang trang mới, giữ nguyên tham số ?… (vd. /goi-dich-vu?doctorId= → /kham-tai-nha?doctorId=#goi). */
export default function KeepQueryRedirect({ to, hash = '' }) {
  const { search, hash: oldHash } = useLocation();
  return <Navigate to={`${to}${search}${oldHash || (hash ? `#${hash}` : '')}`} replace />;
}
