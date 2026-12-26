import { useEffect } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Printer } from 'lucide-react';
import { Eyebrow, Pill } from '../components/ui';
import { ContentIcon } from '../components/ContentIcon';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useAsync, useContact } from '../hooks';
import { fullDate } from '../utils';

const PENDING = 'Đang cập nhật';
const pad = (n) => String(n).padStart(2, '0');

function SectionHeader({ no, item }) {
  return (
    <div className="w-policy__head">
      <span className="w-icon-tile w-icon-tile--md">
        <ContentIcon name={item.meta?.icon} />
      </span>
      <div>
        <small>{pad(no)}</small>
        <h2>{item.title}</h2>
        {item.summary && <p>{item.summary}</p>}
      </div>
    </div>
  );
}

function Privacy({ item, email }) {
  const cards = item.meta?.cards || [];
  return (
    <>
      <div className="w-policy-cards">
        {cards.map((c) => (
          <div key={c.title} className={`w-policy-card${c.wide ? ' is-wide' : ''}`}>
            <b>{c.title}</b>
            <p>{c.text}</p>
          </div>
        ))}
      </div>
      <div className="w-policy-contact">
        <span>
          {item.meta?.contactLabel || 'Liên hệ'}: <b>{email || PENDING}</b>
        </span>
        <Link to={`${WEB_ROUTES.SUPPORT}?topic=OTHER#lien-he`} className="w-link">
          Gửi yêu cầu về dữ liệu <ArrowRight size={14} />
        </Link>
      </div>
    </>
  );
}

