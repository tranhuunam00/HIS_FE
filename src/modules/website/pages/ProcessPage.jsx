import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Bell, CalendarDays, Check, ChevronRight, ShieldCheck, Users } from 'lucide-react';
import { BrandLockup, Eyebrow, Pill } from '../components/ui';
import { ContentIcon, StepIcon } from '../components/ContentIcon';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useAsync, useContact } from '../hooks';

const pad = (n) => String(n).padStart(2, '0');
const CLIP_MS = 3500;

/** Cấu hình theo loại trang: quy trình chuẩn (kiểm soát chất lượng) hoặc hướng dẫn sử dụng dịch vụ. */
const KINDS = {
  QUALITY_PROCESS: {
    eyebrow: 'Kiểm soát chất lượng · Quy trình chuẩn',
    crumbs: [
      { label: 'Chính sách', to: WEB_ROUTES.POLICY },
      { label: 'Kiểm soát chất lượng', to: WEB_ROUTES.QUALITY },
    ],
    codeLabel: 'Mã quy trình',
    stepsLabel: 'bước chuẩn',
    commitLabel: 'Kiểm soát chất lượng',
    kpiTitle: 'Chỉ tiêu chất lượng',
    path: (slug) => `${WEB_ROUTES.QUALITY}/${slug}`,
  },
  GUIDE: {
    eyebrow: 'Trung tâm hỗ trợ · Hướng dẫn sử dụng dịch vụ',
    crumbs: [
      { label: 'Hỗ trợ', to: WEB_ROUTES.SUPPORT },
      { label: 'Hướng dẫn sử dụng dịch vụ', to: WEB_ROUTES.SUPPORT },
    ],
    codeLabel: 'Mã hướng dẫn',
    stepsLabel: 'bước',
    commitLabel: 'Cam kết',
    kpiTitle: 'Cam kết dịch vụ',
    path: (slug) => `/huong-dan/${slug}`,
  },
};

/** Hình thức đặt lịch tương ứng với quy trình. */
const bookingLink = (c) => {
  const mode = /phuc-hoi/.test(c.slug) ? 'rehab' : c.meta?.bookingMode || 'clinic';
  return `${WEB_ROUTES.BOOKING}?mode=${mode}`;
};

/** Clip thật theo thiết kế (public/website/d): slug → [video, poster]. Thiếu thì dùng clip mô phỏng theo sơ đồ. */
const CLIPS = {
  'huong-dan-dat-lich': ['54b67cf6d5dc', 'b5f2a7a92c9c'],
  'huong-dan-thanh-toan': ['b48c8b7fa4f2', '001a8a1d308d'],
  'huong-dan-bhyt': ['b15f0ece5b4e', 'b8c8d988a5f2'],
  'kham-tai-phong-kham': ['d74dc4c5253c', '550cae35c0ca'],
  'kham-tai-nha': ['ac8a7f9113b3', 'e5230b78d48e'],
  'kham-tu-xa': ['86158c5103fe', '8bd9025e866e'],
  'lay-mau-xet-nghiem-tai-nha': ['01ece35e8a33', 'a459edfb2022'],
  'sieu-am-tai-nha': ['95e000f161f1', 'c2054402f6f9'],
  'thay-bang-cat-chi-tai-nha': ['3fef39ac6d12', '07922f0fbabc'],
  'cham-soc-vet-thuong-tai-nha': ['70961005e3ad', '0f854d5d0055'],
  'phuc-hoi-chuc-nang-tai-nha': ['0a7202c43117', 'f9a51f6dc4c7'],
};

function VideoClip({ content, clip }) {
  return (
    <div className="w-card w-clip">
      <video
        key={content.slug}
        src={`/website/d/${clip[0]}.mp4`}
        poster={`/website/d/${clip[1]}.jpg`}
        controls
        preload="none"
        playsInline
        aria-label={`Clip minh họa ${content.title.toLowerCase()}`}
        style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: '16px', background: '#11588B', display: 'block' }}
      />
      <div className="w-clip__caption">
        <b>Clip minh họa · {content.steps.length} bước trong khoảng 30 giây</b>
        <small>Nội dung clip trùng với sơ đồ quy trình bên dưới</small>
      </div>
    </div>
  );
}

