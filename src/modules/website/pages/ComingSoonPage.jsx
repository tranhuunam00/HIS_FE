import { Link } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { useContact } from '../hooks';

/** Trang của đợt sau (Gói dịch vụ, Bác sĩ, Chi nhánh, Giới thiệu, Hỗ trợ, Chính sách): vẫn có lối đặt lịch và gọi tổng đài. */
export default function ComingSoonPage({ title, sub }) {
  const CONTACT = useContact();
  return (
    <div className="w-container">
      <div className="w-card w-soon">
        <div className="w-eyebrow">D-CARE</div>
        <h1>{title}</h1>
        <p>{sub || 'Nội dung trang đang được cập nhật.'} Bạn vẫn có thể đặt lịch ngay hoặc gọi tổng đài để được tư vấn.</p>
        <div className="w-cta__actions">
          <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--primary">
            Đặt lịch khám
          </Link>
          {CONTACT.hotline && (
            <a href={`tel:${CONTACT.hotlineTel}`} className="w-btn w-btn--outline">
              Gọi {CONTACT.hotline}
            </a>
          )}
          <Link to={WEB_ROUTES.HOME} className="w-btn w-btn--ghost">
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
