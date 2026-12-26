import { useEffect, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { branchCoords, distanceKm, formatKm, provinceInfo } from '../data/regions';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { useWebSession } from '../utils';
import { A, Icon } from '../design/kit';
import { useUserLocation } from '../design/hooks';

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

const TABS = ['Bệnh viện', 'Phòng khám', 'Nhà thuốc'];
const KIND_OF = { HOSPITAL: 0, CLINIC: 1, PHARMACY: 2 };
const ABBR = ['BV', 'PK', 'NT'];
const ABBR_BG = ['var(--surface-2)', 'var(--accent-soft)', 'var(--surface-2)'];
const REL = ['Tất cả', 'Đối tác liên kết', 'D-CARE khuyên dùng'];
const REL_TAG = ['Hệ thống D-CARE', 'Đối tác liên kết', 'D-CARE khuyên dùng'];
const FEATS = [
  ['acceptsReferral', 'Nhận phiếu chuyển tuyến điện tử', ''],
  ['acceptsInsurance', 'Chấp nhận BHYT', 'BHYT'],
  ['open24h', 'Mở cửa 24/7', '24/7'],
  ['homeDelivery', 'Giao thuốc tại nhà', 'Giao thuốc'],
];
const GPS = 'gps';
const PAGE = 4;
const ARROW = 'M5 12h14M13 6l6 6-6 6';
const GUIDE_ICONS = {
  calendar: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  payment: 'M10.5 20.5a5 5 0 0 1-7-7l10-10a5 5 0 0 1 7 7zM8.5 8.5l7 7',
  card: 'M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM3 9.5h18M7 15h4',
};

const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)' };
const LINK_CARD = { ...CARD, padding: '24px', display: 'flex', gap: '16px', alignItems: 'flex-start', textDecoration: 'none', color: 'var(--text)' };
const ICON_TILE = (size) => ({ width: `${size}px`, height: `${size}px`, borderRadius: size > 44 ? '14px' : '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' });
const MORE = { fontSize: '14px', fontWeight: '600', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', gap: '6px' };
const FILTER_LABEL = { fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };
const FILTER_SELECT = { font: 'inherit', height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--text)', fontSize: '14px', padding: '0 12px', width: '100%' };
const BTN_GHOST = { height: '38px', padding: '0 14px', borderRadius: '10px', border: '1px solid var(--line)', color: 'var(--text)', textDecoration: 'none', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center' };
const BTN_SOLID = { ...BTN_GHOST, border: '0', background: 'var(--accent)', color: 'var(--on-accent)' };
const FORM_LABEL = { fontSize: '13px', fontWeight: '600', color: 'var(--feature-muted)' };
const FORM_INPUT = { font: 'inherit', height: '46px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.16)', background: 'var(--feature-2)', color: 'var(--feature-text)', fontSize: '15px', padding: '0 14px' };

const norm = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
const provinceName = (p) => provinceInfo(p)?.name || p || '';

const mapLink = (lat, lng, address) =>
  lat != null && lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
    : address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
      : null;

/** Chi nhánh D-CARE (tab Phòng khám) và cơ sở liên kết về cùng một dạng thẻ. */
function toEntries(partners, branches) {
  const fromBranches = branches.map((b) => ({
    id: `b-${b.id}`,
    kind: 1,
    rel: 0,
    type: 'Phòng khám D-CARE',
    name: b.name,
    address: b.addressDetail,
    ward: b.district,
    province: provinceName(b.province),
    specs: null, // khám mọi chuyên khoa của hệ thống
    flags: {},
    hours: b.openTime && b.closeTime ? `${b.openTime.slice(0, 5)} – ${b.closeTime.slice(0, 5)}` : 'Liên hệ để biết giờ làm việc',
    coords: branchCoords(b),
    map: b.googleMapUrl || mapLink(b.latitude, b.longitude, [b.addressDetail, b.district, b.province].filter(Boolean).join(', ')),
    cta: { label: 'Đặt lịch', href: `${WEB_ROUTES.BOOKING}?step=2&branchId=${b.id}` },
  }));
  const fromPartners = partners
    .filter((p) => p.type in KIND_OF)
    .map((p) => ({
      id: `p-${p.id}`,
      kind: KIND_OF[p.type],
      rel: 1,
      type: [p.type === 'HOSPITAL' ? 'Bệnh viện' : p.type === 'CLINIC' ? 'Phòng khám' : 'Nhà thuốc', p.organization || (p.specialty ? 'chuyên khoa' : 'liên kết')].join(' '),
      name: p.name,
      address: p.address,
      ward: p.district,
      province: provinceName(p.province),
      specs: p.specialty ? [p.specialty] : [],
      flags: p,
      hours: p.workingHours || (p.open24h ? 'Mở cửa 24/7' : 'Liên hệ để biết giờ làm việc'),
      coords: branchCoords(p),
      map: mapLink(p.latitude, p.longitude, [p.address, p.district, p.province].filter(Boolean).join(', ')),
      cta: p.phone ? { label: 'Gọi', href: `tel:${p.phone.replace(/\s/g, '')}` } : null,
    }));
  return [...fromPartners, ...fromBranches];
}

function Directory({ q, province, specialties }) {
  const partners = useAsync(() => webApi.getPartners());
  const branches = useAsync(() => webApi.getPublicBranches());
  const { loc, status, locate } = useUserLocation();
  const [tab, setTab] = useState(0);
  const [prov, setProv] = useState(province || GPS);
  const [ward, setWard] = useState('');
  const [rel, setRel] = useState(0);
  const [spec, setSpec] = useState('');
  const [feats, setFeats] = useState({});
  const [lim, setLim] = useState(PAGE);

  const loading = !partners.data || !branches.data;
  const entries = loading ? [] : toEntries(partners.data, branches.data);
  const provinces = [...new Set(entries.map((e) => e.province).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
  const byProv = prov !== GPS;
  const wards = byProv ? [...new Set(entries.filter((e) => e.province === prov).map((e) => e.ward).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')) : [];
  const specOptions = [...new Set([...specialties, ...entries.flatMap((e) => e.specs || [])])].sort((a, b) => a.localeCompare(b, 'vi'));

  const withKm = entries.map((e) => ({ ...e, km: loc && e.coords ? distanceKm(loc, e.coords) : null }));
  const base = withKm.filter(
    (e) =>
      (!byProv || e.province === prov) &&
      (!ward || e.ward === ward) &&
      (rel === 0 || (rel === 1 ? e.rel <= 1 : e.rel === 2)) &&
      FEATS.every(([k]) => !feats[k] || e.flags[k]) &&
      (!q || norm(`${e.name} ${e.type} ${(e.specs || []).join(' ')} ${e.ward} ${e.province}`).includes(norm(q))),
  );
  const inTab = (k) => base.filter((e) => e.kind === k && (k === 2 || !spec || !e.specs || e.specs.includes(spec)));
  const cur = inTab(tab).sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
  const shown = cur.slice(0, lim);
  const reset = () => setLim(PAGE);

  const where = byProv ? ` tại ${ward ? `${ward}, ` : ''}${prov}` : loc ? ' · xếp theo khoảng cách từ vị trí của bạn (GPS)' : ' · toàn quốc';
  const resultLine = `${cur.length} ${TABS[tab].toLowerCase()}${where}${q ? ` · “${q}”` : ''}`;

  return (
    <>
      <div id="danh-ba" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '56px' }}>
        <span style={EYEBROW}>Danh bạ tại địa phương</span>
        <h2 style={{ margin: '0', fontSize: '40px', lineHeight: '1.1', letterSpacing: '-1.2px', fontWeight: '700' }}>Cơ sở y tế liên kết & được D-CARE khuyên dùng</h2>
      </div>
      <aside aria-label="Bộ lọc" style={{ ...CARD, gridColumn: 'span 3', padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px', alignSelf: 'start' }}>
        <h3 style={{ margin: '0', fontSize: '17px', fontWeight: '700' }}>Lọc kết quả</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="f-tinh" style={FILTER_LABEL}>
            Tỉnh / thành phố
          </label>
          <select
            id="f-tinh"
            value={prov}
            onChange={(e) => {
              setProv(e.target.value);
              setWard('');
              reset();
              if (e.target.value === GPS && !loc) locate();
            }}
            style={FILTER_SELECT}
          >
            <option value={GPS}>Gần tôi (GPS)</option>
            {provinces.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="f-xa" style={FILTER_LABEL}>
            Phường / xã
          </label>
          <select id="f-xa" value={ward} disabled={!byProv} onChange={(e) => (setWard(e.target.value), reset())} style={{ ...FILTER_SELECT, opacity: byProv ? 1 : 0.6 }}>
            <option value="">{byProv ? 'Tất cả phường, xã' : 'Theo vị trí GPS'}</option>
            {wards.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
          <span style={{ fontSize: '12px', lineHeight: '1.5', color: 'var(--muted)' }}>
            {byProv ? (
              `Danh mục phường, xã theo ${prov} do quản trị viên khai báo.`
            ) : loc ? (
              'Đang dùng vị trí hiện tại của bạn. Chọn tỉnh, thành để lọc theo phường, xã.'
            ) : (
              <>
                {status === 'denied' ? 'Chưa được cấp quyền vị trí. ' : status === 'loading' ? 'Đang lấy vị trí… ' : ''}
                <button type="button" onClick={locate} style={{ font: 'inherit', padding: 0, border: 0, background: 'none', color: 'var(--accent-ink)', fontWeight: '600', cursor: 'pointer' }}>
                  Bật định vị
                </button>{' '}
                để xếp theo khoảng cách, hoặc chọn tỉnh, thành để lọc theo phường, xã.
              </>
            )}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="f-lk" style={FILTER_LABEL}>
            Hình thức
          </label>
          <select id="f-lk" value={rel} onChange={(e) => (setRel(Number(e.target.value)), reset())} style={FILTER_SELECT}>
            {REL.map((t, i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="f-ck" style={FILTER_LABEL}>
            Chuyên khoa
          </label>
          <select id="f-ck" value={spec} disabled={tab === 2} onChange={(e) => (setSpec(e.target.value), reset())} style={{ ...FILTER_SELECT, opacity: tab === 2 ? 0.6 : 1 }}>
            <option value="">Tất cả chuyên khoa</option>
            {specOptions.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <fieldset style={{ border: '0', margin: '0', padding: '0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <legend style={{ ...FILTER_LABEL, padding: '0', marginBottom: '10px' }}>Tiện ích</legend>
          {FEATS.map(([k, label]) => (
            <label key={k} style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '14px' }}>
              <input type="checkbox" checked={!!feats[k]} onChange={(e) => (setFeats((f) => ({ ...f, [k]: e.target.checked })), reset())} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)' }} /> {label}
            </label>
          ))}
        </fieldset>
      </aside>
      <section aria-label="Kết quả danh bạ" style={{ gridColumn: 'span 9', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div role="tablist" aria-label="Loại danh bạ" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '4px', borderRadius: '14px', background: 'var(--surface-2)' }}>
            {TABS.map((label, i) => {
              const on = i === tab;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => (setTab(i), reset())}
                  style={{ font: 'inherit', height: '40px', padding: '0 14px', borderRadius: '10px', border: '0', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', ...(on ? { background: 'var(--surface)', color: 'var(--text)', fontWeight: '600', boxShadow: 'var(--shadow)' } : { background: 'transparent', color: 'var(--muted)', fontWeight: '500' }) }}
                >
                  {label}
                  <span className="num" style={{ fontSize: '11px', fontWeight: '700', padding: '2px 7px', borderRadius: '999px', ...(on ? { background: 'var(--accent)', color: 'var(--on-accent)' } : { background: 'var(--surface)', color: 'var(--muted)' }) }}>
                    {inTab(i).length}
                  </span>
                </button>
              );
            })}
          </div>
          <span role="status" style={{ fontSize: '14px', color: 'var(--muted)' }}>
            {loading ? 'Đang tải danh bạ…' : resultLine}
          </span>
        </div>
        <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px' }}>
          {shown.map((it) => {
            const tags = [REL_TAG[it.rel], ...(it.kind === 2 ? [] : (it.specs || []).slice(0, 2)), ...FEATS.filter(([k, , short]) => short && it.flags[k]).map(([, , short]) => short)];
            return (
              <article key={it.id} style={{ ...CARD, padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                  <span style={{ width: '48px', height: '48px', borderRadius: '14px', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto', color: 'var(--accent-ink)', background: ABBR_BG[it.kind] }}>{ABBR[it.kind]}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1', minWidth: '0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--accent-ink)' }}>{it.type}</span>
                    <strong style={{ fontSize: '17px', letterSpacing: '-0.2px', lineHeight: '1.3' }}>{it.name}</strong>
                    <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{[it.address, [it.ward, it.province].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Địa chỉ đang cập nhật'}</span>
                  </div>
                  {it.km != null && (
                    <span className="num" style={{ fontSize: '13px', fontWeight: '600', color: 'var(--muted)', flex: '0 0 auto' }}>
                      {formatKm(it.km, it.coords?.approx)}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {tags.map((g) => (
                    <span key={g} style={{ fontSize: '12px', fontWeight: '600', color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '4px 10px', borderRadius: '999px' }}>
                      {g}
                    </span>
                  ))}
                </div>
                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', borderTop: '1px solid var(--line)', paddingTop: '14px' }}>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{it.hours}</span>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {it.map && (
                      <a href={it.map} target="_blank" rel="noreferrer" style={BTN_GHOST}>
                        Chỉ đường
                      </a>
                    )}
                    {it.cta && (
                      <A href={it.cta.href} style={BTN_SOLID}>
                        {it.cta.label}
                      </A>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        {!loading && cur.length === 0 && (
          <span style={{ fontSize: '14px', lineHeight: '1.5', border: '1px dashed var(--line)', borderRadius: '16px', padding: '16px' }}>
            Chưa có cơ sở liên kết khớp bộ lọc tại địa bàn này. Bỏ bớt tiện ích hoặc chọn “Gần tôi (GPS)”.
          </span>
        )}
        {cur.length > lim && (
          <button type="button" onClick={() => setLim((n) => n + PAGE)} style={{ font: 'inherit', alignSelf: 'center', height: '44px', padding: '0 20px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
            Xem thêm {Math.min(PAGE, cur.length - lim)} kết quả
          </button>
        )}
      </section>
    </>
  );
}

function SupportForm({ topic: initialTopic, hours }) {
  const session = useWebSession();
  const [form, setForm] = useState({ fullName: session?.user?.name || '', phone: '', topic: SUPPORT_TOPICS.some((t) => t.key === initialTopic) ? initialTopic : 'BOOKING', content: '' });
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
    <form id="lien-he" aria-label="Gửi yêu cầu hỗ trợ" onSubmit={submit} noValidate style={{ gridColumn: 'span 5', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <h2 style={{ margin: '0', fontSize: '24px', letterSpacing: '-0.5px', fontWeight: '700' }}>Gửi yêu cầu hỗ trợ</h2>
      <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--feature-muted)' }}>Điều dưỡng điều phối phản hồi trong giờ làm việc{hours ? ` ${hours}` : ''}.</span>
      {receipt ? (
        <div role="status" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '18px', borderRadius: '16px', background: 'var(--feature-2)' }}>
          <strong style={{ fontSize: '16px' }}>Đã gửi yêu cầu · mã {receipt.code}</strong>
          <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>Chúng tôi sẽ liên hệ lại qua số điện thoại bạn để lại.</span>
          <button type="button" onClick={() => (setReceipt(null), setForm((f) => ({ ...f, content: '' })))} style={{ font: 'inherit', alignSelf: 'flex-start', height: '40px', padding: '0 14px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.22)', background: 'transparent', color: 'var(--feature-text)', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
            Gửi yêu cầu khác
          </button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="c-n" style={FORM_LABEL}>
              Họ và tên
            </label>
            <input id="c-n" value={form.fullName} onChange={set('fullName')} maxLength={255} placeholder="NGUYỄN VĂN A" autoComplete="name" style={FORM_INPUT} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="c-p" style={FORM_LABEL}>
              Số điện thoại
            </label>
            <input id="c-p" type="tel" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="09xx xxx xxx" autoComplete="tel" style={FORM_INPUT} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="c-t" style={FORM_LABEL}>
              Chủ đề
            </label>
            <select id="c-t" value={form.topic} onChange={set('topic')} style={{ ...FORM_INPUT, padding: '0 12px' }}>
              {SUPPORT_TOPICS.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label htmlFor="c-m" style={FORM_LABEL}>
              Nội dung
            </label>
            <textarea id="c-m" rows={3} value={form.content} onChange={set('content')} maxLength={5000} style={{ ...FORM_INPUT, height: 'auto', padding: '12px 14px', resize: 'vertical' }} />
          </div>
          {error && (
            <p role="alert" style={{ margin: '0', fontSize: '14px', color: 'var(--feature-accent)' }}>
              {error}
            </p>
          )}
          <button type="submit" disabled={sending} style={{ font: 'inherit', height: '50px', borderRadius: '12px', border: '0', background: 'var(--feature-accent)', color: '#062033', fontSize: '15px', fontWeight: '600', cursor: sending ? 'wait' : 'pointer', opacity: sending ? 0.7 : 1 }}>
            {sending ? 'Đang gửi…' : 'Gửi yêu cầu'}
          </button>
        </>
      )}
    </form>
  );
}

function FaqList({ faqs, hotline, email }) {
  const [open, setOpen] = useState(0);
  return (
    <section aria-label="Câu hỏi thường gặp" style={{ ...CARD, gridColumn: 'span 7', padding: '28px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <h2 style={{ margin: '0 0 8px', fontSize: '24px', letterSpacing: '-0.5px', fontWeight: '700' }}>Câu hỏi thường gặp</h2>
      {!faqs && <span style={{ color: 'var(--muted)' }}>Đang tải…</span>}
      {faqs?.length === 0 && <span style={{ color: 'var(--muted)' }}>Chưa có câu hỏi nào.</span>}
      {(faqs || []).map((f, i) => {
        const o = i === open;
        return (
          <div key={f.id} style={{ borderBottom: '1px solid var(--line)' }}>
            <button type="button" onClick={() => setOpen(o ? -1 : i)} aria-expanded={o} style={{ font: 'inherit', width: '100%', minHeight: '56px', padding: '12px 0', border: '0', background: 'transparent', color: 'var(--text)', fontSize: '15px', fontWeight: '600', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', cursor: 'pointer' }}>
              {f.title}
              <span aria-hidden="true" style={{ width: '28px', height: '28px', borderRadius: '8px', flex: '0 0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', transition: 'transform 0.2s', ...(o ? { transform: 'rotate(45deg)', background: 'var(--accent)', color: 'var(--on-accent)' } : { background: 'var(--surface-2)', color: 'var(--text)' }) }}>
                +
              </span>
            </button>
            {o && <p style={{ margin: '0 0 16px', fontSize: '14px', lineHeight: '1.65', color: 'var(--muted)', textAlign: 'justify' }}>{f.summary}</p>}
          </div>
        );
      })}
      <div style={{ marginTop: 'auto', paddingTop: '16px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <span style={{ fontSize: '14px', color: 'var(--muted)' }}>
          Chưa có câu trả lời? Gọi tổng đài{' '}
          {hotline ? (
            <a href={`tel:${hotline.replace(/\s/g, '')}`} style={{ fontWeight: '700', color: 'var(--text)', textDecoration: 'none' }}>
              {hotline}
            </a>
          ) : (
            '…'
          )}
        </span>
        {email && (
          <a href={`mailto:${email}`} style={{ height: '40px', padding: '0 14px', borderRadius: '10px', border: '1px solid var(--line)', color: 'var(--text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
            {email}
          </a>
        )}
      </div>
    </section>
  );
}

/** W6.1 Trung tâm hỗ trợ. */
export default function SupportPage() {
  const session = useWebSession();
  const [params] = useSearchParams();
  const { hash } = useLocation();
  const settings = useAsync(() => webApi.getSettings());
  const faqs = useAsync(() => webApi.getContents({ kind: 'FAQ' }));
  const guides = useAsync(() => webApi.getContents({ kind: 'GUIDE' }));
  const branches = useAsync(() => webApi.getPublicBranches());
  const specialties = useAsync(() => webApi.getSpecialties());
  const [draft, setDraft] = useState(params.get('q') || '');
  const [draftProvince, setDraftProvince] = useState(GPS);
  const [query, setQuery] = useState({ q: params.get('q') || '', province: GPS });
  const contact = settings.data?.contact || {};
  const hotline = contact.hotline;

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, settings.data]);

  const provinces = [...new Set((branches.data || []).map((b) => provinceName(b.province)).filter(Boolean))];

  const search = (e) => {
    e.preventDefault();
    setQuery({ q: draft.trim(), province: draftProvince });
    document.getElementById('danh-ba')?.scrollIntoView({ behavior: 'smooth' });
  };

  const accountTarget = (to) => (session ? to : `${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(to)}`);
  const quick = [
    {
      icon: 'M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z',
      title: 'Gọi tổng đài',
      text: `${hotline || '…'}${contact.hours ? ` · ${contact.hours}` : ''}.${contact.emergency ? ` Cấp cứu gọi ngay ${contact.emergency}.` : ''}`,
      more: 'Gọi ngay',
      href: hotline ? `tel:${hotline.replace(/\s/g, '')}` : '#lien-he',
    },
    { icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', title: 'Chat với điều phối viên', text: 'Phản hồi trong vài phút ngay trên ứng dụng D-CARE.', more: 'Mở chat', href: accountTarget(`${WEB_ROUTES.ACCOUNT}/kham-truc-tuyen`) },
    { icon: GUIDE_ICONS.calendar, title: 'Đổi / hủy lịch hẹn', text: 'Miễn phí khi hủy trước giờ hẹn ít nhất 60 phút, thao tác trong tài khoản.', more: 'Quản lý lịch', href: accountTarget(WEB_ROUTES.ACCOUNT) },
    { icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6', title: 'Kết quả & hồ sơ', text: 'Tra cứu kết quả xét nghiệm, đơn thuốc, phiếu chuyển tuyến.', more: 'Xem hồ sơ', href: accountTarget(`${WEB_ROUTES.ACCOUNT}/ho-so`) },
  ];

  const faqList = faqs.data && query.q ? faqs.data.filter((f) => norm(`${f.title} ${f.summary}`).includes(norm(query.q))) : null;

  return (
    <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '32px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 12', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '28px', padding: '48px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <span style={{ ...EYEBROW, color: 'var(--feature-accent)' }}>Trung tâm hỗ trợ</span>
          <h1 style={{ margin: '0', fontSize: '46px', lineHeight: '1.08', letterSpacing: '-1.5px', fontWeight: '700', maxWidth: '900px' }}>Chúng tôi có thể giúp gì cho bạn?</h1>
          <form role="search" aria-label="Tìm trong danh bạ" onSubmit={search} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', maxWidth: '900px' }}>
            <label style={{ flex: '3 1 320px', height: '56px', borderRadius: '16px', background: 'var(--surface)', color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '10px', padding: '0 16px' }}>
              <Icon d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3" size={18} style={{ color: 'var(--muted)', flex: '0 0 auto' }} />
              <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tìm bệnh viện, phòng khám, nhà thuốc, câu hỏi…" aria-label="Từ khóa" style={{ font: 'inherit', flex: '1', minWidth: '0', border: '0', background: 'transparent', color: 'var(--text)', fontSize: '16px', outline: 'none' }} />
            </label>
            <label style={{ flex: '1 1 200px', height: '56px', borderRadius: '16px', background: 'var(--surface)', color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px', padding: '0 14px' }}>
              <Icon d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" size={16} style={{ color: 'var(--accent-ink)', flex: '0 0 auto' }} />
              <select value={draftProvince} onChange={(e) => setDraftProvince(e.target.value)} aria-label="Khu vực" style={{ font: 'inherit', flex: '1', minWidth: '0', border: '0', background: 'transparent', color: 'var(--text)', fontSize: '15px' }}>
                <option value={GPS}>Gần tôi (GPS)</option>
                {provinces.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <button type="submit" style={{ font: 'inherit', height: '56px', padding: '0 24px', borderRadius: '16px', border: '0', background: 'var(--feature-accent)', color: '#062033', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
              Tìm kiếm
            </button>
          </form>
        </div>

        {quick.map((c) => (
          <A key={c.title} href={c.href} style={{ ...CARD, gridColumn: 'span 3', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px', textDecoration: 'none', color: 'var(--text)' }}>
            <span style={ICON_TILE(44)}>
              <Icon d={c.icon} size={20} />
            </span>
            <strong style={{ fontSize: '17px', letterSpacing: '-0.2px' }}>{c.title}</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{c.text}</span>
            <span style={{ ...MORE, marginTop: 'auto' }}>
              {c.more} <Icon d={ARROW} size={14} />
            </span>
          </A>
        ))}

        {guides.data?.length > 0 && (
          <>
            <div id="huong-dan" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '16px' }}>
              <span style={EYEBROW}>Hướng dẫn sử dụng dịch vụ</span>
              <h2 style={{ margin: '0', fontSize: '30px', letterSpacing: '-0.8px', fontWeight: '700' }}>Đặt lịch, thanh toán và dùng bảo hiểm y tế</h2>
            </div>
            {guides.data.map((g, i) => {
              const icon = /thanh-toan|thanh toán/i.test(`${g.slug} ${g.title}`) ? 'payment' : /bhyt|bảo hiểm/i.test(`${g.slug} ${g.title}`) ? 'card' : 'calendar';
              const media = [g.steps?.length && 'sơ đồ', g.meta?.video && 'clip'].filter(Boolean).join(' + ');
              return (
                <A key={g.id} href={`/huong-dan/${g.slug}`} style={{ ...LINK_CARD, gridColumn: `span ${guides.data.length === 2 ? 6 : 4}` }}>
                  <span style={ICON_TILE(48)}>
                    <Icon d={GUIDE_ICONS[icon]} size={22} />
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '0' }}>
                    <strong style={{ fontSize: '17px', letterSpacing: '-0.2px' }}>{g.tag || g.title}</strong>
                    <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{[g.meta?.code || `HD-${String(i + 1).padStart(2, '0')}`, g.steps?.length ? `${g.steps.length} bước` : null, media].filter(Boolean).join(' · ')}</span>
                    <span style={{ ...MORE, marginTop: '4px' }}>
                      Xem hướng dẫn <Icon d={ARROW} size={14} />
                    </span>
                  </span>
                </A>
              );
            })}
          </>
        )}

        <div id="chinh-sach" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '16px' }}>
          <span style={EYEBROW}>Chính sách dịch vụ</span>
          <h2 style={{ margin: '0', fontSize: '30px', letterSpacing: '-0.8px', fontWeight: '700' }}>Thanh toán và hoàn tiền</h2>
        </div>
        {[
          { href: '/chinh-sach/thanh-toan#thanh-toan', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6', title: 'Chính sách thanh toán', sub: 'Giá niêm yết · phương thức · hóa đơn', text: 'Giá dịch vụ và gói thành viên niêm yết công khai; thanh toán tại quầy, VNPay, MoMo hoặc thẻ quốc tế.' },
          { href: '/chinh-sach/thanh-toan#hoan-tien', icon: ARROW, title: 'Chính sách hoàn tiền', sub: 'Điều kiện · thời hạn · cách nhận lại', text: 'Khoản hoàn được trả về đúng phương thức bạn đã thanh toán; hủy lịch trước giờ hẹn ít nhất 60 phút không mất phí.' },
        ].map((p) => (
          <A key={p.title} href={p.href} style={{ ...LINK_CARD, gridColumn: 'span 6' }}>
            <span style={ICON_TILE(48)}>
              <Icon d={p.icon} size={22} />
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '0' }}>
              <strong style={{ fontSize: '17px', letterSpacing: '-0.2px' }}>{p.title}</strong>
              <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{p.sub}</span>
              <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{p.text}</span>
              <span style={{ ...MORE, marginTop: '4px' }}>
                Xem chính sách <Icon d={ARROW} size={14} />
              </span>
            </span>
          </A>
        ))}

        {/* key: tìm kiếm mới thì đặt lại bộ lọc theo khu vực vừa chọn */}
        <Directory key={`dir|${query.q}|${query.province}`} q={query.q} province={query.province} specialties={(specialties.data || []).map((s) => s.name)} />

        <div id="faq" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '12px', paddingTop: '56px' }}>
          <span style={EYEBROW}>Giải đáp</span>
          <h2 style={{ margin: '0', fontSize: '40px', lineHeight: '1.1', letterSpacing: '-1.2px', fontWeight: '700' }}>Bạn cần thêm thông tin?</h2>
        </div>
        <FaqList key={`faq|${query.q}`} faqs={faqList?.length ? faqList : faqs.data} hotline={hotline} email={contact.email} />
        <SupportForm key={`form|${params.get('topic') || ''}`} topic={params.get('topic')} hours={contact.hours} />
      </div>
    </main>
  );
}
