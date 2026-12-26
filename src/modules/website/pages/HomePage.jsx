/* W1.1 · Trang chủ – dựng theo bản thiết kế, số liệu lấy từ API (chi nhánh, bác sĩ, gói, thư viện). */
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import LibraryReader from '../components/LibraryReader';
import { readerItem, toArticle, toInfographic, toSeason } from '../libraryContent';
import { REGIONS, branchCoords, branchRegion, distanceKm, formatKm, provinceInfo } from '../data/regions';
import { doctorArtOf, doctorIllustration, doctorName, primaryAssignment, profileScore } from '../doctorUtils';
import { useAsync, useSiteSettings } from '../hooks';
import { QUICK_NEEDS, QUICK_TIMES } from '../data/booking';
import { TOOLS, TOOL_GROUPS } from '../data/screeningTools';
import { WEB_ROUTES } from '../data/site';
import { webApi, getWebSession, onWebSessionChange } from '../services/webApi';
import { addDays, branchAddress, toDateKey, toMinutes } from '../utils';
import VnMap from '../design/VnMap';
import { A, PhotoImg, Badge, CheckItem, HeadLink, Icon, IconBox, SectionHead } from '../design/kit';
import { BENTO, CARD, SECTION } from '../design/tokens';
import { useUserLocation } from '../design/hooks';

const LOGO = '/website/d/c9e6ec087749.png';
const CARE_PHOTO = { doctor: '/website/d/66c21b44d820.jpg', nurse: '/website/d/b69dd1e12350.jpg' };

/** Thẻ thư viện ở trang chủ từ nội dung đánh dấu "hiện ở trang chủ". */
function homeCard(c) {
  if (c.kind === 'SEASON') {
    const s = toSeason(c);
    return { id: c.id, tag: 'Cẩm nang theo mùa', icon: 'calendar', title: s.title, meta: readerItem('season', s).meta, reader: s.body.length ? readerItem('season', s) : null };
  }
  if (c.kind === 'INFOGRAPHIC') {
    const g = toInfographic(c);
    return { id: c.id, tag: 'Infographic', icon: 'file', title: g.title, meta: `Hướng dẫn tại nhà · ${g.full.length} bước`, reader: readerItem('infographic', g) };
  }
  const a = toArticle(c);
  return { id: c.id, tag: a.topic, icon: 'pulse', title: a.title, meta: readerItem('article', a).meta, reader: readerItem('article', a) };
}

/** "07–21h", "07:30–21h" */
const hourRange = (open, close) => {
  const h = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
  return `${h(open)}–${h(close)}h`;
};

/** Số liệu hệ thống tính từ danh sách chi nhánh thật. */
function branchStats(branches) {
  const provinces = new Set(branches.map((b) => provinceInfo(b.province)?.name).filter(Boolean));
  const regions = REGIONS.map((r) => {
    const list = branches.filter((b) => branchRegion(b) === r.key);
    const byProvince = new Map();
    list.forEach((b) => {
      const name = provinceInfo(b.province)?.name || b.province;
      if (!byProvince.has(name)) byProvince.set(name, []);
      byProvince.get(name).push(b);
    });
    return { ...r, list, count: list.length, provinces: [...byProvince.entries()].map(([name, items]) => ({ name, branches: items })) };
  }).filter((r) => r.count > 0);
  const freq = new Map();
  branches.forEach((b) => {
    const o = toMinutes(b.openTime);
    const c = toMinutes(b.closeTime);
    if (o == null || c == null) return;
    const k = `${o}-${c}`;
    freq.set(k, (freq.get(k) || 0) + 1);
  });
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1])[0];
  const [open, close] = top ? top[0].split('-').map(Number) : [];
  return { provinceCount: provinces.size, regions, unplaced: branches.filter((b) => !branchRegion(b)), hours: top ? hourRange(open, close) : null, sameHours: freq.size === 1 };
}

function useHomeData() {
  const [branches, setBranches] = useState(null);
  const [doctors, setDoctors] = useState(null);
  const [nurses, setNurses] = useState([]);
  useEffect(() => {
    let alive = true;
    webApi
      .getPublicBranches()
      .then((l) => alive && setBranches(l))
      .catch(() => alive && setBranches(false));
    webApi.getNurses().then((l) => alive && setNurses(l)).catch(() => {});
    webApi
      .getPublicDoctors()
      .then((l) => alive && setDoctors(l))
      .catch(() => alive && setDoctors([]));
    return () => {
      alive = false;
    };
  }, []);
  return { branches: branches || [], branchesLoaded: Array.isArray(branches), branchesFailed: branches === false, doctors, nurses };
}

/** Hộ gia đình đang đăng nhập: BS/ĐD phụ trách, huyết áp, thuốc hôm nay (khối "Cả nhà trên một ứng dụng"). */
function useLiveCare() {
  const [liveCare, setLiveCare] = useState(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!getWebSession()?.token) {
        if (active) setLiveCare(null);
        return;
      }
      try {
        const [patients, hh] = await Promise.all([webApi.getMyPatients().catch(() => []), webApi.getMyHousehold().catch(() => null)]);
        const target = patients?.[0];
        if (!target || !active) return;
        const today = toDateKey();
        const [vitals, visits, intakes] = await Promise.all([
          webApi.getHomeVitals(target.id, 30).catch(() => []),
          webApi.getVisits(target.id).catch(() => []),
          webApi.getIntakes(target.id, today, today).catch(() => []),
        ]);
        if (!active) return;
        const bpVitals = (vitals || []).filter((v) => v.type === 'BLOOD_PRESSURE' && v.systolic && v.diastolic).sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt));
        const bpVisit = (visits || []).find((v) => v.bloodPressure);
        const latest = bpVitals[0];
        let bloodPressure = null;
        let bpHigh = false;
        if (latest && (!bpVisit || new Date(latest.measuredAt) >= new Date(bpVisit.createdAt))) {
          bloodPressure = `${latest.systolic}/${latest.diastolic}`;
          bpHigh = latest.systolic >= 140 || latest.diastolic >= 90;
        } else if (bpVisit?.bloodPressure) {
          bloodPressure = bpVisit.bloodPressure;
          const [sys, dia] = String(bpVisit.bloodPressure).split('/').map(Number);
          bpHigh = sys >= 140 || dia >= 90;
        }
        const flatRx = (visits || []).flatMap((v) => (v.prescriptions || []).flatMap((p) => (Array.isArray(p?.items) ? p.items : [p])));
        const rx = flatRx[0];
        const intake = intakes?.[0];
        const medName = intake?.medicationName || rx?.medicationName || rx?.name || null;
        const member = String(target.fullName || '').trim().split(/\s+/).pop() || 'Bạn';
        setLiveCare({
          member,
          doctor: hh?.primaryDoctor || (visits || []).find((v) => v.currentDoctor)?.currentDoctor || null,
          nurse: hh?.primaryNurse || (visits || []).find((v) => v.currentNurse)?.currentNurse || null,
          bloodPressure,
          bpHigh,
          bpSeries: [...bpVitals].reverse().slice(-7).map((v) => Number(v.systolic)),
          medName,
          medSub: medName ? `${intake?.slot === 'MORNING' ? 'Sáng' : 'Hôm nay'} · ${member}` : `Hồ sơ ${member}`,
          medBadge: intake ? 'Đã uống' : rx ? 'Cần uống' : null,
        });
      } catch {
        if (active) setLiveCare(null);
      }
    };
    load();
    return onWebSessionChange(load);
  }, []);
  return liveCare;
}

