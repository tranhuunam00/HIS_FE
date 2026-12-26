import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SPECIALIST_TIMES, SPECIALTY_GROUPS, matchSpecialty } from '../data/booking';
import { WEB_ROUTES } from '../data/site';
import { branchCoords, distanceKm } from '../data/regions';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { addDays, toDateKey } from '../utils';
import { A, Icon } from '../design/kit';
import { useUserLocation } from '../design/hooks';

const ARROW = 'M5 12h14M13 6l6 6-6 6';
const CARD_ICON = 'M3 6.5A2.5 2.5 0 0 1 5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5zM3 9.5h18M7 15h4';
const PIN = 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z';
const SHOWN_SUBS = 4;
const NEAREST = '__gps';
const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const H2 = { margin: '0', fontSize: '36px', lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '700' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '22px', display: 'flex', flexDirection: 'column', gap: '12px' };
const FIELD = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', color: 'var(--feature-muted)' };
const SELECT = { height: '44px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(255,255,255,0.08)', color: 'var(--feature-text)', padding: '0 12px', font: 'inherit', fontSize: '14px', width: '100%' };
const CHIP = { fontSize: '12px', fontWeight: '500', color: 'var(--text)', background: 'var(--surface-2)', padding: '4px 9px', borderRadius: '999px' };

const STEPS = [
  ['Đặt lịch theo chuyên khoa', 'Chọn chuyên khoa, chi nhánh và giờ khám trên web, app hoặc tổng đài; bác sĩ gia đình cũng có thể đặt giúp.'],
  ['Khám với bác sĩ chuyên khoa', 'Bác sĩ chuyên khoa xem hồ sơ sức khỏe có sẵn của bạn, khám và chỉ định cận lâm sàng khi cần.'],
  ['Xét nghiệm, chẩn đoán hình ảnh', 'Thực hiện ngay tại chi nhánh; kết quả, đơn thuốc và lời dặn trả về app.'],
  ['Bác sĩ gia đình theo dõi tiếp', 'Kết quả khám chuyên khoa được cập nhật vào hồ sơ để bác sĩ gia đình theo dõi, tái khám hoặc chuyển tuyến.'],
];

/** Đường dẫn đặt lịch cho một nhóm chuyên khoa: khớp chuyên khoa thật thì lọc bác sĩ theo chuyên khoa đó. */
function bookingHref(groupName, specialties, extra = {}) {
  const real = matchSpecialty(groupName, specialties);
  const q = new URLSearchParams({ group: 'specialist', item: real ? real.name : 'Khám bệnh', ...extra });
  if (!real) q.set('note', `Khám chuyên khoa ${groupName.toLowerCase()}`);
  return `${WEB_ROUTES.BOOKING}?${q}`;
}

