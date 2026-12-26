import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { DAYS_AHEAD, SLOT_MINUTES } from '../data/booking';
import { doctorArtOf, doctorIllustration, doctorName, doctorPrefix, doctorTags, primaryAssignment } from '../doctorUtils';
import { webApi } from '../services/webApi';
import { useAsync, useContact } from '../hooks';
import { addDays, toDateKey, toHHMM, toMinutes, WEEKDAY_SHORT } from '../utils';
import { A, PhotoImg, Icon } from '../design/kit';
import { useSoon } from '../design/hooks';

const DOW_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DEGREE = { BS: 'Bác sĩ', ThS: 'Thạc sĩ', TS: 'Tiến sĩ', CKI: 'Chuyên khoa I', CKII: 'Chuyên khoa II', BSCKI: 'Bác sĩ chuyên khoa I', BSCKII: 'Bác sĩ chuyên khoa II', PGS: 'Phó giáo sư', GS: 'Giáo sư', BSNT: 'Bác sĩ nội trú' };
const CATEGORY = { EXAMINATION: 'Khám bệnh', PROCEDURE: 'Thủ thuật', LAB_TEST: 'Xét nghiệm', IMAGING: 'Chẩn đoán hình ảnh' };
const SERVICE_LIMIT = 8;
const PENDING = 'Đang cập nhật';

const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '24px 28px', display: 'flex', flexDirection: 'column' };
const H2 = { margin: '0', fontSize: '18px', fontWeight: '700', letterSpacing: '-0.2px' };
const STAT = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '20px', display: 'flex', flexDirection: 'column', gap: '6px' };
const ROW = { display: 'grid', gridTemplateColumns: '180px minmax(0, 1fr)', gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--line)', fontSize: '14px' };
const GHOST = { height: '46px', padding: '0 20px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.24)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' };
const sel = (on) =>
  on
    ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)', border: '1.5px solid var(--accent)', fontWeight: '600' }
    : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' };

/** Khung 30 phút trong ca làm việc của bác sĩ, giới hạn trong giờ mở cửa chi nhánh. */
function shiftSlots(shifts, branch) {
  const open = toMinutes(branch?.openTime);
  const close = toMinutes(branch?.closeTime);
  const out = new Set();
  shifts.forEach((s) => {
    const from = Math.max(toMinutes(s.startTime) ?? 0, open ?? 0);
    const to = Math.min(toMinutes(s.endTime) ?? 0, close ?? 24 * 60);
    for (let t = Math.ceil(from / SLOT_MINUTES) * SLOT_MINUTES; t + SLOT_MINUTES <= to; t += SLOT_MINUTES) out.add(toHHMM(t));
  });
  return [...out].sort();
}

function Stat({ label, value, note }) {
  const pending = value === PENDING;
  return (
    <div style={STAT}>
      <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--muted)' }}>{label}</span>
      <strong className="num" style={{ fontSize: pending ? '18px' : '28px', letterSpacing: '-0.6px', color: pending ? 'var(--muted)' : 'var(--text)' }}>
        {value}
      </strong>
      {note && <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{note}</span>}
    </div>
  );
}

