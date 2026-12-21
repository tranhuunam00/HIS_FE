import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, Check, LocateFixed, MapPin, Pause, Play } from 'lucide-react';
import { IconTile, Pill, SectionHead } from '../components/ui';
import { HomeScreening } from '../components/Screening';
import LibraryReader from '../components/LibraryReader';
import { TOPIC_ICON } from '../data/library';
import { readerItem, toArticle, toInfographic, toSeason } from '../libraryContent';
import { LiveStatus } from '../components/BranchLiveTable';
import { REGIONS, branchCoords, branchRegion, distanceKm, formatKm, provinceInfo } from '../data/regions';
import VietnamMap from '../components/VietnamMap';
import { doctorArtOf, doctorLine, doctorName, doctorTags, primaryAssignment, profileScore } from '../doctorUtils';
import { useAsync, useSiteSettings } from '../hooks';
import { QUICK_NEEDS, QUICK_TIMES } from '../data/booking';
import {
  FAMILY_DOCTOR_STEPS,
  HERO_BULLETS,
  PILLARS,
  REFERRAL_STEPS,
  WEB_ROUTES,
} from '../data/site';
import { webApi, getWebSession, onWebSessionChange } from '../services/webApi';
import { addDays, branchAddress, toDateKey, toMinutes } from '../utils';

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
  return { id: c.id, tag: a.topic, icon: TOPIC_ICON[a.topic] || 'book', title: a.title, meta: readerItem('article', a).meta, reader: readerItem('article', a) };
}

