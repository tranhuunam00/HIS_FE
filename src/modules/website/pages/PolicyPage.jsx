import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
        <Link to={`${WEB_ROUTES.SUPPORT}?topic=OTHER#gui-yeu-cau`} className="w-link">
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

/** PDF trang 14–15: chính sách bảo mật, thanh toán, hoàn tiền và kiểm soát chất lượng. Nội dung do quản trị nhập. */
export default function PolicyPage() {
  const { hash } = useLocation();
  const contact = useContact();
  const policies = useAsync(() => webApi.getContents({ kind: 'POLICY' }));
  const processes = useAsync(() => webApi.getContents({ kind: 'QUALITY_PROCESS' }));
  const list = policies.data || [];
  const updated = list.reduce((max, p) => (p.updatedAt > max ? p.updatedAt : max), '');

  useEffect(() => {
    if (hash && policies.data) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, policies.data]);

  return (
    <div className="w-container">
      <section className="w-page-head">
        <Eyebrow>Chính sách & kiểm soát chất lượng</Eyebrow>
        <h1>Minh bạch trong từng cam kết</h1>
        <p>Bảo mật dữ liệu sức khỏe, thanh toán, hoàn tiền và kiểm soát chất lượng khám chữa bệnh áp dụng tại mọi chi nhánh D-CARE.</p>
      </section>

      {policies.error && <p className="w-error">{policies.error}</p>}
      {!policies.data && !policies.error && <p className="w-empty">Đang tải chính sách…</p>}

      {list.length > 0 && (
        <div className="w-policy-layout">
          <aside className="w-policy-side">
            <nav className="w-card w-policy-toc">
              {list.map((p, i) => (
                <a key={p.id} href={`#${p.tag || p.slug}`}>
                  <small>{pad(i + 1)}</small> {p.title}
                </a>
              ))}
            </nav>
            <div className="w-policy-updated">
              <span>
                Cập nhật lần cuối: <b>{updated ? fullDate(new Date(updated)) : PENDING}</b>
              </span>
              <button type="button" className="w-btn w-btn--outline w-btn--sm w-btn--block" onClick={() => window.print()}>
                <Printer size={15} /> In / lưu PDF
              </button>
            </div>
          </aside>
          <div className="w-policy-main">
            {list.map((p, i) => {
              const Body = SECTIONS[p.tag];
              return (
                <section key={p.id} id={p.tag || p.slug} className="w-card w-policy">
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
            })}
          </div>
        </div>
      )}
    </div>
  );
}