/** W4.2 Thông tin bác sĩ. */
export default function DoctorDetailPage() {
  const { id } = useParams();
  const soon = useSoon();
  const contact = useContact();
  const doctorState = useAsync(() => webApi.getPublicDoctor(id), [id]);
  const doctorsState = useAsync(() => webApi.getPublicDoctors());
  const branchesState = useAsync(() => webApi.getPublicBranches());
  const servicesState = useAsync(() => webApi.getServices().catch(() => []));
  const [today] = useState(() => new Date());
  const [pick, setPick] = useState({ id, day: 0, slot: '' });
  const [busy, setBusy] = useState({});
  // Đổi bác sĩ (bấm "Bác sĩ khác") thì về ngày đầu, bỏ giờ đã chọn
  const dayIndex = pick.id === id ? pick.day : 0;
  const slotPicked = pick.id === id ? pick.slot : '';

  const doctor = doctorState.data;
  const a = primaryAssignment(doctor);
  const branch = (branchesState.data || []).find((b) => b.id === a?.branchId);
  const name = doctor ? doctorName(doctor).toUpperCase() : '';
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)), [today]);
  const dayKey = toDateKey(days[dayIndex]);

  useEffect(() => {
    if (!doctor?.id) return undefined;
    let alive = true;
    webApi
      .getDoctorBusySlots(doctor.id, dayKey, a?.branchId)
      .then((list) => alive && setBusy((b) => ({ ...b, [`${doctor.id}|${dayKey}`]: list })))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [doctor?.id, dayKey, a?.branchId]);

  useEffect(() => {
    if (name) document.title = `${name} · D-CARE`;
  }, [name]);

  if (doctorState.error) {
    return (
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '64px 24px 96px', display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'flex-start' }}>
        <h1 style={{ margin: '0', fontSize: '32px', fontWeight: '700' }}>Không tìm thấy bác sĩ</h1>
        <p style={{ margin: '0', fontSize: '15px', color: 'var(--muted)' }}>Hồ sơ có thể đã ẩn hoặc đường dẫn không đúng.</p>
        <A href={WEB_ROUTES.DOCTORS} style={{ height: '44px', padding: '0 18px', borderRadius: '12px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
          Về danh sách bác sĩ
        </A>
      </div>
    );
  }
  if (!doctor) {
    return <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '64px 24px 96px', fontSize: '15px', color: 'var(--muted)' }}>Đang tải hồ sơ bác sĩ…</div>;
  }

  const specialties = [...new Set(doctor.assignments.map((x) => x.specialtyName).filter(Boolean))];
  const spec = doctor.specialtyGroup || specialties[0] || '';
  const subs = doctorTags(doctor);
  const subsLine = subs.join(' · ') || spec || PENDING;
  const branchNames = [...new Set(doctor.assignments.map((x) => x.branchName).filter(Boolean))];
  const languages = doctor.languages?.length ? doctor.languages.join(', ') : 'Tiếng Việt';
  const prefix = doctorPrefix(doctor);
  const degreeText = prefix
    ? prefix
        .split('.')
        .map((p) => DEGREE[p] || p)
        .join(' · ')
    : 'Bác sĩ';
  const degreeLine = [degreeText, spec].filter(Boolean).join(' · ');
  const isFamily = doctor.familyCapacity != null || doctor.activeHouseholds > 0 || doctor.acceptingFamilies;
  const statusText = doctor.acceptingFamilies ? 'Đang nhận hộ gia đình mới' : isFamily ? 'Đã đủ số hộ phụ trách · nhận đăng ký chờ' : 'Đang nhận lịch mới';
  const statusOn = doctor.acceptingFamilies || !isFamily;
  const branchQ = a?.branchId ? `&branchId=${a.branchId}` : '';
  const bookBase = `${WEB_ROUTES.BOOKING}?need=${encodeURIComponent('Khám bệnh')}&step=2&doctorId=${doctor.id}${branchQ}`;
  const familyLink = `/kham-tai-nha?doctorId=${doctor.id}${branchQ}#goi`;

  // Dịch vụ thật theo chuyên khoa bác sĩ đang được phân công
  const specIds = new Set(doctor.assignments.map((x) => x.specialtyId).filter(Boolean));
  const services = (servicesState.data || []).filter((s) => s.isActive !== false && specIds.has(s.specialtyId) && CATEGORY[s.category]);
  const svc = [
    ...(doctor.acceptingFamilies ? [{ g: 'Bác sĩ gia đình', t: 'Đăng ký làm bác sĩ gia đình', href: familyLink }] : []),
    ...services.slice(0, SERVICE_LIMIT).map((s) => ({ g: CATEGORY[s.category], t: s.name, href: `${bookBase}&serviceId=${s.id}` })),
    { g: 'Khám từ xa', t: 'Tư vấn video với bác sĩ', href: '/kham-tu-xa' },
  ];

  // Lịch trống 7 ngày: theo ca làm việc tuần, trừ giờ đã có người đặt và giờ đã qua
  const shiftsOf = (d) => {
    const all = doctor.weeklySchedule?.find((w) => w.dayOfWeek === DOW_EN[d.getDay()])?.shifts || [];
    const here = all.filter((s) => s.branchName && s.branchName === a?.branchName);
    return here.length ? here : all;
  };
  const daySlots = shiftSlots(shiftsOf(days[dayIndex]), branch);
  const taken = busy[`${doctor.id}|${dayKey}`] || [];
  const now = today.getTime();
  const slots = daySlots.map((t) => ({
    t,
    off: new Date(`${dayKey}T${t}:00`).getTime() < now || taken.some((b) => t >= String(b.startTime).slice(0, 5) && t < String(b.endTime).slice(0, 5)),
  }));
  const freeCount = slots.filter((s) => !s.off).length;
  const chosen = slots.find((s) => s.t === slotPicked && !s.off)?.t || '';
  const slotLine = chosen
    ? `Đã chọn ${WEEKDAY_SHORT[days[dayIndex].getDay()]} ${dayKey.slice(8)}/${dayKey.slice(5, 7)} · ${chosen}`
    : daySlots.length
      ? 'Chọn khung giờ để đặt lịch nhanh'
      : 'Bác sĩ không có ca làm việc ngày này. Chọn ngày khác.';
  const continueHref = `${bookBase}&date=${dayKey}${chosen ? `&after=${chosen}` : ''}`;

  const households = doctor.familyCapacity ? `${doctor.activeHouseholds ?? 0}/${doctor.familyCapacity}` : String(doctor.activeHouseholds ?? 0);
  const colleagues = (doctorsState.data || []).filter((d) => d.id !== doctor.id && d.assignments.some((x) => x.branchId === a?.branchId)).slice(0, 4);

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '28px 24px 96px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <nav aria-label="Đường dẫn" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '14px', color: 'var(--muted)' }}>
        <A href="/" style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Trang chủ
        </A>
        <span>›</span>
        <A href={WEB_ROUTES.DOCTORS} style={{ color: 'var(--muted)', textDecoration: 'none' }}>
          Tìm bác sĩ
        </A>
        <span>›</span>
        <span style={{ color: 'var(--text)', fontWeight: '600' }}>{name}</span>
      </nav>

      <section aria-label="Thông tin chính" style={{ background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '28px', padding: '32px', display: 'flex', flexWrap: 'wrap', gap: '28px', alignItems: 'center' }}>
        <PhotoImg src={doctorArtOf(doctor)} fallback={doctorIllustration(doctor)} alt={`Ảnh ${name}`} width="148" height="148" style={{ width: '148px', height: '148px', borderRadius: '36px', objectFit: 'cover', display: 'block', flex: '0 0 auto', background: 'var(--surface-2)' }} />
        <div style={{ flex: '1 1 380px', display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '0' }}>
          <span style={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: '600', padding: '4px 10px', borderRadius: '999px', ...(statusOn ? { background: 'var(--feature-accent)', color: '#062033' } : { background: 'var(--feature-2)', color: 'var(--feature-muted)' }) }}>{statusText}</span>
          <h1 style={{ margin: '0', fontSize: '40px', lineHeight: '1.08', letterSpacing: '-1.2px', fontWeight: '700' }}>{name}</h1>
          <span style={{ fontSize: '16px', color: 'var(--feature-muted)' }}>{degreeLine}</span>
          <span style={{ fontSize: '15px', color: 'var(--feature-text)' }}>{subsLine}</span>
          <span style={{ fontSize: '14px', color: 'var(--feature-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Icon name="pin" size={16} />
            {[branchNames.join(', ') || PENDING, languages].join(' · ')}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', minWidth: '240px' }}>
          <A href={doctor.acceptingFamilies ? familyLink : bookBase} style={{ height: '52px', padding: '0 20px', borderRadius: '14px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {doctor.acceptingFamilies ? 'Chọn làm bác sĩ gia đình' : 'Đặt lịch với bác sĩ này'}
          </A>
          <a href="#lich-trong" style={GHOST}>
            Xem lịch trống
          </a>
          <A href="/kham-tu-xa" style={GHOST}>
            Tư vấn từ xa
          </A>
        </div>
      </section>

      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '16px' }}>
        <Stat label="Kinh nghiệm" value={doctor.yearsOfExperience != null ? `${doctor.yearsOfExperience} năm` : PENDING} />
        <Stat label="Lượt khám" value={doctor.completedVisits != null ? Number(doctor.completedVisits).toLocaleString('vi-VN') : PENDING} note="Từ khi tham gia D-CARE" />
        <Stat label="Đánh giá 5 sao" value={doctor.fiveStarRate != null ? `${doctor.fiveStarRate}%` : PENDING} note={doctor.fiveStarRate != null ? 'Trên các lượt đã đánh giá' : 'Chưa có đánh giá công khai'} />
        {isFamily ? <Stat label="Hộ đang phụ trách" value={households} /> : <Stat label="Khách quay lại" value={doctor.retentionPercent != null ? `${doctor.retentionPercent}%` : PENDING} />}
      </div>

      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px', alignItems: 'start' }}>
        <div style={{ gridColumn: 'span 8', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '0' }}>
          <section aria-label="Chuyên môn" style={{ ...CARD, gap: '4px' }}>
            <h2 style={{ ...H2, marginBottom: '8px' }}>Chuyên môn & chứng chỉ</h2>
            {[
              ['Học hàm, học vị', degreeText],
              ['Chuyên khoa', specialties.join(', ') || spec || PENDING],
              ['Chuyên khoa sâu', subsLine],
              ['Nơi làm việc', branchNames.join(', ') || PENDING],
              ['Chứng chỉ hành nghề', 'Đã xác minh bởi D-CARE · số CCHN cung cấp khi khám'],
              ['Giới thiệu', doctor.bio || 'Bác sĩ chưa cập nhật tiểu sử.'],
              ['Ngôn ngữ', languages],
            ].map(([k, v]) => (
              <div key={k} className="w-dd-row" style={ROW}>
                <span style={{ color: 'var(--muted)' }}>{k}</span>
                <strong style={{ fontWeight: '600', lineHeight: '1.55' }}>{v}</strong>
              </div>
            ))}
          </section>

          <section aria-label="Dịch vụ" style={{ ...CARD, gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
              <h2 style={H2}>Đăng ký dịch vụ</h2>
              <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{svc.length} dịch vụ</span>
            </div>
            <div className="w-dd-svc" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
              {svc.map((s) => (
                <div key={s.t} style={{ border: '1px solid var(--line)', borderRadius: '16px', padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--accent-ink)' }}>{s.g}</span>
                    <strong style={{ fontSize: '14px' }}>{s.t}</strong>
                  </span>
                  <A href={s.href} style={{ height: '36px', padding: '0 12px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>
                    Đăng ký
                  </A>
                </div>
              ))}
            </div>
            {services.length > SERVICE_LIMIT && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Còn {services.length - SERVICE_LIMIT} dịch vụ khác, chọn khi đặt lịch.</span>}
          </section>

          <section id="lich-trong" aria-label="Lịch trống" style={{ ...CARD, gap: '14px', scrollMarginTop: '120px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
              <h2 style={H2}>Lịch trống 7 ngày tới</h2>
              <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{freeCount} khung giờ trống</span>
            </div>
            <div className="w-dd-days" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '8px' }}>
              {days.map((d, i) => (
                <button key={toDateKey(d)} type="button" onClick={() => setPick({ id, day: i, slot: '' })} aria-pressed={i === dayIndex} style={{ height: '60px', borderRadius: '14px', font: 'inherit', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px', ...sel(i === dayIndex) }}>
                  <span style={{ fontSize: '12px' }}>{WEEKDAY_SHORT[d.getDay()]}</span>
                  <strong className="num" style={{ fontSize: '18px' }}>
                    {String(d.getDate()).padStart(2, '0')}
                  </strong>
                </button>
              ))}
            </div>
            {slots.length > 0 && (
              <div className="w-dd-slots" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: '8px' }}>
                {slots.map((s) => (
                  <button
                    key={s.t}
                    type="button"
                    onClick={() => !s.off && setPick({ id, day: dayIndex, slot: s.t })}
                    aria-pressed={chosen === s.t}
                    disabled={s.off}
                    style={{
                      height: '40px',
                      borderRadius: '10px',
                      font: 'inherit',
                      fontSize: '14px',
                      ...(s.off ? { background: 'var(--surface-2)', color: 'var(--muted)', border: '1px solid var(--line)', textDecoration: 'line-through', opacity: '0.6', cursor: 'not-allowed' } : { cursor: 'pointer', ...sel(chosen === s.t) }),
                    }}
                  >
                    {s.t}
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <span style={{ fontSize: '14px', color: 'var(--muted)' }}>{slotLine}</span>
              <A href={continueHref} style={{ height: '44px', padding: '0 18px', borderRadius: '12px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}>
                Tiếp tục đặt lịch
              </A>
            </div>
          </section>

          <section aria-label="Đánh giá" style={{ ...CARD, gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
              <h2 style={H2}>Đánh giá từ khách hàng</h2>
              <button type="button" onClick={soon} style={{ border: '0', background: 'transparent', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer', padding: '0' }}>
                Viết đánh giá
              </button>
            </div>
            <div className="w-dd-review" style={{ display: 'grid', gridTemplateColumns: '220px minmax(0, 1fr)', gap: '24px', alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <strong className="num" style={{ fontSize: '48px', letterSpacing: '-1.5px', lineHeight: '1', color: doctor.fiveStarRate != null ? 'var(--text)' : 'var(--muted)' }}>
                  {doctor.fiveStarRate != null ? `${doctor.fiveStarRate}%` : '—'}
                  <span style={{ fontSize: '20px', color: 'var(--muted)' }}>{doctor.fiveStarRate != null ? ' 5★' : '/5'}</span>
                </strong>
                <span aria-hidden="true" style={{ color: doctor.fiveStarRate != null ? '#E0A100' : 'var(--line)', fontSize: '18px', letterSpacing: '2px' }}>
                  ★★★★★
                </span>
                <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{doctor.fiveStarRate != null ? 'Tỷ lệ lượt đánh giá 5 sao' : 'Chưa có đánh giá'}</span>
              </div>
              <div style={{ border: '1px dashed var(--line)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <strong style={{ fontSize: '14px' }}>Chưa có nhận xét công khai</strong>
                <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)', textAlign: 'justify' }}>Nhận xét chỉ hiển thị khi khách hàng đã khám với bác sĩ và nội dung đã qua kiểm duyệt của D-CARE.</span>
              </div>
            </div>
          </section>
        </div>

        <aside style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '0' }}>
          <section aria-label="Đồng nghiệp cùng chi nhánh" style={{ ...CARD, padding: '22px', gap: '10px' }}>
            <h2 style={{ ...H2, fontSize: '16px' }}>Bác sĩ khác tại {a?.branchName || 'D-CARE'}</h2>
            {colleagues.map((c, i) => (
              <A key={c.id} href={`/bac-si/${c.id}`} style={{ display: 'flex', gap: '12px', alignItems: 'center', padding: '10px', borderRadius: '14px', border: '1px solid var(--line)', textDecoration: 'none', color: 'var(--text)' }}>
                <PhotoImg src={doctorArtOf(c, i + 1)} fallback={doctorIllustration(c, i + 1)} alt="" width="44" height="44" style={{ width: '44px', height: '44px', borderRadius: '12px', objectFit: 'cover', display: 'block', flex: '0 0 auto' }} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' }}>
                  <strong style={{ fontSize: '13px' }}>{doctorName(c).toUpperCase()}</strong>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{[c.specialtyGroup || primaryAssignment(c)?.specialtyName || 'Bác sĩ', a?.branchName].filter(Boolean).join(' · ')}</span>
                </span>
              </A>
            ))}
            {doctorsState.data && colleagues.length === 0 && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Chưa có bác sĩ khác tại chi nhánh này.</span>}
            <A href={WEB_ROUTES.DOCTORS} style={{ fontSize: '14px', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'none' }}>
              Xem tất cả bác sĩ →
            </A>
          </section>
          <section style={{ background: 'var(--accent-soft)', borderRadius: '24px', padding: '22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <strong style={{ fontSize: '15px', color: 'var(--accent-ink)' }}>Về số liệu trên trang</strong>
            <span style={{ fontSize: '13px', lineHeight: '1.55', color: 'var(--text)', textAlign: 'justify' }}>Kinh nghiệm, lượt khám và đánh giá lấy từ hồ sơ nhân viên y tế và hệ thống đặt lịch D-CARE. Lịch trống cập nhật theo ca làm việc và lịch đã đặt.</span>
            {contact.hotline && (
              <a href={`tel:${contact.hotlineTel}`} style={{ alignSelf: 'flex-start', height: '40px', padding: '0 14px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="phone" size={16} /> {contact.hotline}
              </a>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