/** Clip minh họa: mở đầu bằng slide cover giống Design rồi tự chạy qua từng bước của sơ đồ. */
function StepClip({ content, stepsLabel, scope }) {
  const steps = content.steps;
  const [i, setI] = useState(-1);
  useEffect(() => {
    setI(-1);
  }, [content.slug]);
  useEffect(() => {
    if (steps.length < 1) return undefined;
    const t = setInterval(() => setI((x) => (x >= steps.length - 1 ? -1 : x + 1)), CLIP_MS);
    return () => clearInterval(t);
  }, [steps.length]);
  const s = i >= 0 ? steps[i] : null;
  const totalSec = Math.max(20, Math.round((steps.length * CLIP_MS) / 1000 / 5) * 5 || 30);
  return (
    <div className="w-card w-clip">
      <div className="w-clip__screen">
        <div className="w-clip__top">
          <BrandLockup compact />
          <span>{content.meta?.code}</span>
        </div>
        {!s ? (
          <div className="w-clip__cover" key="cover">
            <div className="w-clip__cover-icon">
              <ContentIcon name={content.meta?.icon} size={42} />
            </div>
            <h3>{content.title}</h3>
            <p>
              {steps.length} {stepsLabel} · {String(scope || '').toLowerCase()}
            </p>
          </div>
        ) : (
          <div className="w-clip__body" key={i}>
            <div>
              <small>
                Bước {pad(i + 1)} / {pad(steps.length)}
              </small>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
              <div className="w-chips">
                {s.owner && (
                  <span className="w-chip-dark">
                    <Users size={13} /> {s.owner}
                  </span>
                )}
                {s.duration && <Pill tone="mint-solid">{s.duration}</Pill>}
              </div>
              {s.commitment && (
                <div className="w-clip__qc">
                  <ShieldCheck size={15} /> {s.commitment}
                </div>
              )}
            </div>
            <div className="w-clip__icon">
              <StepIcon title={s.title} size={54} />
              <b>{i + 1}</b>
            </div>
          </div>
        )}
        <div className="w-clip__track">
          <button type="button" className={i === -1 ? 'is-on' : 'is-done'} onClick={() => setI(-1)} aria-label="Mở đầu">
            {i === -1 ? '▶' : ''}
          </button>
          {steps.map((x, j) => (
            <button key={x.title} type="button" className={j === i ? 'is-on' : j < i ? 'is-done' : ''} onClick={() => setI(j)} aria-label={`Bước ${j + 1}`}>
              {j === i ? j + 1 : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="w-clip__caption">
        <b>
          Clip minh họa · {steps.length} bước trong khoảng {totalSec} giây
        </b>
        <small>Nội dung clip trùng với sơ đồ quy trình bên dưới</small>
      </div>
    </div>
  );
}

/** PDF trang 23–44: một quy trình chuẩn hoặc một hướng dẫn. kind = QUALITY_PROCESS | GUIDE. */
export default function ProcessPage({ kind }) {
  const { slug: rawSlug } = useParams();
  // Đường dẫn rút gọn theo thiết kế (/huong-dan/bhyt) trỏ về slug thật (huong-dan-bhyt).
  const slug = kind === 'GUIDE' && !rawSlug.startsWith('huong-dan-') ? `huong-dan-${rawSlug}` : rawSlug;
  const cfg = KINDS[kind];
  const contact = useContact();
  const item = useAsync(() => webApi.getContent(slug), [slug]);
  const siblings = useAsync(() => webApi.getContents({ kind }), [kind]);
  const stats = useAsync(() => webApi.getStats());
  const c = item.data;
  const meta = c?.meta || {};

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (item.error || (c && c.kind !== kind)) {
    return (
      <div className="w-container">
        <div className="w-card w-soon">
          <h1>Không tìm thấy nội dung</h1>
          <p>{item.error || 'Nội dung này không thuộc mục đang xem.'}</p>
          <Link to={kind === 'GUIDE' ? WEB_ROUTES.SUPPORT : WEB_ROUTES.POLICY} className="w-btn w-btn--primary">
            Quay lại
          </Link>
        </div>
      </div>
    );
  }
  if (!c) {
    return (
      <div className="w-container">
        <p className="w-empty">Đang tải…</p>
      </div>
    );
  }

  const groups = [];
  (siblings.data || []).forEach((s) => {
    const key = s.topic || '';
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, items: [] }));
    g.items.push(s);
  });
  const scope = meta.scope || (stats.data ? `${stats.data.branches} chi nhánh` : '…');
  const legal = Array.isArray(meta.legal) ? meta.legal : [];
  const kpis = Array.isArray(meta.kpis) ? meta.kpis : [];

  return (
    <div className="w-container">
      <nav className="w-breadcrumb" aria-label="Đường dẫn">
        {cfg.crumbs.map((b) => (
          <span key={b.label}>
            <Link to={b.to}>{b.label}</Link>
            <ChevronRight size={14} />
          </span>
        ))}
        <b>{c.tag || c.title}</b>
      </nav>

      <section className="w-proc-hero">
        <Eyebrow light>{cfg.eyebrow}</Eyebrow>
        <h1>{c.title}</h1>
        {c.summary && <p>{c.summary}</p>}
        {meta.audience && (
          <div className="w-proc-hero__aud">
            <b>Đối tượng:</b> {meta.audience}
          </div>
        )}
        <div className="w-proc-hero__tiles">
          <div>
            <small>Số bước</small>
            <b>
              {c.steps.length} {cfg.stepsLabel}
            </b>
          </div>
          <div>
            <small>Thời gian</small>
            <b>{meta.duration || 'Đang cập nhật'}</b>
          </div>
          <div>
            <small>Phạm vi</small>
            <b>{scope}</b>
          </div>
          <div>
            <small>{cfg.codeLabel}</small>
            <b>{[meta.code, meta.version].filter(Boolean).join(' · ') || '—'}</b>
          </div>
        </div>
      </section>

      {groups.length > 0 && (
        <div className="w-card w-proc-nav">
          {groups.map((g) => (
            <div key={g.key} className="w-proc-nav__row">
              <small>{g.key || 'Hướng dẫn'}</small>
              <div className="w-chips">
                {g.items.map((s) => (
                  <Link key={s.id} to={cfg.path(s.slug)} className={`w-proc-chip${s.slug === c.slug ? ' is-active' : ''}`}>
                    <span>
                      <ContentIcon name={s.meta?.icon} size={14} />
                    </span>
                    {s.tag || s.title}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="w-proc-top">
        {CLIPS[c.slug] ? <VideoClip content={c} clip={CLIPS[c.slug]} /> : <StepClip content={c} stepsLabel={cfg.stepsLabel} scope={scope} />}
        <div className="w-card w-kpis">
          <h3>{meta.kpiTitle || cfg.kpiTitle}</h3>
          {kpis.length === 0 && <p className="w-empty">Đang cập nhật.</p>}
          {kpis.map((k) => (
            <div key={k.label} className="w-kpis__row">
              <b>{k.value}</b>
              <span>{k.label}</span>
            </div>
          ))}
          {meta.kpiNote && <small>{meta.kpiNote}</small>}
        </div>
      </div>

      <section className="w-section">
        <Eyebrow>Sơ đồ quy trình</Eyebrow>
        <h2 className="w-proc-h2">{c.steps.length} bước, một chuẩn chung cho cả hệ thống</h2>
        <div className="w-flow">
          {c.steps.map((s, i) => (
            <div key={s.title} className="w-flow__item">
              <div className="w-flow__no">{pad(i + 1)}</div>
              <div className="w-card w-flow__card">
                <div className="w-flow__head">
                  <span className="w-icon-tile w-icon-tile--sm">
                    <StepIcon title={s.title} size={15} />
                  </span>
                  <b>{s.title}</b>
                </div>
                <p>{s.text}</p>
                <div className="w-flow__tags">
                  {s.owner && (
                    <span className="w-tag-outline">
                      <Users size={12} /> {s.owner}
                    </span>
                  )}
                  {s.duration && (
                    <span className="w-tag-mint">
                      <CalendarDays size={12} /> {s.duration}
                    </span>
                  )}
                </div>
                {s.commitment && (
                  <div className="w-flow__qc">
                    <ShieldCheck size={14} />
                    <span>
                      <b>{cfg.commitLabel}:</b> {s.commitment}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
          {c.steps.length % 4 !== 0 && (
            <div className="w-flow__item w-flow__finish" style={{ gridColumn: `span ${4 - (c.steps.length % 4)}` }}>
              <div className="w-flow__no is-finish">
                <Check size={18} />
              </div>
              <div className="w-flow__finish-card">
                <div>
                  <b>Hoàn tất quy trình</b>
                  <p>Mọi bước được ghi nhận trong hồ sơ sức khỏe điện tử và theo dõi trên app D-CARE.</p>
                </div>
                <small>
                  Góp ý chất lượng dịch vụ: {[contact.hotline, contact.email].filter(Boolean).join(' · ') || 'Đang cập nhật'}
                </small>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="w-proc-bottom">
        <div className="w-card w-safety">
          <h3>{meta.safetyTitle || 'An toàn người bệnh'}</h3>
          <ul>
            {c.bullets.map((b) => (
              <li key={b}>
                <span>
                  <Check size={13} />
                </span>
                {b}
              </li>
            ))}
          </ul>
          {meta.safetyNote && (
            <div className="w-safety__note">
              <Bell size={15} /> {meta.safetyNote}
            </div>
          )}
        </div>
        <div className="w-card w-legal-refs">
          <h3>Căn cứ pháp lý & tiêu chuẩn</h3>
          {legal.map((l) => (
            <div key={l.code} className="w-legal-refs__row">
              <b>{l.code}</b>
              <small>{l.text}</small>
            </div>
          ))}
        </div>
      </div>

      {meta.notice && (
        <div className="w-notice">
          <b>{meta.notice.title}</b>
          <p>{meta.notice.text}</p>
        </div>
      )}

      <div className="w-proc-cta">
        <div>
          <h3>{meta.ctaTitle || 'Đặt lịch khám'}</h3>
          {contact.hotline && (
            <p>
              Tổng đài {contact.hotline}
              {contact.hours ? ` · ${contact.hours}` : ''}
            </p>
          )}
        </div>
        <Link to={bookingLink(c)} className="w-btn w-btn--white">
          Đặt lịch ngay <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