/** Chuỗi huyết áp tâm thu → toạ độ polyline trong viewBox 0 0 200 36 (vạch ngưỡng 140 ở y=16). */
function sparkPoints(list) {
  if (!list?.length) return '0,26 33,28 66,22 100,24 133,18 166,8 200,4';
  if (list.length === 1) return '0,20 200,20';
  return list
    .map((v, i) => {
      const y = Math.max(2, Math.min(34, 16 - ((v - 140) / 60) * 16));
      return `${Math.round((i / (list.length - 1)) * 200)},${Math.round(y)}`;
    })
    .join(' ');
}

const bareName = (n) => String(n || '').replace(/^([\p{L}]+\.)+\s*/u, '');

const NEAREST = 'nearest';
const needStyle = (on) => ({
  height: '44px',
  borderRadius: '10px',
  font: 'inherit',
  fontSize: '14px',
  cursor: 'pointer',
  ...(on
    ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)', border: '1.5px solid var(--accent)', fontWeight: '600' }
    : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' }),
});
const selectStyle = { height: '44px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface-2)', color: 'var(--text)', font: 'inherit', fontSize: '14px', padding: '0 10px', width: '100%' };
const labelStyle = { fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };

function QuickBooking({ regions, branches, nearestId, locate, locStatus }) {
  const navigate = useNavigate();
  const [needIdx, setNeedIdx] = useState(0);
  const [branchId, setBranchId] = useState(NEAREST);
  const [timeKey, setTimeKey] = useState(QUICK_TIMES[0].key);
  const submit = (e) => {
    e.preventDefault();
    const need = QUICK_NEEDS[needIdx];
    const t = QUICK_TIMES.find((x) => x.key === timeKey);
    const q = new URLSearchParams({ mode: need.mode, need: need.need, date: toDateKey(addDays(new Date(), t.dayOffset)), step: '2' });
    const chosen = branchId === NEAREST ? nearestId : branchId;
    if (chosen) q.set('branchId', chosen);
    if (t.after) q.set('after', t.after);
    if (t.before) q.set('before', t.before);
    navigate(`${WEB_ROUTES.BOOKING}?${q}`);
  };
  const grouped = new Set(regions.flatMap((r) => r.list.map((b) => b.id)));
  return (
    <form aria-label="Đặt lịch nhanh" onSubmit={submit} style={{ gridColumn: 'span 5', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', padding: '28px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: '0', fontSize: '20px', letterSpacing: '-0.3px', fontWeight: '700' }}>Đặt lịch nhanh</h2>
        <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--ok)', background: 'var(--ok-soft)', padding: '4px 10px', borderRadius: '999px' }}>Không cần tài khoản</span>
      </div>
      <fieldset style={{ border: '0', margin: '0', padding: '0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <legend style={{ fontSize: '13px', fontWeight: '600', color: 'var(--muted)', padding: '0', marginBottom: '8px' }}>Bạn cần</legend>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
          {QUICK_NEEDS.map((n, i) => (
            <button key={n.label} type="button" onClick={() => setNeedIdx(i)} aria-pressed={i === needIdx} style={needStyle(i === needIdx)}>
              {n.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="q-br" style={labelStyle}>Chi nhánh</label>
          <select
            id="q-br"
            style={selectStyle}
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              if (e.target.value === NEAREST && locStatus === 'idle') locate();
            }}
          >
            <option value={NEAREST}>Gần nhất (GPS)</option>
            {regions.map((r) => (
              <optgroup key={r.key} label={r.label}>
                {r.list.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </optgroup>
            ))}
            {branches
              .filter((b) => !grouped.has(b.id))
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label htmlFor="q-tm" style={labelStyle}>Thời gian</label>
          <select id="q-tm" style={selectStyle} value={timeKey} onChange={(e) => setTimeKey(e.target.value)}>
            {QUICK_TIMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button type="submit" style={{ height: '50px', borderRadius: '12px', background: 'var(--accent)', color: 'var(--on-accent)', border: 0, cursor: 'pointer', font: 'inherit', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
        Xem lịch trống <Icon name="arrow" size={18} />
      </button>
    </form>
  );
}

const BMI_BANDS = [
  [18.5, 'Thiếu cân', '#8EC5F0'],
  [23, 'Bình thường', 'var(--feature-accent)'],
  [25, 'Thừa cân', '#F2C36B'],
  [Infinity, 'Béo phì', '#F49A86'],
];
const chipStyle = (on) => ({
  height: '36px',
  padding: '0 14px',
  borderRadius: '999px',
  font: 'inherit',
  fontSize: '13px',
  cursor: 'pointer',
  ...(on ? { background: 'var(--accent)', color: 'var(--on-accent)', border: '0', fontWeight: '600' } : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' }),
});

/** Khối "Tự sàng lọc trong 1 phút" + lưới 10 công cụ. */
function ScreeningBlock() {
  const [h, setH] = useState(165);
  const [w, setW] = useState(66);
  const [grp, setGrp] = useState('all');
  const bmi = w / (h / 100) ** 2;
  const [, cat, col] = BMI_BANDS.find(([lim]) => bmi < lim);
  const pos = Math.max(0, Math.min(100, ((bmi - 15) / 20) * 100));
  const bmiText = (Math.round(bmi * 10) / 10).toFixed(1).replace('.', ',');
  const tiles = grp === 'all' ? TOOLS : TOOLS.filter((t) => t.group === grp);
  const consult = `${WEB_ROUTES.BOOKING}?${new URLSearchParams({ need: 'Khám bệnh', note: `BMI ${bmiText} (${cat})` })}`;
  return (
    <section id="sang-loc" aria-label="Tự sàng lọc trong 1 phút" style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 24px', width: '100%', boxSizing: 'border-box' }}>
      <div className="bento" style={BENTO}>
        <div style={{ gridColumn: 'span 5', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '28px', padding: '36px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <span style={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: '600', letterSpacing: '1.2px', textTransform: 'uppercase', color: 'var(--feature-accent)', background: 'rgba(63,214,163,0.14)', padding: '6px 12px', borderRadius: '999px' }}>Miễn phí · không cần tài khoản</span>
            <h2 style={{ margin: '0', fontSize: '40px', lineHeight: '1.08', letterSpacing: '-1.2px', fontWeight: '700' }}>
              Tự sàng lọc
              <br />
              trong 1 phút
            </h2>
            <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.6', color: 'var(--feature-muted)' }}>Thử ngay chỉ số BMI theo chuẩn người châu Á – kéo thanh trượt, có kết quả tức thì.</p>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="hh" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: 'var(--feature-muted)' }}>Chiều cao</span>
                <strong className="num">{h} cm</strong>
              </label>
              <input id="hh" type="range" min="130" max="200" value={h} onChange={(e) => setH(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--feature-accent)' }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="hw" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                <span style={{ color: 'var(--feature-muted)' }}>Cân nặng</span>
                <strong className="num">{w} kg</strong>
              </label>
              <input id="hw" type="range" min="30" max="140" value={w} onChange={(e) => setW(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--feature-accent)' }} />
            </div>
            <div aria-live="polite" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px', paddingTop: '14px', borderTop: '1px solid rgba(255,255,255,0.12)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '13px', color: 'var(--feature-muted)' }}>Chỉ số BMI của bạn</span>
                <strong className="num" style={{ fontSize: '48px', lineHeight: '1', letterSpacing: '-1.5px' }}>{bmiText}</strong>
              </div>
              <span style={{ fontSize: '14px', fontWeight: '700', padding: '6px 12px', borderRadius: '999px', color: col, border: '1.5px solid currentColor' }}>{cat}</span>
            </div>
            <div style={{ height: '8px', borderRadius: '4px', position: 'relative', background: 'linear-gradient(90deg, #5B9BD5 0 25%, #2CC4A8 25% 50%, #E0A23B 50% 62%, #E5674F 62% 100%)' }}>
              <span aria-hidden="true" style={{ position: 'absolute', top: '-5px', left: `calc(${pos}% - 9px)`, width: '18px', height: '18px', borderRadius: '50%', background: '#fff', border: '3px solid #11588B', boxShadow: '0 1px 4px rgba(0,0,0,0.4)' }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--feature-muted)' }} className="num">
              <span>15</span>
              <span>18,5</span>
              <span>23</span>
              <span>25</span>
              <span>35</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
            <A href={`${WEB_ROUTES.SCREENING}?tool=01`} style={{ flex: '1 1 200px', height: '52px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              Đánh giá đầy đủ cùng vòng eo <Icon name="arrow" size={16} />
            </A>
            <A href={consult} style={{ flex: '0 1 auto', height: '52px', padding: '0 18px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.3)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
              Đặt lịch tư vấn
            </A>
          </div>
          <span style={{ fontSize: '12px', lineHeight: '1.5', color: 'var(--feature-muted)', textAlign: 'justify' }}>Ngưỡng BMI theo WHO khu vực Tây Thái Bình Dương (2000). Kết quả chỉ mang tính tham khảo, không thay thế chẩn đoán của bác sĩ.</span>
        </div>
        <div style={{ gridColumn: 'span 7', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', padding: '32px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>
                {TOOLS.length} công cụ · {TOOL_GROUPS.length} nhóm bệnh thường gặp
              </span>
              <h3 style={{ margin: '0', fontSize: '26px', lineHeight: '1.2', letterSpacing: '-0.5px', fontWeight: '700' }}>Bạn muốn kiểm tra điều gì hôm nay?</h3>
            </div>
            <div style={{ display: 'flex', gap: '20px' }} className="hide-sm">
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <strong className="num" style={{ fontSize: '28px', letterSpacing: '-0.6px', color: 'var(--accent-ink)' }}>≤ 1′</strong>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>mỗi công cụ</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <strong className="num" style={{ fontSize: '28px', letterSpacing: '-0.6px', color: 'var(--accent-ink)' }}>WHO · BYT</strong>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>tiêu chí gốc</span>
              </div>
            </div>
          </div>
          <div role="group" aria-label="Lọc theo nhóm bệnh" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {[['all', 'Tất cả', TOOLS.length], ...TOOL_GROUPS.map((g) => [g, g, TOOLS.filter((t) => t.group === g).length])].map(([key, label, count]) => (
              <button key={key} type="button" aria-pressed={grp === key} onClick={() => setGrp(key)} style={chipStyle(grp === key)}>
                {label}{' '}
                <span className="num" style={{ opacity: '0.7' }}>
                  {count}
                </span>
              </button>
            ))}
          </div>
          <ul className="w-stack-sm" style={{ margin: '0', padding: '0', listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            {tiles.map((t) => (
              <li key={t.id}>
                <A href={`${WEB_ROUTES.SCREENING}?tool=${t.id}`} style={{ minHeight: '76px', padding: '12px 14px', borderRadius: '16px', border: '1px solid var(--line)', background: 'var(--bg)', color: 'var(--text)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span className="num" style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{t.id}</span>
                  <span style={{ flex: '1', minWidth: '0', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {t.group} · {t.duration}
                    </span>
                    <strong style={{ fontSize: '14px', lineHeight: '1.35' }}>{t.title}</strong>
                  </span>
                  <span style={{ color: 'var(--accent-ink)', flex: '0 0 auto' }}>
                    <Icon name="arrow" size={16} />
                  </span>
                </A>
              </li>
            ))}
          </ul>
          <A href={WEB_ROUTES.SCREENING} style={{ marginTop: 'auto', alignSelf: 'flex-start', fontSize: '14px', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
            Xem tiêu chí & tài liệu gốc của từng công cụ <Icon name="arrow" size={14} />
          </A>
        </div>
      </div>
    </section>
  );
}

const PILLARS = [
  ['C', 'Comprehensive', 'Toàn diện', 'Mọi độ tuổi: phòng bệnh, khám ban đầu, cấp – mạn tính đến phục hồi chức năng.'],
  ['A', 'Always-on', 'Liên tục', 'Hồ sơ sức khỏe gia đình xuyên suốt, theo dõi lúc khỏe lẫn lúc ốm.'],
  ['R', 'Referral', 'Kết nối', 'Người gác cổng: chuyển đúng chuyên khoa và nhận kết quả hồi chuyển.'],
  ['E', 'Early Prevention', 'Dự phòng', 'Tầm soát sớm, tiêm chủng, dinh dưỡng – lối sống từ gia đình.'],
];

const REFERRAL = [
  ['01', 'Khám với BSGĐ', 'Tại phòng khám, tại nhà hoặc khám từ xa.'],
  ['02', 'Phiếu chuyển tuyến điện tử', 'Tóm tắt bệnh sử, xét nghiệm đã làm, mã QR hiệu lực 72 giờ.'],
  ['03', 'Khám chuyên khoa', 'Bác sĩ tuyến trên quét QR, xác thực OTP để xem hồ sơ.'],
  ['04', 'Hồi chuyển & theo dõi', 'Kết quả quay về D-CARE, BSGĐ cập nhật phác đồ.'],
];

const nameLink = { color: 'inherit', textDecoration: 'underline', textDecorationColor: 'color-mix(in srgb, currentColor 35%, transparent)', textUnderlineOffset: '3px' };

/** profile: chỉ bác sĩ có hồ sơ công khai mới có link /bac-si/:id (điều dưỡng không có trang hồ sơ). */
function CareTeamPerson({ person, photo, role, prefix, profile }) {
  if (!person) return null;
  const name = `${prefix} ${bareName(person.fullName || doctorName(person))}`.toUpperCase();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <PhotoImg src={person.avatarUrl} fallback={photo} width="40" height="40" style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover', display: 'block', flex: '0 0 auto' }} />
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <strong style={{ fontSize: '15px' }}>
          {profile && person.id ? (
            <A href={`${WEB_ROUTES.DOCTORS}/${person.id}`} style={nameLink}>
              {name}
            </A>
          ) : (
            name
          )}
        </strong>
        <span style={{ fontSize: '12px', color: 'var(--feature-muted)' }}>{role}</span>
      </span>
    </div>
  );
}

export default function HomePage() {
  const { toast } = useOutletContext();
  const navigate = useNavigate();
  const { branches, branchesLoaded, branchesFailed, doctors, nurses } = useHomeData();
  const { provinceCount, regions, unplaced, hours, sameHours } = useMemo(() => branchStats(branches), [branches]);
  const { loc, status: locStatus, locate } = useUserLocation();
  const [reader, setReader] = useState(null);
  const hotline = useSiteSettings()?.contact?.hotline;
  const catalog = useAsync(() => webApi.getCatalog());
  const homeLibrary = useAsync(() => webApi.getContents({ home: 'true' }));
  const liveCare = useLiveCare();
  const video = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && video.current) {
      video.current.pause();
      setPaused(true);
    }
  }, []);
  const toggleVideo = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) {
      v.play()?.catch?.(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  // Gói: gói nổi bật (featured) chiếm 6 cột bên trái như thiết kế
  const packages = useMemo(() => {
    const list = [...(catalog.data?.packages || [])];
    const i = list.findIndex((p) => p.isFeatured);
    if (i > 0) list.unshift(...list.splice(i, 1));
    return list.slice(0, 3);
  }, [catalog.data]);

  const doctorCards = useMemo(() => [...(doctors || [])].sort((a, b) => profileScore(b) - profileScore(a)).slice(0, 3), [doctors]);
  const careDoctor = liveCare?.doctor || doctorCards[0];
  const careNurse = useMemo(() => {
    if (liveCare?.nurse) return liveCare.nurse;
    const score = (n) => profileScore(n) + (bareName(n.fullName) !== n.fullName ? 0.5 : 0);
    return [...nurses].sort((a, b) => score(b) - score(a))[0];
  }, [nurses, liveCare]);

  const nearby = useMemo(() => {
    const withKm = branches.map((b) => {
      const c = branchCoords(b);
      return { ...b, km: loc && c ? distanceKm(loc, c) : null, approx: c?.approx };
    });
    if (loc) withKm.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    return withKm.slice(0, 3);
  }, [branches, loc]);

  const findNearest = (e) => {
    e.preventDefault();
    locate();
    document.getElementById('chi-nhanh')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const chooseDoctor = (d) => {
    const q = new URLSearchParams({ need: 'Khám bệnh', step: '2', doctorId: d.id });
    const branchId = primaryAssignment(d)?.branchId;
    if (branchId) q.set('branchId', branchId);
    navigate(`${WEB_ROUTES.BOOKING}?${q}`);
  };

  const libraryCards = (homeLibrary.data || []).map(homeCard).slice(0, 3);
  const isLive = Boolean(liveCare);
  const bp = isLive ? liveCare.bloodPressure || '--/--' : '165/100';
  const bpHigh = isLive ? liveCare.bpHigh : true;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '96px', paddingBottom: '96px' }}>
      {/* Banner + giới thiệu + đặt lịch nhanh */}
      <section style={{ maxWidth: '1280px', margin: '0 auto', padding: '32px 24px 0', width: '100%', boxSizing: 'border-box' }}>
        <div className="bento" style={BENTO}>
          <div className="w-home-banner" style={{ gridColumn: 'span 12', position: 'relative', minWidth: '0', minHeight: '320px', aspectRatio: '10 / 3', borderRadius: '28px', overflow: 'hidden', background: '#11588B', color: '#F2F7FC', display: 'flex', alignItems: 'center', isolation: 'isolate' }}>
            <video ref={video} src="/website/d/dfc66e8f2ff1.mp4" poster="/website/d/6d28ece8126e.jpg" autoPlay muted loop playsInline preload="auto" aria-hidden="true" style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'right center', zIndex: '-2' }} />
            <div aria-hidden="true" className="w-home-banner__shade" style={{ position: 'absolute', inset: '0', zIndex: '-1', background: 'linear-gradient(90deg, rgba(10,37,71,0.94) 0%, rgba(10,37,71,0.78) 26%, rgba(10,37,71,0) 46%)' }} />
            <div style={{ padding: '36px 44px', display: 'flex', flexDirection: 'column', gap: '14px', width: '100%', maxWidth: '544px', boxSizing: 'border-box' }}>
              <span style={{ alignSelf: 'flex-start', height: '32px', padding: '0 14px', borderRadius: '999px', background: 'rgba(63,214,163,0.16)', color: '#6FE3CF', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center' }}>Xin chào!</span>
              <p style={{ margin: '0', fontSize: '40px', lineHeight: '1.1', letterSpacing: '-1.2px', fontWeight: '700', textWrap: 'balance', textAlign: 'left' }}>Chào mừng bạn đến với D-CARE</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.5', color: '#C9DDEE', textAlign: 'left' }}>Hệ thống phòng khám Bác sĩ gia đình tại Việt Nam</p>
                <p style={{ margin: '0', fontSize: '15px', lineHeight: '1.45', color: '#F2F7FC', fontWeight: '600', textAlign: 'left' }}>
                  {[['D', 'octor for '], ['C', 'hildren, '], ['A', 'dults, '], ['R', 'etirees and '], ['E', 'veryone']].map(([l, rest]) => (
                    <Fragment key={l}>
                      <strong style={{ color: '#6FE3CF', fontWeight: '700' }}>{l}</strong>
                      {rest}
                    </Fragment>
                  ))}
                </p>
                <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.5', color: '#C9DDEE', textAlign: 'left' }}>Bác sĩ cho cả nhà, từ già đến trẻ.</p>
              </div>
              <a href="#chi-nhanh" onClick={findNearest} style={{ alignSelf: 'flex-start', height: '48px', padding: '0 20px', borderRadius: '12px', background: '#6FE3CF', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                Tìm chi nhánh gần bạn <Icon name="arrow" size={18} />
              </a>
            </div>
            <button type="button" onClick={toggleVideo} aria-label={paused ? 'Phát video chào mừng' : 'Tạm dừng video chào mừng'} style={{ position: 'absolute', right: '16px', bottom: '16px', width: '44px', height: '44px', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(10,37,71,0.55)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Icon name={paused ? 'play' : 'pause'} size={18} />
            </button>
          </div>

          <div style={{ gridColumn: 'span 7', gridRow: 'span 2', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '28px', padding: '48px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '32px', minHeight: '520px', position: 'relative', overflow: 'hidden', isolation: 'isolate' }}>
            <img src={LOGO} alt="" aria-hidden="true" style={{ position: 'absolute', right: '-70px', bottom: '-70px', width: '340px', height: '340px', opacity: '0.16', zIndex: '-1', pointerEvents: 'none' }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <span style={{ alignSelf: 'flex-start', height: '32px', padding: '0 12px', borderRadius: '999px', background: 'var(--feature-2)', color: 'var(--feature-accent)', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--feature-accent)' }} />
                Hệ thống phòng khám Bác sĩ gia đình
              </span>
              <h1 style={{ margin: '0', fontSize: '64px', lineHeight: '1.02', letterSpacing: '-2.2px', fontWeight: '700' }}>
                An tâm
                <br />
                từng nhịp sống
              </h1>
              <p style={{ margin: '0', fontSize: '18px', lineHeight: '1.6', color: 'var(--feature-muted)', maxWidth: '520px', textAlign: 'justify' }}>Một bác sĩ gia đình đồng hành cùng cả nhà – từ ông bà đến con nhỏ, từ lúc khỏe đến lúc ốm.</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                <A href={WEB_ROUTES.DOCTORS} style={{ height: '52px', padding: '0 22px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  Chọn bác sĩ gia đình cho cả nhà <Icon name="arrow" size={18} />
                </A>
                <A href={`${WEB_ROUTES.BOOKING}?need=Khám bệnh`} style={{ height: '52px', padding: '0 22px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.22)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                  Đặt lịch khám lần đầu
                </A>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px' }}>
              {['1 Bác sĩ + 1 Điều dưỡng cố định', 'Hồ sơ cả nhà trên 1 app', 'Kết nối chuyên khoa tuyến trên'].map((t) => (
                <span key={t} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', color: 'var(--feature-muted)' }}>
                  <Icon name="check" size={16} stroke="var(--feature-accent)" strokeWidth={2.5} />
                  {t}
                </span>
              ))}
            </div>
          </div>

          <QuickBooking regions={regions} branches={branches} nearestId={loc ? nearby[0]?.id : null} locate={locate} locStatus={locStatus} />
          <img src="/website/d/ab7b56244f39.jpg" alt="Ảnh minh họa: gia đình trẻ cùng hai con trước nhà" style={{ gridColumn: 'span 3', width: '100%', height: '100%', minHeight: '200px', borderRadius: '24px', objectFit: 'cover', display: 'block' }} />
          <div style={{ gridColumn: 'span 2', background: 'var(--accent-soft)', borderRadius: '24px', padding: '24px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px' }}>
            <span style={{ color: 'var(--accent-ink)' }}>
              <Icon name="calendar" size={22} />
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <strong className="num" style={{ fontSize: '30px', letterSpacing: '-1px', color: 'var(--accent-ink)' }}>{hours || '…'}</strong>
              <span style={{ fontSize: '13px', color: 'var(--text)' }}>{sameHours ? 'Mở cửa mỗi ngày tại mọi chi nhánh' : 'Giờ mở cửa phổ biến tại các chi nhánh'}</span>
            </div>
          </div>
        </div>
      </section>

      <ScreeningBlock />

      {/* 4 trụ cột C.A.R.E */}
      <section style={SECTION}>
        <SectionHead eyebrow="Mô hình bác sĩ gia đình" title="4 trụ cột C.A.R.E của D-CARE" sub="Toàn diện, Liên tục, Kết nối, Dự phòng – 4 chữ cái trong tên D-CARE." />
        <div className="bento" style={BENTO}>
          <div style={{ gridColumn: 'span 6', gridRow: 'span 2', background: 'var(--surface-2)', borderRadius: '24px', padding: '28px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '20px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h3 style={{ margin: '0', fontSize: '24px', letterSpacing: '-0.5px', fontWeight: '700' }}>Cả nhà trên một ứng dụng</h3>
              <p style={{ margin: '0', fontSize: '15px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '440px', textAlign: 'justify' }}>Đổi thành viên 1 chạm, nhắc uống thuốc – tái khám – tiêm chủng, chỉ số vượt ngưỡng được báo ngay cho điều dưỡng.</p>
            </div>
            <div className="w-stack-sm" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', flex: '1' }}>
              <div style={{ background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '18px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <span style={{ fontSize: '11px', fontWeight: '600', letterSpacing: '1px', color: 'var(--feature-accent)' }}>NHÓM CHĂM SÓC</span>
                <CareTeamPerson person={careDoctor} photo={CARE_PHOTO.doctor} role="Bác sĩ gia đình chính" prefix="BS." profile={(doctors || []).some((d) => d.id === careDoctor?.id)} />
                <CareTeamPerson person={careNurse} photo={CARE_PHOTO.nurse} role="Điều dưỡng điều phối" prefix="ĐD." />
                <span style={{ fontSize: '12px', color: 'var(--feature-muted)', paddingTop: '10px', borderTop: '1px solid rgba(255,255,255,0.12)' }}>
                  Gọi lại trong <strong style={{ color: 'var(--feature-accent)' }}>15 phút</strong> khi chỉ số vượt ngưỡng
                </span>
                <div style={{ display: 'flex', gap: '6px', marginTop: 'auto' }}>
                  <A href={isLive ? `${WEB_ROUTES.ACCOUNT}/kham-truc-tuyen` : WEB_ROUTES.LOGIN} style={{ flex: '1', height: '34px', borderRadius: '10px', background: 'var(--feature-accent)', color: '#062033', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                    Video
                  </A>
                  <A href={isLive ? `${WEB_ROUTES.ACCOUNT}/kham-truc-tuyen` : WEB_ROUTES.LOGIN} style={{ flex: '1', height: '34px', borderRadius: '10px', background: 'var(--feature-2)', color: 'var(--feature-text)', fontSize: '12px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none' }}>
                    Chat
                  </A>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} aria-label={isLive ? 'Dữ liệu hộ gia đình của bạn' : 'Màn hình ví dụ'}>
                <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '18px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Huyết áp · {isLive ? liveCare.member : 'Mẹ'}</span>
                  <strong className="num" style={{ fontSize: '26px', letterSpacing: '-0.6px', color: bpHigh ? 'var(--danger)' : 'var(--ok)' }}>{bp}</strong>
                  <svg width="100%" height="36" viewBox="0 0 200 36" preserveAspectRatio="none" aria-hidden="true">
                    <polyline points={sparkPoints(isLive ? liveCare.bpSeries : null)} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
                    <line x1="0" y1="16" x2="200" y2="16" stroke="var(--danger)" strokeDasharray="4 4" strokeWidth="1.5" />
                  </svg>
                </div>
                <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '18px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="pill" size={18} />
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', flex: '1' }}>
                    <strong style={{ fontSize: '13px' }}>{isLive ? liveCare.medName || 'Không có đơn thuốc' : 'Amlodipin 5mg'}</strong>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{isLive ? liveCare.medSub : '08:00 · Mẹ'}</span>
                  </span>
                  {(isLive ? liveCare.medBadge : 'Đã uống') && <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--ok)' }}>{isLive ? liveCare.medBadge : 'Đã uống'}</span>}
                </div>
              </div>
            </div>
          </div>
          {PILLARS.map(([l, en, title, text]) => (
            <div key={l} style={{ gridColumn: 'span 3', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', padding: '24px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: '20px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{l}</span>
                <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--muted)' }}>{en}</span>
              </div>
              <h3 style={{ margin: '0', fontSize: '20px', letterSpacing: '-0.3px', fontWeight: '700' }}>{title}</h3>
              <p style={{ margin: '0', fontSize: '14px', lineHeight: '1.6', color: 'var(--muted)' }}>{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bác sĩ gia đình */}
      <section id="bac-si" style={SECTION}>
        <SectionHead eyebrow="Bác sĩ gia đình" title="Chọn người đồng hành cho cả nhà" action={<HeadLink href={WEB_ROUTES.DOCTORS}>Tất cả bác sĩ</HeadLink>} />
        <div className="bento" style={BENTO}>
          <div style={{ gridColumn: 'span 3', background: 'var(--feature)', borderRadius: '24px', padding: '28px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '20px', color: 'var(--feature-text)' }}>
            <h3 style={{ margin: '0', fontSize: '22px', letterSpacing: '-0.4px', fontWeight: '700' }}>Gắn bác sĩ gia đình trong 3 bước</h3>
            <ol style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {[
                ['Chọn bác sĩ', ' theo chi nhánh, chuyên môn, ngôn ngữ'],
                ['Thêm thành viên', ' – ông bà, bố mẹ, con nhỏ'],
                ['Chọn gói năm', ' và thanh toán trực tuyến'],
              ].map(([b, rest], i) => (
                <li key={b} style={{ display: 'flex', gap: '12px' }}>
                  <span className="num" style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'var(--feature-2)', color: 'var(--feature-accent)', fontSize: '13px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>{i + 1}</span>
                  <span style={{ fontSize: '14px', lineHeight: '1.5', color: 'var(--feature-muted)', textAlign: 'justify' }}>
                    <strong style={{ color: 'var(--feature-text)' }}>{b}</strong>
                    {rest}
                  </span>
                </li>
              ))}
            </ol>
            <A href="/kham-tai-nha#goi" style={{ marginTop: 'auto', height: '48px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              Xem gói cho gia đình
            </A>
          </div>
          {doctors === null && <p style={{ gridColumn: 'span 9', color: 'var(--muted)', alignSelf: 'center' }}>Đang tải danh sách bác sĩ…</p>}
          {doctors && doctors.length === 0 && <p style={{ gridColumn: 'span 9', color: 'var(--muted)', alignSelf: 'center' }}>Chưa có bác sĩ nào nhận đặt lịch trực tuyến.</p>}
          {doctorCards.map((d, i) => {
            const a = primaryAssignment(d);
            const line = [a?.specialtyName, a?.branchName].filter(Boolean).join(' · ');
            return (
              <div key={d.id} style={{ gridColumn: 'span 3', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', padding: '20px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <PhotoImg src={doctorArtOf(d, i)} fallback={doctorIllustration(d, i)} alt="" style={{ width: '100%', aspectRatio: '4 / 3', borderRadius: '16px', objectFit: 'cover', display: 'block' }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <strong style={{ fontSize: '16px' }}>
                    <A href={`${WEB_ROUTES.DOCTORS}/${d.id}`} style={nameLink}>
                      {doctorName(d).toUpperCase()}
                    </A>
                  </strong>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{line}</span>
                </div>
                <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {d.acceptingFamilies ? <Badge tone="ok">Đang nhận hộ mới</Badge> : <Badge tone="muted">Đã đủ danh sách</Badge>}
                  {d.acceptingFamilies ? (
                    <button type="button" onClick={() => chooseDoctor(d)} style={{ height: '44px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', border: 0, cursor: 'pointer', font: 'inherit', fontSize: '14px', fontWeight: '600' }}>
                      Chọn làm BSGĐ
                    </button>
                  ) : (
                    <A href={`${WEB_ROUTES.DOCTORS}/${d.id}`} style={{ height: '44px', borderRadius: '10px', border: '1px solid var(--line)', color: 'var(--text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      Đăng ký chờ
                    </A>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Gói thành viên */}
      <section id="goi" style={SECTION}>
        <SectionHead eyebrow="Gói thành viên theo năm" title="Một khoản phí, cả nhà an tâm" action={<HeadLink href="/kham-tai-nha#so-sanh">So sánh chi tiết</HeadLink>} />
        <div className="bento" style={BENTO}>
          {catalog.error && <p style={{ gridColumn: 'span 12', color: 'var(--danger)' }}>{catalog.error}</p>}
          {!catalog.data && !catalog.error && <p style={{ gridColumn: 'span 12', color: 'var(--muted)' }}>Đang tải các gói thành viên…</p>}
          {packages.map((p, i) => {
            const feat = i === 0 && p.isFeatured;
            return (
              <div key={p.id} style={{ gridColumn: feat ? 'span 6' : 'span 3', background: feat ? 'var(--feature)' : 'var(--surface)', color: feat ? 'var(--feature-text)' : 'var(--text)', border: feat ? 0 : '1px solid var(--line)', borderRadius: '24px', padding: '28px', boxShadow: 'var(--shadow)', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <h3 style={{ margin: '0', fontSize: '22px', letterSpacing: '-0.4px', fontWeight: '700' }}>{p.name}</h3>
                  {p.badge && <span style={{ fontSize: '12px', fontWeight: '600', background: 'var(--feature-accent)', color: '#062033', padding: '4px 10px', borderRadius: '999px', whiteSpace: 'nowrap' }}>{p.badge}</span>}
                </div>
                {p.subtitle && <span style={{ fontSize: '14px', color: feat ? 'var(--feature-muted)' : 'var(--muted)', marginTop: '-12px' }}>{p.subtitle}</span>}
                <strong className="num" style={{ fontSize: p.priceAmount != null ? '36px' : '28px', letterSpacing: p.priceAmount != null ? '-1.2px' : '-0.8px', fontWeight: '700' }}>
                  {p.priceAmount != null ? `${Number(p.priceAmount).toLocaleString('vi-VN')}đ` : 'Giá theo tư vấn'}
                  {p.priceAmount != null ? (
                    <span style={{ fontSize: '14px', fontWeight: '500', color: feat ? 'var(--feature-muted)' : 'var(--muted)', letterSpacing: '0' }}> / năm</span>
                  ) : (
                    hotline && <span style={{ display: 'block', marginTop: '4px', fontSize: '13px', fontWeight: '500', color: feat ? 'var(--feature-muted)' : 'var(--muted)', letterSpacing: '0' }}>Tổng đài {hotline}</span>
                  )}
                </strong>
                <ul style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {p.perks.map((x) => (
                    <CheckItem key={x} color={feat ? 'var(--feature-accent)' : 'var(--accent)'}>
                      {x}
                    </CheckItem>
                  ))}
                </ul>
                <A href={`/kham-tai-nha?package=${p.id}#goi`} style={feat ? { marginTop: 'auto', height: '48px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' } : { marginTop: 'auto', height: '48px', borderRadius: '12px', border: '1px solid var(--line)', color: 'var(--text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  Chọn gói
                </A>
              </div>
            );
          })}
        </div>
      </section>

      {/* Hệ thống chi nhánh */}
      <section id="chi-nhanh" style={SECTION}>
        <SectionHead
          eyebrow="Hệ thống chi nhánh"
          title={branchesLoaded && provinceCount ? `Có mặt tại ${provinceCount} tỉnh thành` : 'Có mặt tại các tỉnh thành'}
          sub="Mạng lưới phòng khám D-CARE đang mở rộng tại các tỉnh, thành phố. Đến chi nhánh nào, hồ sơ của bạn cũng đầy đủ nhờ mã định danh duy nhất toàn hệ thống."
          action={<HeadLink href={`${WEB_ROUTES.DOCTORS}#chi-nhanh`}>Xem danh sách chi nhánh</HeadLink>}
        />
        <div className="bento" style={BENTO}>
          <div style={{ gridColumn: 'span 5', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
              <strong style={{ fontSize: '18px', lineHeight: '1.35', fontWeight: '700' }}>Hệ thống phòng khám Bác sĩ gia đình</strong>
              <button type="button" onClick={locate} disabled={locStatus === 'loading'} style={{ display: 'flex', alignItems: 'center', gap: '8px', font: 'inherit', fontSize: '12px', color: 'var(--feature-muted)', background: 'none', border: 0, cursor: 'pointer', padding: 0, whiteSpace: 'nowrap' }} title="Dùng vị trí của tôi">
                <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#4FB3E8', border: '2px solid #FFFFFF' }} />
                {locStatus === 'loading' ? 'Đang xác định…' : 'Vị trí của bạn'}
              </button>
            </div>
            <div style={{ padding: '0 8px' }}>
              <VnMap branches={branches} user={loc} onSelect={(b) => navigate(`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`)} />
            </div>
          </div>
          <div style={{ gridColumn: 'span 7', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ ...CARD, gap: '2px' }}>
              <h3 style={{ margin: '0 0 6px', fontSize: '18px', fontWeight: '700' }}>Gần vị trí của bạn</h3>
              {locStatus === 'denied' && <p style={{ margin: '6px 0', fontSize: '13px', color: 'var(--muted)' }}>Chưa lấy được vị trí – hãy cho phép trình duyệt truy cập vị trí.</p>}
              {!branchesLoaded && !branchesFailed && <p style={{ margin: '6px 0', fontSize: '13px', color: 'var(--muted)' }}>Đang tải danh sách chi nhánh…</p>}
              {branchesFailed && <p style={{ margin: '6px 0', fontSize: '13px', color: 'var(--muted)' }}>Chưa tải được danh sách chi nhánh, vui lòng thử lại sau.</p>}
              {nearby.map((b) => (
                <A key={b.id} href={`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`} style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '12px 0', borderBottom: '1px solid var(--line)', textDecoration: 'none', color: 'var(--text)' }}>
                  <IconBox name="pin" icon={18} />
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', flex: '1', minWidth: '0' }}>
                    <strong style={{ fontSize: '15px' }}>{b.name}</strong>
                    <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{[branchAddress(b), b.km != null ? formatKm(b.km, b.approx) : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  <BranchStatus b={b} />
                </A>
              ))}
            </div>
            {(regions.length > 0 || unplaced.length > 0) && (
              <div style={{ ...CARD, gap: '20px' }}>
                {regions.map((r) => (
                  <div key={r.key} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <strong style={{ fontSize: '15px' }}>{r.label}</strong>
                      <span className="num" style={{ fontSize: '13px', color: 'var(--muted)' }}>
                        {r.count} chi nhánh
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {r.provinces.map((p) => (
                        <A key={p.name} href={p.branches.length === 1 ? `${WEB_ROUTES.BOOKING}?branchId=${p.branches[0].id}&step=2` : `${WEB_ROUTES.DOCTORS}#chi-nhanh`} style={{ height: '30px', padding: '0 10px', borderRadius: '8px', background: 'var(--surface-2)', color: 'var(--text)', textDecoration: 'none', fontSize: '13px', display: 'flex', alignItems: 'center' }}>
                          {p.name}
                          {p.branches.length > 1 ? ` · ${p.branches.length}` : ''}
                        </A>
                      ))}
                    </div>
                  </div>
                ))}
                {unplaced.length > 0 && <p style={{ margin: 0, fontSize: '13px', color: 'var(--muted)' }}>{unplaced.length} chi nhánh chưa cập nhật tỉnh/thành – xem trong danh sách chi nhánh.</p>}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Chuyển tuyến */}
      <section style={SECTION}>
        <SectionHead eyebrow="Mạng lưới chuyên khoa" title="Bác sĩ gia đình – “người gác cổng” của bạn" sub="Khám chuyên sâu mà không phải khám lại từ đầu: bệnh sử, xét nghiệm đi theo bạn qua mã QR bảo mật." />
        <div className="bento" style={BENTO}>
          {REFERRAL.map(([no, title, text], i) => {
            const dark = i === REFERRAL.length - 1;
            return (
              <div key={no} style={dark ? { gridColumn: 'span 3', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' } : { ...CARD, gridColumn: 'span 3', gap: '12px' }}>
                <span className="num" style={{ fontSize: '13px', fontWeight: '700', color: dark ? 'var(--feature-accent)' : 'var(--accent-ink)' }}>{no}</span>
                <strong style={{ fontSize: '17px', letterSpacing: '-0.2px' }}>{title}</strong>
                <span style={{ fontSize: '14px', lineHeight: '1.55', color: dark ? 'var(--feature-muted)' : 'var(--muted)' }}>{text}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Thư viện */}
      <section id="thu-vien" style={SECTION}>
        <SectionHead eyebrow="Thư viện sức khỏe cộng đồng" title="Hiểu để phòng bệnh sớm" action={<HeadLink href={WEB_ROUTES.LIBRARY}>Vào thư viện</HeadLink>} />
        <div className="bento" style={BENTO}>
          {homeLibrary.data && libraryCards.length === 0 && <p style={{ gridColumn: 'span 12', color: 'var(--muted)' }}>Thư viện đang cập nhật bài viết.</p>}
          {libraryCards.map((c) => (
            <button key={c.id} type="button" onClick={() => (c.reader ? setReader(c.reader) : navigate(WEB_ROUTES.LIBRARY))} style={{ ...CARD, gridColumn: 'span 4', gap: '14px', textAlign: 'left', color: 'var(--text)', font: 'inherit', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <IconBox name={c.icon} />
                <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '4px 10px', borderRadius: '999px' }}>{c.tag}</span>
              </div>
              <strong style={{ fontSize: '17px', lineHeight: '1.4', letterSpacing: '-0.2px' }}>{c.title}</strong>
              <span style={{ fontSize: '13px', color: 'var(--muted)', marginTop: 'auto' }}>{c.meta}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Tải ứng dụng */}
      <section style={{ maxWidth: '1280px', margin: '0 auto', padding: '0 24px', width: '100%', boxSizing: 'border-box' }}>
        <div className="bento" style={{ background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: '28px', padding: '40px 48px', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '40px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxWidth: '620px' }}>
              <h2 style={{ margin: '0', fontSize: '30px', lineHeight: '1.15', letterSpacing: '-0.8px', fontWeight: '700' }}>Sẵn sàng có bác sĩ riêng cho cả nhà?</h2>
              <p style={{ margin: '0', fontSize: '16px', lineHeight: '1.6', opacity: '0.85', textAlign: 'justify' }}>Bắt đầu bằng một lượt khám – hoặc chọn ngay bác sĩ gia đình và gói phù hợp.</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
              <A href={WEB_ROUTES.DOCTORS} style={{ height: '52px', padding: '0 22px', borderRadius: '12px', background: 'var(--on-accent)', color: 'var(--accent)', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                Chọn bác sĩ gia đình
              </A>
              <a href="#tai-app" onClick={(e) => (e.preventDefault(), toast('Quét mã QR bên cạnh bằng điện thoại để tải ứng dụng D-CARE.'))} style={{ height: '52px', padding: '0 22px', borderRadius: '12px', border: '1px solid currentColor', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                Tải ứng dụng D-CARE
              </a>
            </div>
          </div>
          <div id="tai-app" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '16px 20px 16px 16px', borderRadius: '20px', background: '#FFFFFF', color: '#11588B' }}>
            <img src="/website/app-qr.webp" alt="Mã QR tải ứng dụng D-CARE" width="132" height="132" style={{ display: 'block', width: '132px', height: '132px' }} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '132px' }}>
              <strong style={{ fontSize: '16px', lineHeight: '1.3' }}>Quét mã để tải app D-CARE</strong>
              <span style={{ fontSize: '13px', color: '#50637A' }}>iOS & Android</span>
            </span>
          </div>
        </div>
      </section>

      {reader && <LibraryReader item={reader} onClose={() => setReader(null)} />}
    </div>
  );
}

/** Nhãn tình trạng tiếp nhận của chi nhánh (dữ liệu trực tiếp). */
export function BranchStatus({ b }) {
  if (!b || b.liveStatus === 'UNKNOWN') return null;
  if (b.liveStatus === 'BUSY') return <Badge tone="warn" style={{ alignSelf: 'center', flex: '0 0 auto' }}>Đông · chờ ~{b.estimatedWaitMinutes} phút</Badge>;
  if (b.liveStatus === 'CLOSED') return <Badge tone="muted" style={{ alignSelf: 'center', flex: '0 0 auto' }}>Ngoài giờ · mở {String(b.openTime || '').slice(0, 5)}</Badge>;
  return <Badge tone="ok" style={{ alignSelf: 'center', flex: '0 0 auto' }}>Đang tiếp nhận</Badge>;
}
