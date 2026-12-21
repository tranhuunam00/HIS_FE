import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarDays, CreditCard, FileText, MapPin, MessageSquare, Phone, Plus, Search, X } from 'lucide-react';
import { Eyebrow, Pill, SectionHead } from '../components/ui';
import { WEB_ROUTES } from '../data/site';
import { provinceInfo } from '../data/regions';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { useWebSession } from '../utils';
import { primaryAssignment } from '../doctorUtils';

const SUPPORT_TOPICS = [
  { key: 'BOOKING', label: 'Lịch hẹn' },
  { key: 'PAYMENT', label: 'Thanh toán' },
  { key: 'INSURANCE', label: 'Bảo hiểm y tế' },
  { key: 'RESULT', label: 'Kết quả & hồ sơ' },
  { key: 'MEMBERSHIP', label: 'Gói thành viên' },
  { key: 'PARTNERSHIP', label: 'Đăng ký hợp tác' },
  { key: 'RECRUITMENT', label: 'Tuyển dụng' },
  { key: 'OTHER', label: 'Khác' },
];

const TABS = [
  { key: 'DOCTOR', label: 'Bác sĩ' },
  { key: 'HOSPITAL', label: 'Bệnh viện' },
  { key: 'CLINIC', label: 'Phòng khám' },
  { key: 'PHARMACY', label: 'Quầy thuốc' },
];

const AMENITIES = [
  { key: 'acceptsReferral', label: 'Nhận phiếu chuyển tuyến điện tử' },
  { key: 'acceptsInsurance', label: 'Chấp nhận BHYT' },
  { key: 'open24h', label: 'Mở cửa 24/7' },
  { key: 'homeDelivery', label: 'Giao thuốc tại nhà' },
];

const PAGE = 4;
const WEEK_SHORT = { Monday: 'T2', Tuesday: 'T3', Wednesday: 'T4', Thursday: 'T5', Friday: 'T6', Saturday: 'T7', Sunday: 'CN' };

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();

const mapLink = (lat, lng, address) =>
  lat != null && lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    : address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null;

/** "T2 – T7 · 08:00 – 17:00" từ lịch tuần của bác sĩ. */
function scheduleSummary(d) {
  const days = d.weeklySchedule.filter((s) => s.shifts.length);
  if (!days.length) return 'Chưa có lịch cố định';
  const starts = days.flatMap((s) => s.shifts.map((x) => x.startTime)).sort();
  const ends = days.flatMap((s) => s.shifts.map((x) => x.endTime)).sort();
  const first = WEEK_SHORT[days[0].dayOfWeek];
  const last = WEEK_SHORT[days[days.length - 1].dayOfWeek];
  return `${first}${first !== last ? ` – ${last}` : ''} · ${starts[0]} – ${ends[ends.length - 1]}`;
}