function GroupCard({ group, index, specialties }) {
  const [open, setOpen] = useState(false);
  const shown = open ? group.subs : group.subs.slice(0, SHOWN_SUBS);
  const more = group.subs.length - SHOWN_SUBS;
  return (
    <div style={{ ...CARD, gridColumn: 'span 3' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span className="num" style={{ width: '40px', height: '40px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
          {String(index + 1).padStart(2, '0')}
        </span>
        <h3 style={{ margin: '0', fontSize: '18px', letterSpacing: '-0.2px' }}>{group.name}</h3>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {shown.map((s) => (
          <span key={s} style={CHIP}>
            {s}
          </span>
        ))}
        {more > 0 && (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} style={{ font: 'inherit', fontSize: '12px', color: 'var(--muted)', padding: '4px 2px', border: '0', background: 'transparent', cursor: 'pointer' }}>
            {open ? 'Thu gọn' : `+${more}`}
          </button>
        )}
      </div>
      <A href={bookingHref(group.name, specialties)} style={{ marginTop: 'auto', fontSize: '13px', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
        {group.name === 'Khác' ? 'Đặt lịch chuyên khoa khác' : `Đặt lịch ${group.name.toLowerCase()}`} <Icon d={ARROW} size={14} />
      </A>
    </div>
  );
}

/** W3.2 Khám chuyên khoa tại phòng khám. */
export default function SpecialistPage() {
  const navigate = useNavigate();
  const specialties = useAsync(() => webApi.getSpecialties()).data || [];
  const branches = useAsync(() => webApi.getPublicBranches()).data || [];
  const { loc, status, locate } = useUserLocation();
  const [groupName, setGroupName] = useState(SPECIALTY_GROUPS[0].name);
  const [branchId, setBranchId] = useState(NEAREST);
  const [timeKey, setTimeKey] = useState(SPECIALIST_TIMES[0].key);

  const nearest = loc
    ? branches
        .map((b) => ({ b, c: branchCoords(b) }))
        .filter((x) => x.c)
        .sort((x, y) => distanceKm(loc, x.c) - distanceKm(loc, y.c))[0]?.b
    : null;

  const pickBranch = (v) => {
    setBranchId(v);
    if (v === NEAREST && !loc) locate();
  };
  const submit = (e) => {
    e.preventDefault();
    const t = SPECIALIST_TIMES.find((x) => x.key === timeKey);
    const extra = { step: '2' };
    const chosen = branchId === NEAREST ? nearest?.id : branchId;
    if (chosen) extra.branchId = chosen;
    if (t.dayOffset != null) extra.date = toDateKey(addDays(new Date(), t.dayOffset));
    if (t.after) extra.after = t.after;
    if (t.before) extra.before = t.before;
    navigate(bookingHref(groupName, specialties, extra));
  };
  const gpsNote = branchId !== NEAREST ? '' : status === 'loading' ? 'Đang xác định vị trí…' : status === 'denied' || status === 'unsupported' ? 'Chưa lấy được vị trí, bạn chọn chi nhánh ở bước sau.' : nearest ? `Gần bạn nhất: ${nearest.name}` : '';

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 7', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', padding: '8px 0 16px' }}>
          <span style={EYEBROW}>Khám chuyên khoa · Tại phòng khám</span>
          <h1 className="w-hero-h1" style={{ margin: '0', fontSize: '56px', lineHeight: '1.04', letterSpacing: '-2px', fontWeight: '700' }}>
            Khám chuyên khoa tại phòng khám D-CARE
          </h1>
          <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '620px', textAlign: 'justify' }}>
            {SPECIALTY_GROUPS.length} nhóm chuyên khoa với bác sĩ chuyên khoa của D-CARE và bác sĩ đối tác. Kết quả khám được lưu vào hồ sơ sức khỏe gia đình, để bác sĩ gia đình của bạn theo dõi tiếp.
          </p>
        </div>
        <form aria-label="Đặt lịch khám chuyên khoa" onSubmit={submit} style={{ gridColumn: 'span 5', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <strong style={{ fontSize: '20px' }}>Đặt lịch khám chuyên khoa</strong>
          <label style={FIELD}>
            Chuyên khoa
            <select value={groupName} onChange={(e) => setGroupName(e.target.value)} style={SELECT}>
              {SPECIALTY_GROUPS.map((g) => (
                <option key={g.name} value={g.name} style={{ color: '#0C2240' }}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
          <label style={FIELD}>
            Chi nhánh
            <select value={branchId} onChange={(e) => pickBranch(e.target.value)} style={SELECT}>
              <option value={NEAREST} style={{ color: '#0C2240' }}>
                Gần nhất (GPS)
              </option>
              {branches.map((b) => (
                <option key={b.id} value={b.id} style={{ color: '#0C2240' }}>
                  {b.name}
                </option>
              ))}
            </select>
            {gpsNote && <span style={{ fontSize: '12px', color: 'var(--feature-muted)' }}>{gpsNote}</span>}
          </label>
          <label style={FIELD}>
            Thời gian
            <select value={timeKey} onChange={(e) => setTimeKey(e.target.value)} style={SELECT}>
              {SPECIALIST_TIMES.map((t) => (
                <option key={t.key} value={t.key} style={{ color: '#0C2240' }}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" style={{ height: '48px', borderRadius: '12px', border: '0', background: 'var(--feature-accent)', color: '#062033', font: 'inherit', fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}>
            Xem lịch trống <Icon d={ARROW} size={16} />
          </button>
        </form>

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>{SPECIALTY_GROUPS.length} nhóm chuyên khoa</span>
          <h2 style={H2}>Chọn đúng chuyên khoa bạn cần</h2>
          <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '720px', textAlign: 'justify' }}>Danh mục chuyên khoa và kỹ thuật tại từng chi nhánh thực hiện theo giấy phép hoạt động của chi nhánh đó.</p>
        </div>
        {SPECIALTY_GROUPS.map((g, i) => (
          <GroupCard key={g.name} group={g} index={i} specialties={specialties} />
        ))}

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Quy trình khám chuyên khoa</span>
          <h2 style={H2}>Từ đặt lịch đến theo dõi sau khám</h2>
        </div>
        {STEPS.map(([t, d], i) => (
          <div key={t} style={{ ...CARD, gridColumn: 'span 3', gap: '8px' }}>
            <span className="num" style={{ fontSize: '13px', fontWeight: '700', color: 'var(--accent-ink)' }}>
              Bước {i + 1}
            </span>
            <strong style={{ fontSize: '17px', lineHeight: '1.3', letterSpacing: '-0.2px' }}>{t}</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--muted)' }}>{d}</span>
          </div>
        ))}
        <div style={{ gridColumn: 'span 6', background: 'var(--accent-soft)', borderRadius: '24px', padding: '24px', display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
          <span style={{ color: 'var(--accent-ink)', display: 'flex', flex: '0 0 auto' }}>
            <Icon d={CARD_ICON} size={26} />
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <strong style={{ fontSize: '16px', color: 'var(--accent-ink)' }}>Khám chuyên khoa bằng bảo hiểm y tế</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.55' }}>
              Áp dụng tại chi nhánh có hợp đồng khám, chữa bệnh BHYT, theo đúng tuyến hoặc có giấy chuyển cơ sở.{' '}
              <A href="/huong-dan/bhyt" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>
                Xem hướng dẫn
              </A>
            </span>
          </div>
        </div>
        <div style={{ ...CARD, gridColumn: 'span 6', padding: '24px', flexDirection: 'row', gap: '16px', alignItems: 'flex-start' }}>
          <span style={{ color: 'var(--accent-ink)', display: 'flex', flex: '0 0 auto' }}>
            <Icon d={PIN} size={26} />
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <strong style={{ fontSize: '16px' }}>Tìm bác sĩ và chi nhánh</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>
              Xem hồ sơ bác sĩ chuyên khoa, giờ làm việc và chi nhánh gần bạn.{' '}
              <A href={WEB_ROUTES.DOCTORS} style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>
                Xem đội ngũ bác sĩ
              </A>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
