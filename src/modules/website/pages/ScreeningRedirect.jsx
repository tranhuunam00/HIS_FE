import { Navigate, useLocation } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';

/** /tu-sang-loc → mục 04 của Thư viện (giữ ?tool=). */
export default function ScreeningRedirect() {
  const { search } = useLocation();
  return <Navigate to={`${WEB_ROUTES.LIBRARY}${search}#tu-sang-loc`} replace />;
}