function Payment({ item }) {
  const methods = item.meta?.methods || [];
  return (
    <>
      <div className="w-policy-methods">
        {methods.map((m) => (
          <div key={m.title} className="w-policy-card">
            <b>{m.title}</b>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      <ul className="w-checklist">
        {item.bullets.map((b) => (
          <li key={b}>
            <Check size={16} /> {b}
          </li>
        ))}
        <li>
          <Check size={16} /> Phạm vi áp dụng bảo hiểm y tế: {item.meta?.insuranceScope || 'đang cập nhật theo hợp đồng BHYT của từng chi nhánh'}.
        </li>
      </ul>
    </>
  );
}

function Refund({ item }) {
  const rows = item.meta?.rows || [];
  return (
    <>
      <div className="w-table-wrap w-policy-table">
        <table className="w-table">
          <thead>
            <tr>
              <th>Trường hợp</th>
              <th>Mức hoàn</th>
              <th>Thời gian xử lý</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.case}>
                <td>
                  <b>{r.case}</b>
                </td>
                <td>{r.rate ? <b>{r.rate}</b> : <span className="w-muted">{PENDING}</span>}</td>
                <td className={r.time ? 'w-table__muted' : 'w-muted'}>{r.time || PENDING}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="w-policy-steps">
        {item.steps.map((s, i) => (
          <div key={s.title} className="w-policy-card">
            <small>Bước {i + 1}</small>
            <b>{s.title}</b>
            <p>{s.text}</p>
          </div>
        ))}
      </div>
    </>
  );
}

function Quality({ item, processes }) {
  const meta = item.meta || {};
  const groups = [];
  processes.forEach((p) => {
    let g = groups.find((x) => x.key === p.topic);
    if (!g) groups.push((g = { key: p.topic, items: [] }));
    g.items.push(p);
  });
  return (
    <>
      <div className="w-iso-grid">
        {(meta.standards || []).map((s) => (
          <div key={s.code} className="w-iso">
            <div className="w-iso__top">
              <b>{s.code}</b>
              <Pill tone={s.status ? 'green' : 'outline-amber'}>{s.status || 'Chứng nhận: đang cập nhật'}</Pill>
            </div>
            <h4>{s.title}</h4>
            <p>{s.text}</p>
            {s.note && <small>{s.note}</small>}
            <small className="w-iso__cert">
              Số chứng nhận: {s.certificateNo || PENDING} · Tổ chức chứng nhận: {s.issuer || PENDING}
            </small>
          </div>
        ))}
      </div>
      {meta.commitments?.length > 0 && (
        <div className="w-commit">
          <h3>Cam kết chất lượng đo lường được</h3>
          <div className="w-commit__grid">
            {meta.commitments.map((k) => (
              <div key={k.label}>
                <b>{k.value}</b>
                <small>{k.label}</small>
              </div>
            ))}
          </div>
          {meta.commitmentNote && <p>{meta.commitmentNote}</p>}
        </div>
      )}
      {groups.length > 0 && (
        <div className="w-sop">
          <h3>Quy trình chuẩn dịch vụ</h3>
          {groups.map((g) => (
            <div key={g.key || 'khac'}>
              <Eyebrow>{g.key || 'Quy trình khác'}</Eyebrow>
              <div className="w-sop__grid">
                {g.items.map((p) => (
                  <Link key={p.id} to={`${WEB_ROUTES.QUALITY}/${p.slug}`} className="w-card w-sop__card">
                    <span className="w-icon-tile w-icon-tile--md">
                      <ContentIcon name={p.meta?.icon} />
                    </span>
                    <b>{p.tag || p.title}</b>
                    <small>
                      {[p.meta?.code, `${p.steps.length} bước`, 'sơ đồ + minh họa'].filter(Boolean).join(' · ')}
                    </small>
                    <span className="w-link">
                      Xem quy trình <ArrowRight size={14} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const SECTIONS = {
  'bao-mat': Privacy,
  'thanh-toan': Payment,
  'hoan-tien': Refund,
  'kiem-soat-chat-luong': Quality,
};

/** Ba trang chính sách theo thiết kế: W7.1 bảo mật, W6.5 thanh toán & hoàn tiền, W7.2 kiểm soát chất lượng. */
const PAGES = {
  privacy: {
    tags: ['bao-mat'],
    eyebrow: 'Chính sách bảo mật',
    title: 'Bảo vệ dữ liệu sức khỏe của bạn',
    lead: 'D-CARE xử lý dữ liệu cá nhân và dữ liệu sức khỏe theo Luật Bảo vệ dữ liệu cá nhân 2025, áp dụng tại mọi chi nhánh, trên website và ứng dụng.',
  },
  payment: {
    tags: ['thanh-toan', 'hoan-tien'],
    crumbs: true,
    toc: true,
    eyebrow: 'Hỗ trợ · Chính sách dịch vụ',
    title: 'Thanh toán và hoàn tiền',
    lead: 'Giá niêm yết công khai, nhiều phương thức thanh toán và quy định hoàn tiền rõ ràng cho mọi dịch vụ của D-CARE.',
  },
  quality: {
    tags: ['kiem-soat-chat-luong'],
    eyebrow: 'Kiểm soát chất lượng',
    title: 'Chất lượng khám chữa bệnh được đo lường',
    lead: 'Tiêu chuẩn quản lý, chỉ số chất lượng và quy trình chuẩn dịch vụ áp dụng thống nhất tại mọi chi nhánh D-CARE.',
  },
};

export default function PolicyPage({ page = 'privacy' }) {
  const cfg = PAGES[page];
  const { hash } = useLocation();
  const contact = useContact();
  const policies = useAsync(() => webApi.getContents({ kind: 'POLICY' }));
  const processes = useAsync(() => webApi.getContents({ kind: 'QUALITY_PROCESS' }));
  const list = (policies.data || []).filter((p) => cfg.tags.includes(p.tag)).sort((a, b) => cfg.tags.indexOf(a.tag) - cfg.tags.indexOf(b.tag));
  const updated = list.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), '');
  const updatedText = updated ? fullDate(new Date(updated)) : PENDING;

  useEffect(() => {
    if (hash && policies.data) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, policies.data]);

  // Liên kết cũ dạng /chinh-sach#thanh-toan chuyển về đúng trang mới.
  const moved = page === 'privacy' && { '#thanh-toan': `${WEB_ROUTES.POLICY}/thanh-toan#thanh-toan`, '#hoan-tien': `${WEB_ROUTES.POLICY}/thanh-toan#hoan-tien`, '#kiem-soat-chat-luong': WEB_ROUTES.QUALITY }[hash];
  if (moved) return <Navigate to={moved} replace />;

  const sections = list.map((p, i) => {
    const Body = SECTIONS[p.tag];
    return (
      <section key={p.id} id={p.tag || p.slug} className="w-card w-policy" style={{ scrollMarginTop: '140px' }}>
        <SectionHeader no={i + 1} item={p} />
        {Body ? (
          <Body item={p} email={contact.email} processes={processes.data || []} />
        ) : (
          p.bullets.length > 0 && (
            <ul className="w-checklist">
              {p.bullets.map((b) => (
                <li key={b}>
                  <Check size={16} /> {b}
                </li>
              ))}
            </ul>
          )
        )}
      </section>
    );
  });

  return (
    <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '16px' }}>
          {cfg.crumbs && (
            <nav aria-label="Đường dẫn" style={{ display: 'flex', gap: '8px', fontSize: '14px', color: 'var(--muted)' }}>
              <Link to={WEB_ROUTES.SUPPORT} style={{ color: 'var(--muted)', textDecoration: 'none' }}>
                Hỗ trợ
              </Link>
              <span>›</span>
              <span style={{ color: 'var(--text)', fontWeight: '600' }}>Chính sách dịch vụ</span>
            </nav>
          )}
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>{cfg.eyebrow}</span>
          <h1 style={{ margin: '0', fontSize: '52px', lineHeight: '1.05', letterSpacing: '-1.8px', fontWeight: '700', maxWidth: '820px' }}>{cfg.title}</h1>
          <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '660px', textAlign: 'justify' }}>{cfg.lead}</p>
          {!cfg.toc && (
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
              Cập nhật lần cuối: <strong style={{ color: 'var(--text)' }}>{updatedText}</strong> ·{' '}
              <button type="button" onClick={() => window.print()} style={{ font: 'inherit', padding: 0, border: 0, background: 'none', color: 'var(--accent-ink)', fontWeight: '600', textDecoration: 'underline', cursor: 'pointer' }}>
                Tải bản PDF
              </button>
            </span>
          )}
        </div>

        {policies.error && (
          <p role="alert" style={{ gridColumn: 'span 12', color: 'var(--danger)' }}>
            {policies.error}
          </p>
        )}
        {!policies.data && !policies.error && <p style={{ gridColumn: 'span 12', color: 'var(--muted)' }}>Đang tải chính sách…</p>}
        {policies.data && list.length === 0 && <p style={{ gridColumn: 'span 12', color: 'var(--muted)' }}>Nội dung chính sách đang được cập nhật.</p>}

        {list.length > 0 && cfg.toc && (
          <aside aria-label="Mục lục" className="w-policy-side" style={{ gridColumn: 'span 3', alignSelf: 'start', position: 'sticky', top: '140px' }}>
            <nav className="w-card w-policy-toc">
              {list.map((p, i) => (
                <a key={p.id} href={`#${p.tag || p.slug}`}>
                  <small>{pad(i + 1)}</small> {p.title}
                </a>
              ))}
            </nav>
            <div className="w-policy-updated">
              <span>
                Cập nhật lần cuối: <b>{updatedText}</b>
              </span>
              <button type="button" className="w-btn w-btn--outline w-btn--sm w-btn--block" onClick={() => window.print()}>
                <Printer size={15} /> Tải bản PDF
              </button>
            </div>
          </aside>
        )}
        {list.length > 0 && (
          <div className="w-policy-main" style={{ gridColumn: cfg.toc ? 'span 9' : 'span 12' }}>
            {sections}
          </div>
        )}
      </div>
    </main>
  );
}
