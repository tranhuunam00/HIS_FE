import { PILLARS, WEB_ROUTES } from '../data/site';
import { SPECIALTY_GROUPS } from '../data/booking';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { A, Icon, PhotoImg } from '../design/kit';

const PENDING = 'Đang cập nhật';
const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const H2 = { margin: '0', fontSize: '40px', lineHeight: '1.1', letterSpacing: '-1.2px', fontWeight: '700', maxWidth: '760px' };
const LEAD = { margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '640px', textAlign: 'justify' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)' };
const IMG = { width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' };
const CHIP_DARK = { height: '34px', padding: '0 12px', borderRadius: '999px', border: '1px solid rgba(255,255,255,0.22)', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' };

/** Vị trí lãnh đạo theo thiết kế: dùng khi cấu hình website chưa có danh sách lãnh đạo. */
const LEADER_SLOTS = [
  { role: 'Giám đốc điều hành', img: '/website/d/8f85cea9859c.jpg' },
  { role: 'Giám đốc chuyên môn', img: '/website/d/63b8cf31de14.jpg' },
  { role: 'Trưởng mạng lưới bác sĩ gia đình', img: '/website/d/67707e64a06b.jpg' },
  { role: 'Giám đốc công nghệ', img: '/website/d/96465510b9b3.jpg' },
];
const COUNCIL_ART = ['/website/d/e59c3940820d.jpg', '/website/d/63f2b1789254.jpg', '/website/d/e638f3932617.jpg', '/website/d/66c21b44d820.jpg'];

function Head({ id, eyebrow, title, sub }) {
  return (
    <div id={id} style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '64px' }}>
      <span style={EYEBROW}>{eyebrow}</span>
      <h2 style={H2}>{title}</h2>
      {sub && <p style={LEAD}>{sub}</p>}
    </div>
  );
}