/** Bác sĩ D-CARE và cơ sở liên kết về cùng một dạng thẻ. */
function toEntries(doctors, partners, branches) {
  const branchOf = (id) => branches.find((b) => b.id === id);
  const fromDoctors = doctors.map((d) => {
    const a = primaryAssignment(d);
    const b = branchOf(a?.branchId);
    return {
      id: `d-${d.id}`,
      tab: 'DOCTOR',
      badge: 'BS',
      kicker: 'Bác sĩ gia đình · D-CARE',
      name: d.fullName.toUpperCase(),
      line: [a?.specialtyName, a?.branchName].filter(Boolean).join(' · '),
      province: b?.province,
      district: b?.district,
      specialty: a?.specialtyName,
      tags: [d.acceptingFamilies && 'Đang nhận hộ mới'].filter(Boolean),
      hours: scheduleSummary(d),
      map: b && (b.googleMapUrl || mapLink(b.latitude, b.longitude, [b.addressDetail, b.district, b.province].filter(Boolean).join(', '))),
      profileTo: `${WEB_ROUTES.DOCTORS}?id=${d.id}`,
      action: { label: 'Đặt lịch', to: `${WEB_ROUTES.BOOKING}?step=2&doctorId=${d.id}${a?.branchId ? `&branchId=${a.branchId}` : ''}` },
      flags: {},
    };
  });
  const fromPartners = partners.map((p) => ({
    id: `p-${p.id}`,
    tab: p.type === 'SPECIALIST' ? 'DOCTOR' : p.type,
    badge: { SPECIALIST: 'CK', HOSPITAL: 'BV', CLINIC: 'PK', PHARMACY: 'NT' }[p.type] || 'LK',
    kicker: p.type === 'SPECIALIST' ? 'Chuyên khoa đối tác' : 'Cơ sở liên kết',
    name: p.type === 'SPECIALIST' ? p.name.toUpperCase() : p.name,
    line: [p.specialty, p.organization].filter(Boolean).join(' · '),
    province: p.province,
    district: p.district,
    specialty: p.specialty,
    tags: [p.acceptsReferral && 'Nhận chuyển tuyến điện tử', p.acceptsInsurance && 'BHYT', p.open24h && '24/7', p.homeDelivery && 'Giao thuốc'].filter(Boolean),
    hours: p.workingHours || (p.open24h ? 'Mở cửa 24/7' : 'Liên hệ để biết giờ làm việc'),
    map: mapLink(p.latitude, p.longitude, [p.address, p.district, p.province].filter(Boolean).join(', ')),
    action: p.phone ? { label: 'Gọi', href: `tel:${p.phone.replace(/\s/g, '')}` } : null,
    flags: p,
  }));
  return [...fromDoctors, ...fromPartners];
}

