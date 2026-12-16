import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ArrowRight, Check, MapPin } from 'lucide-react';
import { IconTile, Pill, SectionHead } from '../components/ui';
import { HomeScreening } from '../components/Screening';
import LibraryReader from '../components/LibraryReader';
import { HOME_LIBRARY } from '../data/library';
import { QUICK_NEEDS, QUICK_TIMES } from '../data/booking';
import {
  CONTACT,
  DOCTOR_ART,
  FAMILY_DOCTOR_STEPS,
  HERO_BULLETS,
  PACKAGES,
  PILLARS,
  REFERRAL_STEPS,
  REGIONS,
  SAMPLE_DOCTORS,
  TOTAL_PROVINCES,
  WEB_ROUTES,
} from '../data/site';
import { webApi } from '../services/webApi';
import { addDays, branchAddress, toDateKey, toMinutes } from '../utils';

/** Ảnh minh họa theo giới tính, xoay vòng để các thẻ không trùng nhau. */
const doctorArt = (doctor, i) => {
  const list = DOCTOR_ART[doctor.gender] || [...DOCTOR_ART.FEMALE, ...DOCTOR_ART.MALE];
  return list[i % list.length];
};

/** Chi nhánh đang trong giờ tiếp nhận không. */
const openNow = (b) => {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const o = toMinutes(b.openTime);
  const c = toMinutes(b.closeTime);
  return o != null && c != null && mins >= o && mins < c;
};