/** "07–21h", "07:30–21h" */
const hourRange = (open, close) => {
  const h = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''}`;
  return `${h(open)}–${h(close)}h`;
};

/** Số liệu hệ thống tính từ danh sách chi nhánh thật. */
function branchStats(branches) {
  const provinces = new Set(branches.map((b) => provinceInfo(b.province)?.name).filter(Boolean));
  // Miền → tỉnh → chi nhánh (thiết kế: "Miền Bắc · 15 chi nhánh" + chip tỉnh)
  const regions = REGIONS.map((r) => {
    const list = branches.filter((b) => branchRegion(b) === r.key);
    const byProvince = new Map();
    list.forEach((b) => {
      const name = provinceInfo(b.province)?.name || b.province;
      if (!byProvince.has(name)) byProvince.set(name, []);
      byProvince.get(name).push(b);
    });
    return { ...r, count: list.length, provinces: [...byProvince.entries()].map(([name, items]) => ({ name, branches: items })) };
  }).filter((r) => r.count > 0);
  // Giờ mở cửa: khung giờ nhiều chi nhánh dùng nhất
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
  return {
    provinceCount: provinces.size,
    regions,
    unplaced: branches.filter((b) => !branchRegion(b)),
    hours: top ? hourRange(open, close) : null,
    sameHours: freq.size === 1,
  };
}

/** Vị trí người dùng (chỉ hỏi khi bấm "Tìm chi nhánh gần bạn"). */
function useUserLocation() {
  const [state, setState] = useState({ loc: null, status: 'idle' });
  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ loc: null, status: 'unsupported' });
      return;
    }
    setState((s) => ({ ...s, status: 'loading' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({ loc: { lat: pos.coords.latitude, lng: pos.coords.longitude }, status: 'ok' }),
      () => setState({ loc: null, status: 'denied' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }, []);
  return { ...state, locate };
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
  // branches === false: tải lỗi → ẩn số liệu thay vì hiện "0 chi nhánh"
  return { branches: branches || [], branchesLoaded: Array.isArray(branches), branchesFailed: branches === false, doctors, nurses };
}

const NEAREST = 'nearest';

function QuickBooking({ branches, nearestId, locate, locStatus }) {
  const navigate = useNavigate();
  const [needIdx, setNeedIdx] = useState(0);
  const [branchId, setBranchId] = useState(NEAREST);
  const [timeKey, setTimeKey] = useState(QUICK_TIMES[0].key);

  const submit = () => {
    const need = QUICK_NEEDS[needIdx];
    const t = QUICK_TIMES.find((x) => x.key === timeKey);
    const q = new URLSearchParams({ mode: need.mode, need: need.need, date: toDateKey(addDays(new Date(), t.dayOffset)), step: '2' });
    // "Gần nhất (GPS)": chi nhánh gần vị trí người dùng; chưa có vị trí thì chọn ở bước sau
    const chosen = branchId === NEAREST ? nearestId : branchId;
    if (chosen) q.set('branchId', chosen);
    if (t.after) q.set('after', t.after);
    if (t.before) q.set('before', t.before);
    navigate(`${WEB_ROUTES.BOOKING}?${q}`);
  };

  return (
    <div className="w-card w-quick">
      <div className="w-quick__head">
        <h3>Đặt lịch nhanh</h3>
        <Pill tone="mint">Không cần tài khoản</Pill>
      </div>
      <div className="w-quick__label">Bạn cần</div>
      <div className="w-quick__needs">
        {QUICK_NEEDS.map((n, i) => (
          <button key={n.label} type="button" className={`w-option${i === needIdx ? ' is-active' : ''}`} onClick={() => setNeedIdx(i)}>
            {n.label}
          </button>
        ))}
      </div>
      <div className="w-quick__row">
        <label className="w-field">
          <span>Chi nhánh</span>
          <select
            className="w-select w-select--soft"
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              if (e.target.value === NEAREST && locStatus === 'idle') locate();
            }}
          >
            <option value={NEAREST}>Gần nhất (GPS)</option>
            <option value="">Chọn ở bước sau</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="w-field">
          <span>Thời gian</span>
          <select className="w-select w-select--soft" value={timeKey} onChange={(e) => setTimeKey(e.target.value)}>
            {QUICK_TIMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" className="w-btn w-btn--primary w-btn--block" onClick={submit}>
        Xem lịch trống <ArrowRight size={17} />
      </button>
    </div>
  );
}

/** Bỏ danh xưng ghi kèm trong họ tên ("BS. ", "ĐD. ") để tự gắn lại cho đồng nhất. */
const bareName = (n) => String(n || '').replace(/^([\p{L}]+\.)+\s*/u, '');

/** Chuyển mảng chỉ số huyết áp tâm thu thành tọa độ polyline trong viewBox="0 0 160 40". */
function toSparkPoints(sysList) {
  if (!sysList.length) return '';
  if (sysList.length === 1) return '0,22 160,22';
  const min = Math.min(...sysList, 90);
  const max = Math.max(...sysList, 170);
  const span = Math.max(20, max - min);
  return sysList
    .map((v, idx) => {
      const x = Math.round((idx / (sysList.length - 1)) * 160);
      const y = Math.round(34 - ((v - min) / span) * 26);
      return `${x},${Math.max(4, Math.min(36, y))}`;
    })
    .join(' ');
}

/**
 * Minh hoạ màn hình app (PDF trang 2). Khi người bệnh đã đăng nhập Website, tự động hiển thị
 * dữ liệu thật của hộ gia đình (BS/ĐD phụ trách, huyết áp mới nhất, nhắc thuốc hôm nay);
 * khi chưa đăng nhập, giữ màn hình mẫu như thiết kế (ghi rõ "Ví dụ").
 */
function CareAppMock({ doctor, nurse, liveCare, onAction }) {
  const effectiveDoctor = liveCare?.doctor || doctor;
  const effectiveNurse = liveCare?.nurse || nurse;
  const team = [
    effectiveDoctor && {
      key: 'd',
      name: effectiveDoctor.fullName ? `BS. ${bareName(effectiveDoctor.fullName)}` : doctorName(effectiveDoctor),
      role: 'Bác sĩ gia đình chính',
      art: effectiveDoctor.avatarUrl || doctorArtOf(effectiveDoctor, 0),
    },
    effectiveNurse && {
      key: 'n',
      name: `ĐD. ${bareName(effectiveNurse.fullName)}`,
      role: 'Điều dưỡng điều phối',
      art: effectiveNurse.avatarUrl || doctorArtOf(effectiveNurse, 1),
    },
  ].filter(Boolean);

  const isLive = Boolean(liveCare);
  const bpLabel = isLive ? `Huyết áp · ${liveCare.memberName}` : 'Huyết áp · Mẹ';
  const bpValue = isLive ? (liveCare.bloodPressure || '--/--') : '165/100';
  const points = isLive ? toSparkPoints(liveCare.bpSeries) : '0,30 25,32 50,29 75,31 100,27 125,18 160,14';
  const medName = isLive ? (liveCare.medName || 'Không có đơn thuốc') : 'Amlodipin 5mg';
  const medSub = isLive ? liveCare.medSub : '08:00 · Mẹ';
  const medBadge = isLive ? liveCare.medBadge : 'Đã uống';

  return (
    <div className="w-care__mock">
      <div className="w-mock-team">
        <span className="w-mock-team__eyebrow">NHÓM CHĂM SÓC</span>
        {team.map((m) => (
          <div key={m.key} className="w-mock-person">
            <img src={m.art} alt="" />
            <span>
              <b>{m.name.toUpperCase()}</b>
              <small>{m.role}</small>
            </span>
          </div>
        ))}
        <p>
          Gọi lại trong <b>15 phút</b> khi chỉ số vượt ngưỡng
        </p>
        <div className="w-mock-team__btns">
          <span role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => onAction?.(isLive)}>Video</span>
          <span role="button" tabIndex={0} style={{ cursor: 'pointer' }} onClick={() => onAction?.(isLive)}>Chat</span>
        </div>
      </div>
      <div className="w-mock-col" aria-label={isLive ? 'Dữ liệu hộ gia đình của bạn' : 'Màn hình ví dụ'}>
        <div className="w-mock-card">
          <small>{bpLabel}{!isLive ? ' (Ví dụ)' : ''}</small>
          <div className="w-mock-card__bp" style={isLive && liveCare.bpNormal ? { color: 'var(--teal)' } : undefined}>
            {bpValue}
          </div>
          {points ? (
            <svg viewBox="0 0 160 40" width="100%" height="40" aria-hidden="true">
              <line x1="0" y1="26" x2="160" y2="26" stroke="#d64545" strokeDasharray="4 3" strokeWidth="1.2" />
              <polyline points={points} fill="none" stroke="#057f71" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
          ) : (
            <small style={{ display: 'block', marginTop: 8 }}>Chưa có chuỗi đo huyết áp gần đây</small>
          )}
        </div>
        <div className="w-mock-card w-mock-med">
          <IconTile name="link" size="sm" />
          <span>
            <b>{medName}</b>
            <small>{medSub}</small>
          </span>
          {medBadge && <em>{medBadge}</em>}
        </div>
      </div>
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
  const [mapPaused, setMapPaused] = useState(false);
  const hotline = useSiteSettings()?.contact?.hotline;
  const catalog = useAsync(() => webApi.getCatalog());
  const homeLibrary = useAsync(() => webApi.getContents({ home: 'true' }));
  const packages = catalog.data?.packages || [];
  const [liveCare, setLiveCare] = useState(null);

  useEffect(() => {
    let active = true;
    const loadLiveCare = async () => {
      const sess = getWebSession();
      if (!sess?.token) {
        if (active) setLiveCare(null);
        return;
      }
      try {
        const [patients, hh] = await Promise.all([
          webApi.getMyPatients().catch(() => []),
          webApi.getMyHousehold().catch(() => null),
        ]);
        const target = patients?.[0];
        if (!target || !active) return;
        const today = toDateKey();
        const [vitals, visits, intakes] = await Promise.all([
          webApi.getHomeVitals(target.id, 30).catch(() => []),
          webApi.getVisits(target.id).catch(() => []),
          webApi.getIntakes(target.id, today, today).catch(() => []),
        ]);
        if (!active) return;

        // Tổng hợp huyết áp mới nhất từ chỉ số đo tại nhà hoặc lượt khám
        const bpVitals = (vitals || [])
          .filter((v) => v.type === 'BLOOD_PRESSURE' && v.systolic && v.diastolic)
          .sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt));
        const bpVisit = (visits || []).find((v) => v.bloodPressure);
        const latestBpVital = bpVitals[0];
        let bloodPressure = null;
        let bpNormal = true;
        if (latestBpVital && (!bpVisit || new Date(latestBpVital.measuredAt) >= new Date(bpVisit.createdAt))) {
          bloodPressure = `${latestBpVital.systolic}/${latestBpVital.diastolic}`;
          bpNormal = latestBpVital.systolic < 140 && latestBpVital.diastolic < 90;
        } else if (bpVisit?.bloodPressure) {
          bloodPressure = bpVisit.bloodPressure;
          const [sys, dia] = String(bpVisit.bloodPressure).split('/').map(Number);
          bpNormal = (!sys || sys < 140) && (!dia || dia < 90);
        }
        const bpSeries = [...bpVitals].reverse().slice(-7).map((v) => Number(v.systolic));

        // Tổng hợp đơn thuốc / lần uống gần nhất (hỗ trợ cả dạng mảng item phẳng từ /visits và dạng nested p.items)
        const flatRx = (visits || []).flatMap((v) =>
          (v.prescriptions || []).flatMap((p) => (Array.isArray(p?.items) ? p.items : [p])),
        );
        const latestRxItem = flatRx[0];
        const latestIntake = intakes?.[0];
        const medName = latestIntake?.medicationName || latestRxItem?.medicationName || latestRxItem?.name || null;
        const medBadge = latestIntake ? 'Đã uống' : latestRxItem ? 'Cần uống' : null;
        const memberShort = String(target.fullName || '').trim().split(/\s+/).pop() || 'Bạn';

        setLiveCare({
          memberName: memberShort,
          doctor: hh?.primaryDoctor || (visits || []).find((v) => v.currentDoctor)?.currentDoctor || null,
          nurse: hh?.primaryNurse || (visits || []).find((v) => v.currentNurse)?.currentNurse || null,
          bloodPressure,
          bpNormal,
          bpSeries,
          medName,
          medSub: medName ? `${latestIntake?.slot === 'MORNING' ? 'Sáng' : 'Hôm nay'} · ${memberShort}` : `Hồ sơ ${memberShort}`,
          medBadge,
        });
      } catch {
        if (active) setLiveCare(null);
      }
    };
    loadLiveCare();
    return onWebSessionChange(loadLiveCare);
  }, []);

  const doctorCards = useMemo(
    () =>
      [...(doctors || [])]
        // Bác sĩ có ảnh, giới thiệu, chuyên khoa đã duyệt lên trước
        .sort((a, b) => profileScore(b) - profileScore(a))
        .slice(0, 3)
        .map((d) => ({
          id: d.id,
          name: doctorName(d),
          gender: d.gender,
          avatarUrl: d.avatarUrl,
          line: doctorLine(d),
          tags: doctorTags(d).slice(0, 2),
          branchId: primaryAssignment(d)?.branchId,
          accepting: d.acceptingFamilies,
        })),
    [doctors],
  );

  // Gần vị trí của bạn: sắp theo khoảng cách khi có vị trí; chưa có thì giữ thứ tự hệ thống
  // Nhóm chăm sóc minh hoạ: người có hồ sơ công khai đầy đủ nhất
  const careDoctor = useMemo(() => [...(doctors || [])].sort((a, b) => profileScore(b) - profileScore(a))[0], [doctors]);
  const careNurse = useMemo(() => {
    // Hồ sơ đầy đủ trước; ngang nhau thì ưu tiên người có danh xưng nghề nghiệp ("ĐD. ...")
    const score = (n) => profileScore(n) + (bareName(n.fullName) !== n.fullName ? 0.5 : 0);
    return [...nurses].sort((a, b) => score(b) - score(a))[0];
  }, [nurses]);

  const nearby = useMemo(() => {
    const withKm = branches.map((b) => {
      const c = branchCoords(b);
      return { ...b, km: loc && c ? distanceKm(loc, c) : null, approx: c?.approx };
    });
    if (loc) withKm.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    return withKm.slice(0, 3);
  }, [branches, loc]);

  const findNearest = () => {
    locate();
    document.getElementById('chi-nhanh')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const chooseDoctor = (d) => {
    const q = new URLSearchParams({ need: 'Khám bệnh', step: '2' });
    q.set('doctorId', d.id);
    if (d.branchId) q.set('branchId', d.branchId);
    navigate(`${WEB_ROUTES.BOOKING}?${q}`);
  };

  return (
    <div className="w-container">
      {/* Banner chào mừng */}
      <section className="w-hero">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <span className="w-hero__hello">Xin chào!</span>
          <h1>
            Chào mừng bạn
            <br />
            đến với <span className="w-nowrap">D-CARE</span>
          </h1>
          <p className="w-hero__sub">
            Hệ thống phòng khám Bác sĩ gia đình tại Việt Nam
            <br />
            <b>
              <em>D</em>octor for <em>C</em>hildren, <em>A</em>dults, <em>R</em>etirees and <em>E</em>veryone
            </b>
            <br />
            Bác sĩ cho cả nhà, từ già đến trẻ.
          </p>
          <button type="button" className="w-btn w-btn--mint" onClick={findNearest}>
            Tìm chi nhánh gần bạn <ArrowRight size={17} />
          </button>
        </div>
        <div className="w-hero__stat" hidden={branchesFailed}>
          <div className="w-hero__num">{branchesLoaded ? branches.length : '…'}</div>
          <div className="w-hero__stat-label">chi nhánh tại {branchesLoaded ? provinceCount : '…'} tỉnh thành</div>
          <div className="w-hero__stat-sub">Bác sĩ cho cả nhà, từ già đến trẻ</div>
        </div>
        <VietnamMap variant="hero" branches={branches} className={`w-hero__map${mapPaused ? ' is-paused' : ''}`} />
        <button type="button" className="w-hero__pause" onClick={() => setMapPaused((p) => !p)} aria-label={mapPaused ? 'Chạy hiệu ứng bản đồ' : 'Dừng hiệu ứng bản đồ'}>
          {mapPaused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </section>

      {/* Giới thiệu + đặt lịch nhanh */}
      <section className="w-intro">
        <div className="w-intro__main">
          <span className="w-intro__tag">Hệ thống phòng khám Bác sĩ gia đình</span>
          <h2>
            An tâm
            <br />
            từng nhịp sống
          </h2>
          <p className="w-intro__lead">Một bác sĩ gia đình đồng hành cùng cả nhà – từ ông bà đến con nhỏ, từ lúc khỏe đến lúc ốm.</p>
          <div className="w-intro__actions">
            <Link to={WEB_ROUTES.DOCTORS} className="w-btn w-btn--mint">
              Chọn bác sĩ gia đình cho cả nhà <ArrowRight size={17} />
            </Link>
            <Link to={`${WEB_ROUTES.BOOKING}?need=Khám bệnh`} className="w-btn w-btn--outline-light">
              Đặt lịch khám lần đầu
            </Link>
          </div>
          <div className="w-intro__bullets">
            {HERO_BULLETS.map((b) => (
              <span key={b}>
                <Check size={16} /> {b}
              </span>
            ))}
          </div>
        </div>
        <div className="w-intro__side">
          <QuickBooking branches={branches} nearestId={loc ? nearby[0]?.id : null} locate={locate} locStatus={locStatus} />
          <div className="w-intro__tiles">
            <div className="w-art-tile">
              <img src="/website/hero-family.webp" alt="Bác sĩ gia đình cùng người cao tuổi và trẻ nhỏ" />
            </div>
            <div className="w-hours-tile">
              <IconTile name="calendar" size="sm" />
              <div>
                <b>{hours || '…'}</b>
                <p>{sameHours ? 'Mở cửa mỗi ngày tại mọi chi nhánh' : 'Giờ mở cửa phổ biến tại các chi nhánh'}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Tự sàng lọc */}
      <section className="w-section" id="tu-sang-loc">
        <HomeScreening />
      </section>

      {/* 4 trụ cột C.A.R.E */}
      <section className="w-section">
        <SectionHead eyebrow="4 trụ cột C.A.R.E" title="Một bác sĩ cho cả nhà, đồng hành suốt đời" sub="Mô hình bác sĩ gia đình của D-CARE dựa trên 4 trụ cột – cũng là 4 chữ cái trong logo." />
        <div className="w-care">
          <div className="w-care__app">
            <h3>Cả nhà trên một ứng dụng</h3>
            <p>Đổi thành viên 1 chạm, nhắc uống thuốc – tái khám – tiêm chủng, chỉ số vượt ngưỡng được báo ngay cho điều dưỡng.</p>
            <CareAppMock
              doctor={careDoctor}
              nurse={careNurse}
              liveCare={liveCare}
              onAction={(isLive) => navigate(isLive ? WEB_ROUTES.ACCOUNT : WEB_ROUTES.LOGIN)}
            />
          </div>
          {PILLARS.map((p) => (
            <div key={p.letter} className="w-card w-pillar">
              <div className="w-pillar__top">
                <span className="w-pillar__letter">{p.letter}</span>
                <span className="w-pillar__en">{p.en}</span>
              </div>
              <h3>{p.title}</h3>
              <p>{p.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Bác sĩ gia đình */}
      <section className="w-section" id="bac-si">
        <SectionHead
          eyebrow="Bác sĩ gia đình"
          title="Chọn người đồng hành cho cả nhà"
          action={
            <Link to={WEB_ROUTES.DOCTORS} className="w-btn w-btn--outline w-btn--sm">
              Tất cả bác sĩ <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-doctors">
          <div className="w-steps-card">
            <h3>Gắn bác sĩ gia đình trong 3 bước</h3>
            <ol>
              {FAMILY_DOCTOR_STEPS.map((s, i) => (
                <li key={s.strong}>
                  <span>{i + 1}</span>
                  <span>
                    <b>{s.strong}</b>
                    {s.rest}
                  </span>
                </li>
              ))}
            </ol>
            <Link to={WEB_ROUTES.PACKAGES} className="w-btn w-btn--mint w-btn--block">
              Xem gói cho gia đình
            </Link>
          </div>
          {doctors === null && <p className="w-empty">Đang tải danh sách bác sĩ…</p>}
          {doctors && doctors.length === 0 && <p className="w-empty">Chưa có bác sĩ nào nhận đặt lịch trực tuyến.</p>}
          {doctorCards.map((d, i) => (
            <div key={d.id} className="w-card w-doctor">
              <div className="w-doctor__art">
                <img src={doctorArtOf(d, i)} alt="" />
              </div>
              <div>
                <b>{d.name}</b>
                <small>{d.line}</small>
              </div>
              {d.tags.length > 0 && (
                <div className="w-doctor__tags">
                  {d.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
              )}
              {d.accepting ? <Pill tone="green">Đang nhận hộ mới</Pill> : <Pill tone="grey">Đã đủ danh sách</Pill>}
              {d.accepting ? (
                <button type="button" className="w-btn w-btn--primary w-btn--block" onClick={() => chooseDoctor(d)}>
                  Chọn làm BSGĐ
                </button>
              ) : (
                <Link to={`${WEB_ROUTES.DOCTORS}?id=${d.id}`} className="w-btn w-btn--outline w-btn--block">
                  Đăng ký chờ
                </Link>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Gói thành viên */}
      <section className="w-section" id="goi">
        <SectionHead
          eyebrow="Gói thành viên theo năm"
          title="Một khoản phí, cả nhà an tâm"
          action={
            <Link to={WEB_ROUTES.PACKAGES} className="w-btn w-btn--outline w-btn--sm">
              So sánh chi tiết <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-packages">
          {catalog.error && <p className="w-error">{catalog.error}</p>}
          {!catalog.data && !catalog.error && <p className="w-empty">Đang tải các gói thành viên…</p>}
          {packages.map((p) => (
            <div key={p.id} className={`w-card w-package${p.isFeatured ? ' w-package--featured' : ''}`}>
              <div className="w-package__head">
                <div>
                  <h3>{p.name}</h3>
                  {p.subtitle && <p className="w-package__sub">{p.subtitle}</p>}
                </div>
                {p.badge && <Pill tone="mint-solid">{p.badge}</Pill>}
              </div>
              {p.priceAmount != null ? (
                <div className="w-package__price">
                  {Number(p.priceAmount).toLocaleString('vi-VN')}đ<small>/năm</small>
                </div>
              ) : (
                <div className="w-package__price w-package__price--ask">
                  Giá theo tư vấn
                  {hotline && <small>Tổng đài {hotline}</small>}
                </div>
              )}
              <ul>
                {p.perks.map((x) => (
                  <li key={x}>
                    <Check size={16} /> {x}
                  </li>
                ))}
              </ul>
              <Link to={`${WEB_ROUTES.PACKAGES}?package=${p.id}`} className={`w-btn w-btn--block ${p.isFeatured ? 'w-btn--mint' : 'w-btn--outline'}`}>
                Chọn gói
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Chi nhánh */}
      <section className="w-section" id="chi-nhanh">
        <SectionHead
          eyebrow="Hệ thống chi nhánh"
          title={branchesLoaded ? `Có mặt tại ${provinceCount} tỉnh thành` : 'Hệ thống chi nhánh D-CARE'}
          sub="Mỗi tỉnh, thành phố một phòng khám D-CARE. Đến chi nhánh nào, hồ sơ của bạn cũng đầy đủ nhờ mã định danh duy nhất toàn hệ thống."
          action={
            <Link to={WEB_ROUTES.BRANCHES} className="w-btn w-btn--outline w-btn--sm">
              {branchesLoaded ? `Xem bảng ${branches.length} chi nhánh` : 'Xem bảng chi nhánh'} <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-branches">
          <div className="w-branch-map">
            <div className="w-branch-map__head">
              <div>
                {!branchesFailed && <div className="w-branch-map__num">{branchesLoaded ? branches.length : '…'}</div>}
                <div className="w-branch-map__sub">Hệ thống phòng khám Bác sĩ gia đình</div>
              </div>
              <span className="w-branch-map__legend">
                <i /> Vị trí của bạn
              </span>
            </div>
            <VietnamMap branches={branches} user={loc} onSelect={(b) => navigate(`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`)} />
          </div>
          <div className="w-branch-side">
            <div className="w-card w-near">
              <div className="w-near__head">
                <h3>Gần vị trí của bạn</h3>
                {locStatus !== 'ok' && (
                  <button type="button" className="w-link-btn" onClick={locate} disabled={locStatus === 'loading'}>
                    <LocateFixed size={15} /> {locStatus === 'loading' ? 'Đang xác định…' : 'Dùng vị trí của tôi'}
                  </button>
                )}
              </div>
              {locStatus === 'denied' && <p className="w-empty">Chưa lấy được vị trí – hãy cho phép trình duyệt truy cập vị trí.</p>}
              {!branchesLoaded && !branchesFailed && <p className="w-empty">Đang tải danh sách chi nhánh…</p>}
              {branchesFailed && <p className="w-empty">Chưa tải được danh sách chi nhánh, vui lòng thử lại sau.</p>}
              {branchesLoaded && branches.length === 0 && <p className="w-empty">Chưa có chi nhánh nào đang hoạt động.</p>}
              {nearby.map((b) => (
                <Link key={b.id} to={`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`} className="w-near__row">
                  <span className="w-near__icon">
                    <MapPin size={17} />
                  </span>
                  <span>
                    <b>{b.name}</b>
                    <small>{[branchAddress(b), b.km != null ? formatKm(b.km, b.approx) : `${b.openTime?.slice(0, 5)}–${b.closeTime?.slice(0, 5)}`].filter(Boolean).join(' · ')}</small>
                  </span>
                  <LiveStatus branch={b} />
                </Link>
              ))}
            </div>
            <div className="w-card w-regions" hidden={!regions.length && !unplaced.length}>
              {regions.map((r) => (
                <div key={r.key} className="w-region">
                  <div className="w-region__head">
                    <b>{r.label}</b>
                    <small>{r.count} chi nhánh</small>
                  </div>
                  <div className="w-chips">
                    {r.provinces.map((p) =>
                      p.branches.length === 1 ? (
                        <Link key={p.name} to={`${WEB_ROUTES.BOOKING}?branchId=${p.branches[0].id}&step=2`} className="w-pill">
                          {p.name}
                        </Link>
                      ) : (
                        <Link key={p.name} to={WEB_ROUTES.BRANCHES} className="w-pill">
                          {p.name} · {p.branches.length}
                        </Link>
                      ),
                    )}
                  </div>
                </div>
              ))}
              {unplaced.length > 0 && <p className="w-empty">{unplaced.length} chi nhánh chưa cập nhật tỉnh/thành – xem trong bảng chi nhánh.</p>}
            </div>
          </div>
        </div>
      </section>

      {/* Chuyển tuyến */}
      <section className="w-section">
        <SectionHead eyebrow="Mạng lưới chuyên khoa" title="Bác sĩ gia đình – “người gác cổng” của bạn" sub="Khám chuyên sâu mà không phải khám lại từ đầu: bệnh sử, xét nghiệm đi theo bạn qua mã QR bảo mật." />
        <div className="w-referral">
          {REFERRAL_STEPS.map((s) => (
            <div key={s.no} className={`w-card w-ref-step${s.dark ? ' w-ref-step--dark' : ''}`}>
              <span>{s.no}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Thư viện */}
      <section className="w-section">
        <SectionHead
          eyebrow="Thư viện sức khỏe cộng đồng"
          title="Hiểu để phòng bệnh sớm"
          action={
            <Link to={WEB_ROUTES.LIBRARY} className="w-btn w-btn--outline w-btn--sm">
              Vào thư viện <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-lib-cards">
          {(homeLibrary.data || []).map(homeCard).map((c) => (
            <button key={c.id} type="button" className="w-card w-lib-card" onClick={() => (c.reader ? setReader(c.reader) : navigate(WEB_ROUTES.LIBRARY))}>
              <span className="w-lib-card__top">
                <IconTile name={c.icon} size="sm" />
                <Pill tone="mint">{c.tag}</Pill>
              </span>
              <h3>{c.title}</h3>
              <small>{c.meta}</small>
            </button>
          ))}
        </div>
      </section>

      {/* Tải app */}
      <section className="w-cta">
        <div>
          <h2>Sẵn sàng có bác sĩ riêng cho cả nhà?</h2>
          <p>Bắt đầu bằng một lượt khám – hoặc chọn ngay bác sĩ gia đình và gói phù hợp.</p>
          <div className="w-cta__actions">
            <Link to={WEB_ROUTES.DOCTORS} className="w-btn w-btn--white">
              Chọn bác sĩ gia đình
            </Link>
            <a href="#tai-app" className="w-btn w-btn--outline-light" onClick={(e) => (e.preventDefault(), toast('Quét mã QR bên phải bằng điện thoại để tải app D-CARE.'))}>
              Tải ứng dụng D-CARE
            </a>
          </div>
        </div>
        <div className="w-cta__qr" id="tai-app">
          <img src="/website/app-qr.webp" alt="Mã QR tải ứng dụng D-CARE" />
          <div>
            <b>
              Quét mã để tải
              <br />
              app D-CARE
            </b>
            <small>iOS & Android</small>
          </div>
        </div>
      </section>

      {reader && <LibraryReader item={reader} onClose={() => setReader(null)} />}
    </div>
  );
}
