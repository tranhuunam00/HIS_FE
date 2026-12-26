import FamilyPackages from '../components/FamilyPackages';
import { WEB_ROUTES } from '../data/site';
import { A, Icon } from '../design/kit';

const ARROW = 'M5 12h14M13 6l6 6-6 6';
const USERS = 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8';

/** Dịch vụ tại nhà theo lượt (W3.1); "Quy trình" mở quy trình kiểm soát chất lượng tương ứng. */
const HOME_SERVICES = [
  { title: 'Khám bệnh tại nhà', text: 'Bác sĩ gia đình đến khám, kê đơn và lập kế hoạch theo dõi cho người bệnh khó đi lại.', time: '60–90 phút tại nhà', slug: 'kham-tai-nha', icon: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z' },
  { title: 'Lấy máu xét nghiệm tại nhà', text: 'Điều dưỡng lấy mẫu máu, nước tiểu tại nhà; kết quả trả trên app.', time: '15–20 phút tại nhà', slug: 'lay-mau-xet-nghiem-tai-nha', icon: 'M12 2.7s-6.5 6.8-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.5 12 2.7 12 2.7zM9 14.5a3 3 0 0 0 3 3' },
  { title: 'Siêu âm tại nhà', text: 'Siêu âm tổng quát bằng máy xách tay, bác sĩ đọc kết quả ngay tại nhà.', time: '30–45 phút tại nhà', slug: 'sieu-am-tai-nha', icon: 'M2 4h20v13H2zM8 21h8M12 17v4' },
  { title: 'Thay băng, cắt chỉ tại nhà', text: 'Thay băng, cắt chỉ vết mổ đúng kỹ thuật vô khuẩn.', time: '20–30 phút tại nhà', slug: 'thay-bang-cat-chi-tai-nha', icon: 'M3.5 15.5l12-12a3.5 3.5 0 0 1 5 5l-12 12a3.5 3.5 0 0 1-5-5zM8.5 10.5l5 5M11 12h.01M13 10h.01M13 14h.01M15 12h.01' },
  { title: 'Chăm sóc vết thương tại nhà', text: 'Chăm sóc vết thương mạn tính, loét tì đè, vết thương đái tháo đường.', time: '30–45 phút mỗi lần', slug: 'cham-soc-vet-thuong-tai-nha', icon: 'M12 5v14M5 12h14' },
  { title: 'Tập phục hồi chức năng tại nhà', text: 'Kỹ thuật viên tập phục hồi chức năng sau đột quỵ, chấn thương, phẫu thuật.', time: '45–60 phút mỗi buổi', slug: 'phuc-hoi-chuc-nang-tai-nha', icon: 'M13.5 5.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5zM9 21l2.5-6 3 2.5V21M7 12.5l2.5-4 4 1 2.5 3.5M11.5 15l-1-5.5' },
];

const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const H2 = { margin: '0', fontSize: '36px', lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '700' };

/** W3.1 Khám tại nhà · Dịch vụ & gói bác sĩ gia đình. */
export default function HomeCarePage() {
  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 8', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', paddingBottom: '16px' }}>
          <span style={EYEBROW}>Khám tại nhà · Dịch vụ Bác sĩ gia đình</span>
          <h1 className="w-hero-h1" style={{ margin: '0', fontSize: '56px', lineHeight: '1.04', letterSpacing: '-2px', fontWeight: '700', maxWidth: '820px' }}>
            Bác sĩ gia đình chăm sóc cả nhà ngay tại nhà
          </h1>
          <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '640px', textAlign: 'justify' }}>
            Bác sĩ, điều dưỡng, kỹ thuật viên đến tận nhà: khám bệnh, lấy mẫu xét nghiệm, siêu âm, chăm sóc vết thương và tập phục hồi chức năng. Đặt theo từng lượt hoặc đăng ký gói năm cho cả hộ.
          </p>
        </div>
        <div style={{ gridColumn: 'span 4', background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: '24px', padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img src="/website/d/e5c1e8c40f71.jpg" alt="Ảnh minh họa: gia đình ba thế hệ – ông, bố mẹ và ba con" width="260" height="260" style={{ width: '100%', maxWidth: '260px', height: '260px', objectFit: 'contain', display: 'block' }} />
        </div>

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Dịch vụ Bác sĩ gia đình</span>
          <h2 style={H2}>Đặt theo từng lượt, ngay tại nhà bạn</h2>
        </div>
        {HOME_SERVICES.map((s) => (
          <A key={s.slug} href={`${WEB_ROUTES.QUALITY}/${s.slug}`} style={{ gridColumn: 'span 4', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px', textDecoration: 'none', color: 'var(--text)' }}>
            <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={s.icon} size={20} />
            </span>
            <strong style={{ fontSize: '17px', lineHeight: '1.3', letterSpacing: '-0.2px' }}>{s.title}</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{s.text}</span>
            <span style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
              <span style={{ color: 'var(--muted)' }}>{s.time}</span>
              <span style={{ fontWeight: '600', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Quy trình <Icon d={ARROW} size={14} />
              </span>
            </span>
          </A>
        ))}
        <A href={WEB_ROUTES.DOCTORS} style={{ gridColumn: 'span 12', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '22px 28px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 20px', textDecoration: 'none' }}>
          <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--feature-2)', color: 'var(--feature-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={USERS} size={20} />
          </span>
          <strong style={{ fontSize: '17px', lineHeight: '1.3' }}>Chọn bác sĩ gia đình</strong>
          <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--feature-muted)', flex: '1 1 360px', textAlign: 'justify' }}>Xem hồ sơ bác sĩ, chi nhánh gần bạn và đăng ký bác sĩ phụ trách cho cả hộ.</span>
          <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--feature-accent)', display: 'flex', alignItems: 'center', gap: '4px' }}>
            Xem đội ngũ bác sĩ <Icon d={ARROW} size={14} />
          </span>
        </A>
        <p style={{ gridColumn: 'span 12', margin: '0', fontSize: '13px', lineHeight: '1.6', color: 'var(--muted)', textAlign: 'justify' }}>
          Quỹ bảo hiểm y tế hiện chưa thanh toán dịch vụ tại nhà; chi phí được báo trước khi đặt lịch. Xem{' '}
          <A href="/huong-dan/bhyt" style={{ color: 'var(--accent-ink)' }}>
            hướng dẫn sử dụng bảo hiểm y tế
          </A>
          .
        </p>

        <FamilyPackages />
      </div>
    </div>
  );
}