function useHomeData() {
  const [branches, setBranches] = useState([]);
  const [doctors, setDoctors] = useState(null);
  const [specialties, setSpecialties] = useState([]);
  useEffect(() => {
    let alive = true;
    webApi.getBranches().then((l) => alive && setBranches(l)).catch(() => {});
    webApi.getSpecialties().then((l) => alive && setSpecialties(l)).catch(() => {});
    webApi
      .getDoctors()
      .then((l) => alive && setDoctors(l))
      .catch(() => alive && setDoctors([]));
    return () => {
      alive = false;
    };
  }, []);
  return { branches, doctors, specialties };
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
            <option value="">Gần nhất (GPS)</option>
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

function CareAppMock() {
  return (
    <div className="w-care__mock">
      <div className="w-mock-team">
        <span className="w-mock-team__eyebrow">NHÓM CHĂM SÓC</span>
        <div className="w-mock-person">
          <img src="/website/doctor-3.webp" alt="" />
          <span>
            <b>BS. LÊ THỊ MAI</b>
            <small>Bác sĩ gia đình chính</small>
          </span>
        </div>
        <div className="w-mock-person">
          <img src="/website/doctor-1.webp" alt="" />
          <span>
            <b>ĐD. PHẠM THỊ HOA</b>
            <small>Điều dưỡng điều phối</small>
          </span>
        </div>
        <p>
          Gọi lại trong <b>15 phút</b> khi chỉ số vượt ngưỡng
        </p>
        <div className="w-mock-team__btns">
          <span>Video</span>
          <span>Chat</span>
        </div>
      </div>
      <div className="w-mock-col">
        <div className="w-mock-card">
          <small>Huyết áp · Mẹ</small>
          <div className="w-mock-card__bp">165/100</div>
          <svg viewBox="0 0 160 40" width="100%" height="40" aria-hidden="true">
            <line x1="0" y1="22" x2="160" y2="22" stroke="#b12418" strokeDasharray="3 3" strokeWidth="1" />
            <polyline points="0,30 30,28 60,31 90,25 120,20 160,12" fill="none" stroke="#057f71" strokeWidth="2.5" />
          </svg>
        </div>
        <div className="w-mock-card w-mock-med">
          <IconTile name="link" size="sm" />
          <span>
            <b>Amlodipin 5mg</b>
            <small>08:00 · Mẹ</small>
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
  const { branches, doctors, specialties } = useHomeData();
  const [reader, setReader] = useState(null);

  const doctorCards = useMemo(() => {
    if (!doctors || !doctors.length) return SAMPLE_DOCTORS;
    const branchName = (id) => branches.find((b) => b.id === id)?.name;
    const specName = (id) => specialties.find((s) => s.id === id)?.name;
    return doctors.slice(0, 3).map((d) => {
      const a = (d.assignments || []).find((x) => x.isPrimary) || d.assignments?.[0];
      const line = [specName(a?.specialtyId) || 'Y học gia đình', branchName(a?.branchId)].filter(Boolean).join(' · ');
      return { id: d.id, fullName: d.fullName, gender: d.gender, line, open: true, branchId: a?.branchId, real: true };
    });
  }, [doctors, branches, specialties]);

  const nearby = branches.slice(0, 3);

  const chooseDoctor = (d) => {
    const q = new URLSearchParams({ need: 'Khám bệnh', step: '2' });
    if (d.real) q.set('doctorId', d.id);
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
          <div className="w-hero__num">{branches.length > 0 ? branches.length : 23}</div>
          <div className="w-hero__stat-label">chi nhánh tại {TOTAL_PROVINCES} tỉnh thành</div>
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
                <b>07–21h</b>
                <p>Mở cửa mỗi ngày tại mọi chi nhánh</p>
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
            <CareAppMock />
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
          {doctorCards.map((d, i) => (
            <div key={d.id} className="w-card w-doctor">
              <div className="w-doctor__art">
                <img src={doctorArt(d, i)} alt="" />
              </div>
              <div>
                <b>{d.fullName}</b>
                <small>{d.line}</small>
              </div>
              <Pill tone={d.open ? 'green' : 'grey'}>{d.open ? 'Đang nhận hộ mới' : 'Đã đủ danh sách'}</Pill>
              {d.open ? (
                <button type="button" className="w-btn w-btn--primary w-btn--block" onClick={() => chooseDoctor(d)}>
                  Chọn làm BSGĐ
                </button>
              ) : (
                <button type="button" className="w-btn w-btn--outline w-btn--block" onClick={() => toast(`Đã ghi nhận. Tổng đài ${CONTACT.hotline} sẽ gọi khi bác sĩ nhận thêm hộ.`)}>
                  Đăng ký chờ
                </button>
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
          {PACKAGES.map((p) => (
            <div key={p.key} className={`w-card w-package${p.featured ? ' w-package--featured' : ''}`}>
              <div className="w-package__head">
                <div>
                  <h3>{p.name}</h3>
                  <p className="w-package__sub">{p.sub}</p>
                </div>
                {p.badge && <Pill tone="mint-solid">{p.badge}</Pill>}
              </div>
              <div className="w-package__price">
                {p.price}
                <small>/ năm</small>
              </div>
              <ul>
                {p.perks.map((x) => (
                  <li key={x}>
                    <Check size={16} /> {x}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className={`w-btn w-btn--block ${p.featured ? 'w-btn--mint' : 'w-btn--outline'}`}
                onClick={() => toast(`Gói “${p.name}” đang mở đăng ký tại chi nhánh. Gọi ${CONTACT.hotline} để được tư vấn.`)}
              >
                Chọn gói
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Chi nhánh */}
      <section className="w-section" id="chi-nhanh">
        <SectionHead
          eyebrow="Hệ thống chi nhánh"
          title={`Có mặt tại ${TOTAL_PROVINCES} tỉnh thành`}
          sub="Mỗi tỉnh, thành phố một phòng khám D-CARE. Đến chi nhánh nào, hồ sơ của bạn cũng đầy đủ nhờ mã định danh duy nhất toàn hệ thống."
          action={
            <Link to={WEB_ROUTES.BRANCHES} className="w-btn w-btn--outline w-btn--sm">
              Xem bảng {TOTAL_PROVINCES} chi nhánh <ArrowRight size={15} />
            </Link>
          }
        />
        <div className="w-branches">
          <div className="w-branch-map">
            <div className="w-branch-map__num">{TOTAL_PROVINCES}</div>
            <div className="w-branch-map__sub">Hệ thống phòng khám Bác sĩ gia đình</div>
            <span className="w-branch-map__you">Vị trí của bạn</span>
            <img src="/website/branch-map.webp" alt="Bản đồ hệ thống chi nhánh D-CARE" />
          </div>
          <div className="w-branch-side">
            <div className="w-card w-near">
              <h3>Gần vị trí của bạn</h3>
              {nearby.length === 0 && <p style={{ color: 'var(--text-2)', padding: '12px 0' }}>Đang tải danh sách chi nhánh…</p>}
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
                  {openNow(b) ? <Pill tone="green">Đang tiếp nhận</Pill> : <Pill tone="amber">Ngoài giờ · mở {b.openTime?.slice(0, 5)}</Pill>}
                </Link>
              ))}
            </div>
            <div className="w-card w-regions">
              {REGIONS.map((r) => (
                <div key={r.name} className="w-region">
                  <div className="w-region__head">
                    <b>{r.name}</b>
                    <small>{r.provinces.length} chi nhánh</small>
                  </div>
                  <div className="w-chips">
                    {r.provinces.map((p) => (
                      <span key={p} className="w-pill">
                        {p}
                      </span>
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
          {HOME_LIBRARY.map((c) => (
            <button key={c.id} type="button" className="w-card w-lib-card" onClick={() => setReader({ kind: c.kind, id: c.id })}>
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

      {reader && <LibraryReader kind={reader.kind} id={reader.id} onClose={() => setReader(null)} />}
    </div>
  );
}