function LegalItem({ label, value }) {
  return (
    <div style={{ background: 'var(--surface-2)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{label}</span>
      <strong style={value ? undefined : { color: 'var(--muted)' }}>{value || PENDING}</strong>
    </div>
  );
}

/** W1.3 Giới thiệu: sứ mệnh, C.A.R.E, lịch sử, số liệu, lãnh đạo, hội đồng chuyên môn, pháp lý. Nội dung lấy từ cấu hình website. */
export default function AboutPage() {
  const settings = useAsync(() => webApi.getSettings());
  const stats = useAsync(() => webApi.getStats());
  const s = settings.data || {};
  const about = s.about || {};
  const history = Array.isArray(s.history) ? s.history : [];
  const configured = Array.isArray(s.leaders) ? s.leaders : [];
  const leaders = configured.length
    ? configured.map((l, i) => ({ name: l.name, role: l.role, img: l.photoUrl, art: LEADER_SLOTS[i % LEADER_SLOTS.length].img }))
    : LEADER_SLOTS.map((l) => ({ ...l, art: l.img, name: '' }));
  const legal = s.legal || {};
  const st = stats.data;
  const num = (v) => (st ? (v ?? 0) : '…');

  if (settings.error) {
    return (
      <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '32px 24px 96px' }}>
        <p role="alert" style={{ color: 'var(--danger)' }}>
          {settings.error}
        </p>
      </main>
    );
  }

  const statTiles = [
    [num(st?.branches), `Chi nhánh tại ${num(st?.provinces)} tỉnh thành`],
    [num(st?.doctors), 'Bác sĩ gia đình'],
    [num(st?.households), 'Hộ gia đình đồng hành'],
    [num(st?.partners), 'Bệnh viện, phòng khám, nhà thuốc liên kết'],
  ];

  return (
    <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '32px 24px 96px' }}>
      <div className="bento w-ab-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div id="su-menh" style={{ gridColumn: 'span 8', gridRow: 'span 2', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '28px', padding: '48px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '32px', minHeight: '440px' }}>
          <span style={{ ...EYEBROW, color: 'var(--feature-accent)' }}>Về D-CARE · Sứ mệnh</span>
          <h1 style={{ margin: '0', fontSize: '60px', lineHeight: '1.04', letterSpacing: '-2px', fontWeight: '700', maxWidth: '640px' }}>{about.mission || '…'}</h1>
          {about.missionText && <p style={{ margin: '0', fontSize: '18px', lineHeight: '1.6', color: 'var(--feature-muted)', maxWidth: '560px', textAlign: 'justify' }}>{about.missionText}</p>}
        </div>
        <div style={{ ...CARD, gridColumn: 'span 4', padding: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <span style={EYEBROW}>Tầm nhìn</span>
          <p style={{ margin: '0', fontSize: '18px', lineHeight: '1.5', letterSpacing: '-0.2px', fontWeight: '600' }}>{about.vision || PENDING}</p>
          {about.visionText && <p style={{ margin: '0', fontSize: '14px', lineHeight: '1.6', color: 'var(--muted)', textAlign: 'justify' }}>{about.visionText}</p>}
        </div>
        <div style={{ gridColumn: 'span 4', background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '12px' }}>
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', opacity: '0.85' }}>Slogan</span>
          <strong style={{ fontSize: '30px', lineHeight: '1.15', letterSpacing: '-0.8px' }}>{about.slogan || 'An tâm từng nhịp sống'}</strong>
        </div>

        <Head id="gia-tri" eyebrow="Giá trị cốt lõi" title="4 trụ cột C.A.R.E" sub="Bốn chữ cái trong biểu tượng D-CARE là bốn cam kết với mỗi gia đình." />
        {PILLARS.map((p) => (
          <div key={p.letter} style={{ ...CARD, gridColumn: 'span 3', padding: '28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <span style={{ fontSize: '56px', lineHeight: '1', letterSpacing: '-2px', fontWeight: '700', color: 'var(--accent)' }}>{p.letter}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <strong style={{ fontSize: '20px', letterSpacing: '-0.3px' }}>{p.title}</strong>
              <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{p.en}</span>
            </div>
            <p style={{ margin: '0', fontSize: '14px', lineHeight: '1.6', color: 'var(--muted)' }}>{p.about || p.text}</p>
          </div>
        ))}

        {history.length > 0 && (
          <>
            <Head id="lich-su" eyebrow="Lịch sử phát triển" title="Hành trình xây dựng bác sĩ gia đình số" />
            <div style={{ ...CARD, gridColumn: 'span 12', padding: '36px' }}>
              <ol style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
                {history.map((h, i) => {
                  const current = h.stage === 'Hiện tại';
                  const future = h.stage && !current;
                  const dot = future
                    ? { background: 'var(--surface)', border: '2px solid var(--line)' }
                    : { background: 'var(--accent)', boxShadow: current ? '0 0 0 6px var(--accent-soft)' : undefined };
                  return (
                    <li key={`${h.title}-${i}`} style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '14px', minWidth: '0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '14px', height: '14px', borderRadius: '50%', flex: '0 0 auto', ...dot }} />
                        <span style={{ flex: '1', height: '2px', background: 'var(--line)' }} />
                      </div>
                      {h.year && (
                        <span className="num" style={{ fontSize: '28px', letterSpacing: '-0.8px', fontWeight: '700' }}>
                          {h.year}
                        </span>
                      )}
                      <strong style={{ fontSize: '16px', letterSpacing: '-0.2px' }}>{h.title}</strong>
                      {h.text && <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{h.text}</span>}
                      {h.stage && (
                        <span style={{ alignSelf: 'flex-start', fontSize: '11px', fontWeight: '600', padding: '3px 9px', borderRadius: '999px', ...(current ? { color: 'var(--on-accent)', background: 'var(--accent)' } : { color: 'var(--muted)', background: 'var(--surface-2)' }) }}>
                          {h.stage}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </>
        )}
        {statTiles.map(([v, label]) => (
          <div key={label} style={{ gridColumn: 'span 3', background: 'var(--surface-2)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <strong className="num" style={{ fontSize: '40px', letterSpacing: '-1.4px', fontWeight: '700' }}>
              {v}
            </strong>
            <span style={{ fontSize: '14px', color: 'var(--muted)' }}>{label}</span>
          </div>
        ))}

        <Head id="lanh-dao" eyebrow="Đội ngũ lãnh đạo" title="Những người dẫn dắt D-CARE" />
        {leaders.map((l, i) => (
          <div key={`${l.role}-${i}`} className="w-ab-half" style={{ ...CARD, gridColumn: 'span 3', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <PhotoImg src={l.img} fallback={l.art} alt={l.name || `Ảnh minh họa – ${l.role}`} style={{ ...IMG, borderRadius: '18px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '0 4px 4px' }}>
              <strong style={{ fontSize: '16px', color: l.name ? undefined : 'var(--muted)' }}>{l.name ? String(l.name).toUpperCase() : PENDING}</strong>
              <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{l.role}</span>
            </div>
          </div>
        ))}

        <Head id="hoi-dong" eyebrow="Hội đồng chuyên môn" title="12 hội đồng chuyên ngành bảo đảm chất lượng chuyên môn" sub="Mỗi hội đồng do một chuyên gia đầu ngành làm chủ tịch, duyệt phác đồ, quy trình chuẩn và nội dung y khoa của nhóm chuyên khoa mình." />
        {SPECIALTY_GROUPS.map((g, i) => (
          <div key={g.name} className="w-ab-council w-ab-half" style={{ ...CARD, gridColumn: 'span 2', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <img src={COUNCIL_ART[i % COUNCIL_ART.length]} alt={`Ảnh minh họa – Chủ tịch Hội đồng chuyên môn ${g.name}`} style={{ ...IMG, borderRadius: '14px' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '0 2px 2px' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>{g.name}</span>
              <strong style={{ fontSize: '14px', lineHeight: '1.35', color: 'var(--muted)' }}>{PENDING}</strong>
              <span style={{ fontSize: '12px', lineHeight: '1.4', color: 'var(--muted)' }}>Chủ tịch Hội đồng chuyên môn</span>
            </div>
          </div>
        ))}

        <Head id="phap-ly" eyebrow="Minh bạch" title="Hoạt động đúng chuẩn, bảo mật dữ liệu" />
        <div style={{ ...CARD, gridColumn: 'span 7', padding: '28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 style={{ margin: '0', fontSize: '20px', letterSpacing: '-0.3px', fontWeight: '700' }}>Pháp lý & cam kết</h3>
          <div className="w-ab-legal" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', fontSize: '14px' }}>
            <LegalItem label="Đơn vị chủ quản" value={legal.companyName} />
            <LegalItem label="Giấy phép hoạt động KCB" value={legal.licenseNo} />
            <LegalItem label="Bảo vệ dữ liệu cá nhân" value={legal.dataProtection} />
            <LegalItem label="Chuẩn liên thông dữ liệu" value={legal.interoperability} />
          </div>
        </div>
        <div style={{ gridColumn: 'span 5', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3 style={{ margin: '0', fontSize: '20px', lineHeight: '1.2', letterSpacing: '-0.4px', fontWeight: '700' }}>Cùng xây mạng lưới chăm sóc cộng đồng</h3>
            <span style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--feature-muted)' }}>Bác sĩ, bệnh viện, phòng khám và nhà thuốc muốn trở thành đối tác của D-CARE.</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: 'auto' }}>
            <span style={CHIP_DARK}>
              <Icon d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" size={14} /> Bác sĩ chuyên khoa
            </span>
            <span style={CHIP_DARK}>
              <Icon d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" size={14} /> Bệnh viện · phòng khám
            </span>
            <span style={CHIP_DARK}>
              <Icon d="M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7" size={14} /> Nhà thuốc
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <A href={`${WEB_ROUTES.SUPPORT}?topic=PARTNERSHIP#lien-he`} style={{ height: '48px', padding: '0 18px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
              Đăng ký hợp tác
            </A>
            <A href={`${WEB_ROUTES.SUPPORT}?topic=RECRUITMENT#lien-he`} style={{ height: '48px', padding: '0 18px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.22)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
              Tuyển dụng
            </A>
          </div>
        </div>
      </div>
    </main>
  );
}