function Directory({ q, province }) {
  const doctors = useAsync(() => webApi.getPublicDoctors());
  const partners = useAsync(() => webApi.getPartners());
  const branches = useAsync(() => webApi.getPublicBranches());
  const [tab, setTab] = useState('DOCTOR');
  const [district, setDistrict] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [flags, setFlags] = useState({});
  const [shown, setShown] = useState(PAGE);
  const [prov, setProv] = useState(province);

  const loading = !doctors.data || !partners.data || !branches.data;
  const entries = useMemo(() => (loading ? [] : toEntries(doctors.data, partners.data, branches.data)), [loading, doctors.data, partners.data, branches.data]);
  const provinceName = (p) => provinceInfo(p)?.name || p;
  const provinces = [...new Set(entries.map((e) => provinceName(e.province)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const districts = [...new Set(entries.filter((e) => !prov || provinceName(e.province) === prov).map((e) => e.district).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const specialties = [...new Set(entries.map((e) => e.specialty).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));

  const matched = entries.filter(
    (e) =>
      (!prov || provinceName(e.province) === prov) &&
      (!district || e.district === district) &&
      (!specialty || e.specialty === specialty) &&
      (!q || norm(`${e.name} ${e.line} ${e.specialty} ${e.kicker}`).includes(norm(q))) &&
      Object.entries(flags).every(([k, on]) => !on || e.flags?.[k]),
  );
  const counts = Object.fromEntries(TABS.map((t) => [t.key, matched.filter((e) => e.tab === t.key).length]));
  const list = matched.filter((e) => e.tab === tab);
  const where = [district, prov].filter(Boolean).join(', ');

  return (
    <section className="w-section" id="danh-ba">
      <SectionHead eyebrow="Danh bạ tại địa phương" title="Bác sĩ & cơ sở y tế liên kết gần bạn" />
      <div className="w-dir">
        <aside className="w-card w-dir__filter">
          <h3>Lọc kết quả</h3>
          <label className="w-field">
            <span>Tỉnh / thành phố</span>
            <select className="w-select w-select--soft" value={prov} onChange={(e) => (setProv(e.target.value), setDistrict(''))}>
              <option value="">Tất cả</option>
              {provinces.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="w-field">
            <span>Quận / huyện</span>
            <select className="w-select w-select--soft" value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">Tất cả</option>
              {districts.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <label className="w-field">
            <span>Chuyên khoa</span>
            <select className="w-select w-select--soft" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
              <option value="">Tất cả</option>
              {specialties.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="w-field">
            <span>Tiện ích</span>
            {AMENITIES.map((a) => (
              <label key={a.key} className="w-check">
                <input type="checkbox" checked={!!flags[a.key]} onChange={(e) => setFlags((f) => ({ ...f, [a.key]: e.target.checked }))} />
                {a.label}
              </label>
            ))}
          </div>
        </aside>
        <div className="w-dir__main">
          <div className="w-dir__bar">
            <div className="w-tabs w-tabs--soft" role="tablist">
              {TABS.map((t) => (
                <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={`w-tab${tab === t.key ? ' is-active' : ''}`} onClick={() => (setTab(t.key), setShown(PAGE))}>
                  {t.label} <span>{counts[t.key]}</span>
                </button>
              ))}
            </div>
            <small>
              {list.length} kết quả{where ? ` tại ${where}` : ''}
              {q ? ` cho “${q}”` : ''}
            </small>
          </div>
          {loading && <p className="w-empty">Đang tải danh bạ…</p>}
          {!loading && list.length === 0 && (
            <p className="w-empty w-card">{tab === 'DOCTOR' ? 'Không có bác sĩ phù hợp bộ lọc.' : 'Chưa có cơ sở liên kết loại này phù hợp bộ lọc.'}</p>
          )}
          <div className="w-dir__grid">
            {list.slice(0, shown).map((e) => (
              <div key={e.id} className="w-card w-dir-card">
                <div className="w-dir-card__top">
                  <span className="w-dir-card__badge">{e.badge}</span>
                  <div>
                    <small className="w-dir-card__kicker">{e.kicker}</small>
                    <b>{e.name}</b>
                    {e.line && <small>{e.line}</small>}
                  </div>
                </div>
                {e.tags.length > 0 && (
                  <div className="w-chips">
                    {e.tags.map((t) => (
                      <Pill key={t} tone="mint">
                        {t}
                      </Pill>
                    ))}
                  </div>
                )}
                <div className="w-dir-card__foot">
                  <small>{e.hours}</small>
                  <span>
                    {e.map && (
                      <a href={e.map} target="_blank" rel="noreferrer" className="w-btn w-btn--outline w-btn--sm">
                        Chỉ đường
                      </a>
                    )}
                    {e.profileTo && (
                      <Link to={e.profileTo} className="w-btn w-btn--outline w-btn--sm">
                        Xem hồ sơ
                      </Link>
                    )}
                    {e.action?.to && (
                      <Link to={e.action.to} className="w-btn w-btn--primary w-btn--sm">
                        {e.action.label}
                      </Link>
                    )}
                    {e.action?.href && (
                      <a href={e.action.href} className="w-btn w-btn--primary w-btn--sm">
                        {e.action.label}
                      </a>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {list.length > shown && (
            <button type="button" className="w-btn w-btn--outline w-dir__more" onClick={() => setShown((n) => n + PAGE)}>
              Xem thêm kết quả
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function SupportForm({ topic: initialTopic }) {
  const session = useWebSession();
  const [form, setForm] = useState({ fullName: session?.user?.name || '', phone: '', topic: initialTopic || 'BOOKING', content: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const phone = form.phone.replace(/[\s.-]/g, '');
    if (!form.fullName.trim()) return setError('Vui lòng nhập họ tên.');
    if (!/^(\+?84|0)\d{9}$/.test(phone)) return setError('Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).');
    if (!form.content.trim()) return setError('Vui lòng nhập nội dung cần hỗ trợ.');
    setSending(true);
    setError('');
    try {
      setReceipt(await webApi.createSupportRequest({ fullName: form.fullName.trim(), phone, topic: form.topic, content: form.content.trim() }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="w-support-form" id="gui-yeu-cau" onSubmit={submit} noValidate>
      <h3>Gửi yêu cầu hỗ trợ</h3>
      <p>Điều dưỡng điều phối phản hồi trong giờ làm việc.</p>
      {receipt ? (
        <div className="w-support-form__done">
          <b>Đã gửi yêu cầu · mã {receipt.code}</b>
          <p>Chúng tôi sẽ liên hệ lại qua số điện thoại bạn để lại.</p>
          <button type="button" className="w-btn w-btn--outline-light w-btn--sm" onClick={() => (setReceipt(null), setForm((f) => ({ ...f, content: '' })))}>
            Gửi yêu cầu khác
          </button>
        </div>
      ) : (
        <>
          <label className="w-field">
            <span>Họ và tên</span>
            <input className="w-input" value={form.fullName} onChange={set('fullName')} maxLength={255} placeholder="NGUYỄN VĂN A" autoComplete="name" />
          </label>
          <label className="w-field">
            <span>Số điện thoại</span>
            <input className="w-input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="09xx xxx xxx" autoComplete="tel" />
          </label>
          <label className="w-field">
            <span>Chủ đề</span>
            <select className="w-select" value={form.topic} onChange={set('topic')}>
              {SUPPORT_TOPICS.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="w-field">
            <span>Nội dung</span>
            <textarea className="w-textarea" rows={3} value={form.content} onChange={set('content')} maxLength={5000} />
          </label>
          {error && <p className="w-error">{error}</p>}
          <button type="submit" className="w-btn w-btn--mint w-btn--block" disabled={sending}>
            {sending ? 'Đang gửi…' : 'Gửi yêu cầu'}
          </button>
        </>
      )}
    </form>
  );
}

/** PDF trang 12–13: trung tâm hỗ trợ. */
export default function SupportPage() {
  const session = useWebSession();
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const settings = useAsync(() => webApi.getSettings());
  const faqs = useAsync(() => webApi.getContents({ kind: 'FAQ' }));
  const guides = useAsync(() => webApi.getContents({ kind: 'GUIDE' }));
  const branches = useAsync(() => webApi.getPublicBranches());
  const [open, setOpen] = useState(0);
  const [draft, setDraft] = useState(params.get('q') || '');
  const [query, setQuery] = useState({ q: params.get('q') || '', province: '' });
  const [draftProvince, setDraftProvince] = useState('');
  const contact = settings.data?.contact || {};
  const hotline = contact.hotline;

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, settings.data]);

  const provinces = [...new Set((branches.data || []).map((b) => provinceInfo(b.province)?.name || b.province).filter(Boolean))];

  const search = (e) => {
    e.preventDefault();
    setQuery({ q: draft.trim(), province: draftProvince });
    document.getElementById('danh-ba')?.scrollIntoView({ behavior: 'smooth' });
  };

  const accountTarget = session ? WEB_ROUTES.ACCOUNT : `${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(WEB_ROUTES.ACCOUNT)}`;
  const quick = [
    {
      icon: Phone,
      title: 'Gọi tổng đài',
      text: `${hotline || '…'}${contact.hours ? ` · ${contact.hours}` : ''}.${contact.emergency ? ` Cấp cứu gọi ngay ${contact.emergency}.` : ''}`,
      link: hotline ? { label: 'Gọi ngay', href: `tel:${hotline.replace(/\s/g, '')}` } : null,
    },
    {
      icon: MessageSquare,
      title: 'Chat với điều phối viên',
      text: 'Phản hồi trong vài phút trong giờ làm việc hoặc nhắn qua app D-CARE.',
      link: {
        label: 'Mở chat',
        onClick: () => document.getElementById('gui-yeu-cau')?.scrollIntoView({ behavior: 'smooth' }),
      },
    },
    {
      icon: CalendarDays,
      title: 'Đổi / hủy lịch hẹn',
      text: 'Miễn phí trước giờ hẹn tối thiểu 60 phút, thao tác trong mục Lịch hẹn hoặc tài khoản.',
      link: { label: 'Quản lý lịch', to: accountTarget },
    },
    {
      icon: FileText,
      title: 'Kết quả & hồ sơ',
      text: 'Tra cứu kết quả xét nghiệm, đơn thuốc, phiếu chuyển tuyến.',
      link: { label: 'Xem hồ sơ', to: accountTarget },
    },
  ];

  return (
    <div className="w-container">
      <section className="w-support-hero">
        <Eyebrow light>Trung tâm hỗ trợ</Eyebrow>
        <h1>Chúng tôi có thể giúp gì cho bạn?</h1>
        <form className="w-support-search" onSubmit={search}>
          <label className="w-support-search__q">
            <Search size={17} />
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tìm bác sĩ, bệnh viện, nhà thuốc, chuyên khoa…" aria-label="Từ khóa" />
            {draft && (
              <button type="button" onClick={() => (setDraft(''), setQuery((q) => ({ ...q, q: '' })))} aria-label="Xóa từ khóa">
                <X size={15} />
              </button>
            )}
          </label>
          <label className="w-support-search__loc">
            <MapPin size={16} />
            <select value={draftProvince} onChange={(e) => setDraftProvince(e.target.value)} aria-label="Khu vực">
              <option value="">Mọi khu vực</option>
              {provinces.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="w-btn w-btn--mint">
            Tìm kiếm
          </button>
        </form>
      </section>

      <div className="w-quick-help">
        {quick.map((c) => (
          <div key={c.title} className="w-card w-quick-help__card">
            <span className="w-icon-tile w-icon-tile--md">
              <c.icon size={18} strokeWidth={1.8} />
            </span>
            <h3>{c.title}</h3>
            <p>{c.text}</p>
            {c.link?.href && (
              <a href={c.link.href} className="w-link">
                {c.link.label} <ArrowRight size={14} />
              </a>
            )}
            {c.link?.to && (
              <Link to={c.link.to} className="w-link">
                {c.link.label} <ArrowRight size={14} />
              </Link>
            )}
            {c.link?.onClick && (
              <button type="button" className="w-link" onClick={c.link.onClick} style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit' }}>
                {c.link.label} <ArrowRight size={14} />
              </button>
            )}
          </div>
        ))}
      </div>

      {guides.data?.length > 0 && (
        <section className="w-section">
          <SectionHead eyebrow="Hướng dẫn sử dụng dịch vụ" title="Đặt lịch, thanh toán và dùng bảo hiểm y tế" />
          <div className="w-guides">
            {guides.data.map((g) => (
              <Link key={g.id} to={`/huong-dan/${g.slug}`} className="w-card w-guide-card">
                <span className="w-icon-tile w-icon-tile--md">{/thanh toán/i.test(g.title) ? <CreditCard size={18} /> : /bhyt|bảo hiểm/i.test(g.title) ? <FileText size={18} /> : <CalendarDays size={18} />}</span>
                <span>
                  <b>{g.title}</b>
                  <small>{[g.tag, g.steps?.length ? `${g.steps.length} bước` : null].filter(Boolean).join(' · ')}</small>
                  <em className="w-link">
                    Xem hướng dẫn <ArrowRight size={14} />
                  </em>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* key: tìm kiếm mới thì đặt lại bộ lọc theo khu vực vừa chọn */}
      <Directory key={`${query.q}|${query.province}`} q={query.q} province={query.province} />

      <section className="w-section">
        <SectionHead eyebrow="Giải đáp" title="Bạn cần thêm thông tin?" />
        <div className="w-faq-grid">
          <div className="w-card w-faq">
            <h3>Câu hỏi thường gặp</h3>
            {!faqs.data && <p className="w-empty">Đang tải…</p>}
            {faqs.data?.length === 0 && <p className="w-empty">Chưa có câu hỏi nào.</p>}
            {(faqs.data || []).map((f, i) => (
              <div key={f.id} className={`w-faq__item${open === i ? ' is-open' : ''}`}>
                <button type="button" onClick={() => setOpen(open === i ? -1 : i)} aria-expanded={open === i}>
                  <b>{f.title}</b>
                  <span className="w-faq__toggle">{open === i ? <X size={13} /> : <Plus size={13} />}</span>
                </button>
                {open === i && <p>{f.summary}</p>}
              </div>
            ))}
            <div className="w-faq__foot">
              <span>
                Chưa có câu trả lời? Gọi tổng đài <b>{hotline || '…'}</b>
              </span>
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="w-btn w-btn--outline w-btn--sm">
                  {contact.email}
                </a>
              )}
            </div>
          </div>
          <SupportForm key={params.get('topic') || ''} topic={params.get('topic')} />
        </div>
      </section>
    </div>
  );
}
