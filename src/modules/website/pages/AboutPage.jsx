import { Link } from 'react-router-dom';
import { Building2, Pill as PillIcon, Stethoscope } from 'lucide-react';
import { Eyebrow, Pill, SectionHead } from '../components/ui';
import { DOCTOR_ART, PILLARS, WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';

const PENDING = 'Đang cập nhật';

function LegalItem({ label, value }) {
  return (
    <div className="w-legal__item">
      <small>{label}</small>
      <b className={value ? '' : 'w-muted'}>{value || PENDING}</b>
    </div>
  );
}

/** PDF trang 10–11: sứ mệnh, C.A.R.E, lịch sử, số liệu, lãnh đạo, pháp lý. Mọi nội dung lấy từ cấu hình website. */
export default function AboutPage() {
  const settings = useAsync(() => webApi.getSettings());
  const stats = useAsync(() => webApi.getStats());
  const s = settings.data || {};
  const about = s.about || {};
  const history = Array.isArray(s.history) ? s.history : [];
  const leaders = Array.isArray(s.leaders) ? s.leaders : [];
  const legal = s.legal || {};
  const st = stats.data;
  const num = (v) => (st ? v : '…');

  if (settings.error) {
    return (
      <div className="w-container">
        <p className="w-error">{settings.error}</p>
      </div>
    );
  }

  return (
    <div className="w-container">
      <section className="w-about-hero">
        <div className="w-about-hero__main">
          <Eyebrow light>Về D-CARE · Sứ mệnh</Eyebrow>
          <h1>{about.mission || '…'}</h1>
          {about.missionText && <p>{about.missionText}</p>}
        </div>
        <div className="w-about-hero__side">
          <div className="w-card w-vision">
            <Eyebrow>Tầm nhìn</Eyebrow>
            <h3>{about.vision || PENDING}</h3>
            {about.visionText && <p>{about.visionText}</p>}
          </div>
          <div className="w-slogan">
            <Eyebrow light>Slogan</Eyebrow>
            <b>{about.slogan || 'An tâm từng nhịp sống'}</b>
          </div>
        </div>
      </section>

      <section className="w-section">
        <SectionHead eyebrow="Giá trị cốt lõi" title="4 trụ cột C.A.R.E" sub="Bốn chữ cái trong biểu tượng D-CARE là bốn cam kết với mỗi gia đình." />
        <div className="w-pillars">
          {PILLARS.map((p) => (
            <div key={p.letter} className="w-card w-pillar w-pillar--big">
              <span className="w-pillar__letter">{p.letter}</span>
              <h3>{p.title}</h3>
              <span className="w-pillar__en">{p.en}</span>
              <p>{p.about || p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {history.length > 0 && (
        <section className="w-section">
          <SectionHead eyebrow="Lịch sử phát triển" title="Hành trình xây dựng bác sĩ gia đình số" />
          <div className="w-card w-timeline">
            {history.map((h, i) => {
              const current = h.stage === 'Hiện tại';
              const future = h.stage && !current;
              return (
                <div key={`${h.title}-${i}`} className={`w-timeline__item${current ? ' is-current' : ''}${future ? ' is-future' : ''}`}>
                  <i className="w-timeline__dot" />
                  {h.year && <div className="w-timeline__year">{h.year}</div>}
                  <h3>{h.title}</h3>
                  {h.text && <p>{h.text}</p>}
                  {h.stage && <Pill tone={current ? 'mint-solid' : 'grey'}>{h.stage}</Pill>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="w-about-stats">
        <div className="w-card w-about-stat">
          <b>{num(st?.branches)}</b>
          <small>Chi nhánh tại {num(st?.provinces)} tỉnh thành</small>
        </div>
        <div className="w-card w-about-stat">
          <b>{num(st?.doctors)}</b>
          <small>Bác sĩ gia đình</small>
        </div>
        <div className="w-card w-about-stat">
          <b>{num(st?.households)}</b>
          <small>Hộ gia đình đồng hành</small>
        </div>
        <div className="w-card w-about-stat">
          <b>{num(st?.partners)}</b>
          <small>Bệnh viện, phòng khám, nhà thuốc liên kết</small>
        </div>
      </div>

      <section className="w-section">
        <SectionHead eyebrow="Đội ngũ lãnh đạo" title="Những người dẫn dắt D-CARE" />
        {leaders.length === 0 ? (
          <p className="w-empty w-card">Thông tin ban lãnh đạo đang được cập nhật.</p>
        ) : (
          <div className="w-leaders">
            {leaders.map((l, i) => (
              <div key={`${l.name}-${i}`} className="w-card w-leader">
                <div className="w-leader__art">
                  <img src={l.photoUrl || (DOCTOR_ART[l.gender] || DOCTOR_ART.FEMALE)[0]} alt="" />
                </div>
                <b>{String(l.name || '').toUpperCase()}</b>
                <small>{l.role}</small>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="w-section">
        <SectionHead eyebrow="Minh bạch" title="Hoạt động đúng chuẩn, bảo mật dữ liệu" />
        <div className="w-legal-grid">
          <div className="w-card w-legal">
            <h3>Pháp lý & cam kết</h3>
            <div className="w-legal__items">
              <LegalItem label="Đơn vị chủ quản" value={legal.companyName} />
              <LegalItem label="Giấy phép hoạt động KCB" value={legal.licenseNo} />
              <LegalItem label="Bảo vệ dữ liệu cá nhân" value={legal.dataProtection} />
              <LegalItem label="Chuẩn liên thông dữ liệu" value={legal.interoperability} />
            </div>
          </div>
          <div className="w-partner-cta">
            <h3>Cùng xây mạng lưới chăm sóc cộng đồng</h3>
            <p>Bác sĩ, bệnh viện, phòng khám và nhà thuốc muốn trở thành đối tác của D-CARE.</p>
            <div className="w-chips">
              <span className="w-chip-dark">
                <Stethoscope size={14} /> Bác sĩ chuyên khoa
              </span>
              <span className="w-chip-dark">
                <Building2 size={14} /> Bệnh viện · phòng khám
              </span>
              <span className="w-chip-dark">
                <PillIcon size={14} /> Nhà thuốc
              </span>
            </div>
            <div className="w-cta__actions">
              <Link to={`${WEB_ROUTES.SUPPORT}?topic=PARTNERSHIP#gui-yeu-cau`} className="w-btn w-btn--mint">
                Đăng ký hợp tác
              </Link>
              <Link to={`${WEB_ROUTES.SUPPORT}?topic=RECRUITMENT#gui-yeu-cau`} className="w-btn w-btn--outline-light">
                Tuyển dụng
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
