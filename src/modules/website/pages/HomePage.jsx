import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, Check, MapPin } from 'lucide-react';
import { IconTile, Pill, SectionHead } from '../components/ui';
import { HomeScreening } from '../components/Screening';
import LibraryReader from '../components/LibraryReader';
import { TOPIC_ICON } from '../data/library';
import { readerItem, toArticle, toInfographic, toSeason } from '../libraryContent';
import { LiveStatus } from '../components/BranchLiveTable';
import { provinceKey } from '../data/regions';
import { doctorArtOf, doctorLine, primaryAssignment } from '../doctorUtils';
import { useAsync, useSiteSettings } from '../hooks';
import { QUICK_NEEDS, QUICK_TIMES } from '../data/booking';
import {
  FAMILY_DOCTOR_STEPS,
  HERO_BULLETS,
  PILLARS,
  REFERRAL_STEPS,
  WEB_ROUTES,
} from '../data/site';
import { webApi } from '../services/webApi';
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

/** Số liệu hệ thống tính từ danh sách chi nhánh thật. */
function branchStats(branches) {
  const groups = new Map();
  branches.forEach((b) => {
    const key = provinceKey(b.province);
    if (!key) return;
    if (!groups.has(key)) groups.set(key, { name: b.province, branches: [] });
    groups.get(key).branches.push(b);
  });
  const opens = branches.map((b) => toMinutes(b.openTime)).filter((x) => x != null);
  const closes = branches.map((b) => toMinutes(b.closeTime)).filter((x) => x != null);
  const hour = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : 'h'}`;
  return {
    provinces: [...groups.values()].sort((a, b) => b.branches.length - a.branches.length),
    hours: opens.length && closes.length ? `${hour(Math.min(...opens))}–${hour(Math.max(...closes))}` : null,
  };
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
      .catch(() => alive && setBranches([]));
    webApi.getNurses().then((l) => alive && setNurses(l)).catch(() => {});
    webApi
      .getPublicDoctors()
      .then((l) => alive && setDoctors(l))
      .catch(() => alive && setDoctors([]));
    return () => {
      alive = false;
    };
  }, []);
  return { branches: branches || [], branchesLoaded: branches !== null, doctors, nurses };
}

function QuickBooking({ branches }) {
  const navigate = useNavigate();
  const [needIdx, setNeedIdx] = useState(0);
  const [branchId, setBranchId] = useState('');
  const [timeKey, setTimeKey] = useState(QUICK_TIMES[0].key);

  const submit = () => {
    const need = QUICK_NEEDS[needIdx];
    const t = QUICK_TIMES.find((x) => x.key === timeKey);
    const q = new URLSearchParams({ mode: need.mode, need: need.need, date: toDateKey(addDays(new Date(), t.dayOffset)), step: '2' });
    if (branchId) q.set('branchId', branchId);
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
          <select className="w-select w-select--soft" value={branchId} onChange={(e) => setBranchId(e.target.value)}>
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

/** Minh hoạ màn hình app. Tên nhóm chăm sóc lấy từ bác sĩ, điều dưỡng thật; không hiện chỉ số hay thuốc bịa. */
function CareAppMock({ doctor, nurse }) {
  const team = [
    doctor && { key: 'd', name: doctor.fullName, role: 'Bác sĩ gia đình chính', art: doctorArtOf(doctor, 0) },
    nurse && { key: 'n', name: nurse.fullName, role: 'Điều dưỡng điều phối', art: doctorArtOf(nurse, 1) },
  ].filter(Boolean);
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
        <p>Điều dưỡng gọi lại khi chỉ số vượt ngưỡng</p>
        <div className="w-mock-team__btns">
          <span>Video</span>
          <span>Chat</span>
        </div>
      </div>
      <div className="w-mock-col">
        <div className="w-mock-card">
          <small>Huyết áp · đo tại nhà</small>
          <div className="w-mock-card__bp">Theo dõi</div>
          <svg viewBox="0 0 160 40" width="100%" height="40" aria-hidden="true">
            <line x1="0" y1="22" x2="160" y2="22" stroke="#b12418" strokeDasharray="3 3" strokeWidth="1" />
            <polyline points="0,30 30,28 60,31 90,25 120,20 160,12" fill="none" stroke="#057f71" strokeWidth="2.5" />
          </svg>
        </div>
        <div className="w-mock-card w-mock-med">
          <IconTile name="link" size="sm" />
          <span>
            <b>Nhắc uống thuốc</b>
            <small>Theo đơn của bác sĩ</small>
          </span>
          <em>Đã uống</em>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { toast } = useOutletContext();
  const navigate = useNavigate();
  const { branches, branchesLoaded, doctors, nurses } = useHomeData();
  const { provinces, hours } = useMemo(() => branchStats(branches), [branches]);
  const [reader, setReader] = useState(null);
  const hotline = useSiteSettings()?.contact?.hotline;
  const catalog = useAsync(() => webApi.getCatalog());
  const homeLibrary = useAsync(() => webApi.getContents({ home: 'true' }));
  const packages = catalog.data?.packages || [];

  const doctorCards = useMemo(
    () =>
      (doctors || []).slice(0, 3).map((d) => ({
        id: d.id,
        fullName: d.fullName,
        gender: d.gender,
        avatarUrl: d.avatarUrl,
        line: doctorLine(d),
        branchId: primaryAssignment(d)?.branchId,
        accepting: d.acceptingFamilies,
      })),
    [doctors],
  );

  const nearby = branches.slice(0, 4);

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
            đến với D-CARE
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
          <Link to={WEB_ROUTES.BRANCHES} className="w-btn w-btn--mint">
            Tìm chi nhánh gần bạn <ArrowRight size={17} />
          </Link>
        </div>
        <div className="w-hero__stat">
          <div className="w-hero__num">{branchesLoaded ? branches.length : '…'}</div>
          <div className="w-hero__stat-label">chi nhánh tại {branchesLoaded ? provinces.length : '…'} tỉnh thành</div>
          <div className="w-hero__stat-sub">Bác sĩ cho cả nhà, từ già đến trẻ</div>
        </div>
        <img className="w-hero__map" src="/website/hero-map.webp" alt="" />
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
          <QuickBooking branches={branches} />
          <div className="w-intro__tiles">
            <div className="w-art-tile">
              <img src="/website/hero-family.webp" alt="Bác sĩ gia đình cùng người cao tuổi và trẻ nhỏ" />
            </div>
            <div className="w-hours-tile">
              <IconTile name="calendar" size="sm" />
              <div>
                <b>{hours || '…'}</b>
                <p>Giờ tiếp nhận của các chi nhánh</p>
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
            <CareAppMock doctor={doctors?.[0]} nurse={nurses[0]} />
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
                <b>{d.fullName}</b>
                <small>{d.line}</small>
              </div>
              <Pill tone="green">Nhận đặt lịch</Pill>
              <button type="button" className="w-btn w-btn--primary w-btn--block" onClick={() => chooseDoctor(d)}>
                Chọn làm BSGĐ
              </button>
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
          title={branchesLoaded ? `Có mặt tại ${provinces.length} tỉnh thành` : 'Hệ thống chi nhánh D-CARE'}
          sub="Đến chi nhánh nào, hồ sơ của bạn cũng đầy đủ nhờ mã định danh duy nhất toàn hệ thống."
          action={
            <Link to={WEB_ROUTES.BRANCHES} className="w-btn w-btn--outline w-btn--sm">
              Xem {branches.length} chi nhánh <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-branches">
          <div className="w-branch-map">
            <div className="w-branch-map__num">{branchesLoaded ? branches.length : '…'}</div>
            <div className="w-branch-map__sub">Chi nhánh phòng khám Bác sĩ gia đình</div>
            <img src="/website/branch-map.webp" alt="Bản đồ hệ thống chi nhánh D-CARE" />
          </div>
          <div className="w-branch-side">
            <div className="w-card w-near">
              <h3>Chi nhánh đang hoạt động</h3>
              {!branchesLoaded && <p className="w-empty">Đang tải danh sách chi nhánh…</p>}
              {branchesLoaded && branches.length === 0 && <p className="w-empty">Chưa có chi nhánh nào đang hoạt động.</p>}
              {nearby.map((b) => (
                <Link key={b.id} to={`${WEB_ROUTES.BOOKING}?branchId=${b.id}`} className="w-near__row">
                  <span className="w-near__icon">
                    <MapPin size={17} />
                  </span>
                  <span>
                    <b>{b.name}</b>
                    <small>
                      {branchAddress(b)} · {b.openTime?.slice(0, 5)}–{b.closeTime?.slice(0, 5)}
                    </small>
                  </span>
                  <LiveStatus branch={b} />
                </Link>
              ))}
            </div>
            <div className="w-card w-regions">
              {provinces.map((r) => (
                <div key={r.name} className="w-region">
                  <div className="w-region__head">
                    <b>{r.name}</b>
                    <small>{r.branches.length} chi nhánh</small>
                  </div>
                  <div className="w-chips">
                    {r.branches.map((b) => (
                      <Link key={b.id} to={`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`} className="w-pill">
                        {b.district || b.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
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
