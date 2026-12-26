import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import BranchLiveTable from '../components/BranchLiveTable';
import { WEB_ROUTES } from '../data/site';
import { branchCoords, distanceKm, formatKm } from '../data/regions';
import { doctorArtOf, doctorIllustration, doctorLine, doctorName, doctorTags, primaryAssignment } from '../doctorUtils';
import { webApi } from '../services/webApi';
import { useAsync, useContact } from '../hooks';
import { toMinutes } from '../utils';
import { A, PhotoImg, Icon } from '../design/kit';
import { useUserLocation } from '../design/hooks';

/** Thứ trong tuần theo lịch làm việc ở backend (tên tiếng Anh). */
const WEEK = [
  ['Monday', 'T2'],
  ['Tuesday', 'T3'],
  ['Wednesday', 'T4'],
  ['Thursday', 'T5'],
  ['Friday', 'T6'],
  ['Saturday', 'T7'],
  ['Sunday', 'CN'],
];
const NOON = 12 * 60;
const AFTERNOON = 13 * 60;
const PAGE = 6;
const CATEGORY = { EXAMINATION: 'Khám bệnh', PROCEDURE: 'Thủ thuật', LAB_TEST: 'Xét nghiệm', IMAGING: 'Chẩn đoán hình ảnh' };
const NEAR = '__gps';

/** Sáng / Chiều / Cả ngày theo giờ ca; không có ca là nghỉ. */
function dayLabel(shifts) {
  if (!shifts?.length) return null;
  const start = Math.min(...shifts.map((s) => toMinutes(s.startTime) ?? 0));
  const end = Math.max(...shifts.map((s) => toMinutes(s.endTime) ?? 0));
  if (start < NOON && end > AFTERNOON) return 'Cả ngày';
  return start < NOON ? 'Sáng' : 'Chiều';
}

const LABEL = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };
const SELECT = { height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', fontSize: '14px', padding: '0 12px' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '24px', display: 'flex', flexDirection: 'column' };
const STAT = { gridColumn: 'span 2', background: 'var(--surface-2)', borderRadius: '18px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '6px' };
const tabStyle = (on) => ({
  height: '38px', padding: '0 16px', borderRadius: '10px', border: '0', font: 'inherit', fontSize: '13px', fontWeight: '700', letterSpacing: '0.3px', textTransform: 'uppercase', cursor: 'pointer',
  ...(on ? { background: 'var(--surface)', color: 'var(--accent-ink)', boxShadow: '0 1px 3px rgba(12,34,64,0.12)' } : { background: 'transparent', color: 'var(--muted)' }),
});
const chip = (on) => ({
  height: '40px', padding: '0 14px', borderRadius: '999px', font: 'inherit', fontSize: '13px', cursor: 'pointer',
  ...(on ? { background: 'var(--accent)', color: 'var(--on-accent)', border: '0', fontWeight: '600' } : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' }),
});
const itemStyle = (on) => ({
  display: 'flex', alignItems: 'center', gap: '14px', width: '100%', padding: '14px', borderRadius: '20px', font: 'inherit', color: 'var(--text)', cursor: 'pointer', textAlign: 'left',
  ...(on ? { background: 'var(--surface)', border: '2px solid var(--accent)', boxShadow: '0 0 0 4px var(--accent-soft)' } : { background: 'var(--surface)', border: '1px solid var(--line)' }),
});
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

function DoctorDetail({ doctor, index }) {
  const a = primaryAssignment(doctor);
  const own = doctorTags(doctor);
  const tags = own.length ? [...new Set([...own, ...(doctor.expertise || [])])] : [...new Set(doctor.assignments.map((x) => x.specialtyName).filter(Boolean))];
  const scheduled = WEEK.filter(([day]) => day !== 'Sunday' || doctor.weeklySchedule.some((s) => s.dayOfWeek === 'Sunday' && s.shifts.length));
  const households = doctor.familyCapacity ? `${doctor.activeHouseholds}/${doctor.familyCapacity}` : String(doctor.activeHouseholds ?? 0);
  const pkgLink = `/kham-tai-nha?doctorId=${doctor.id}${a?.branchId ? `&branchId=${a.branchId}` : ''}#goi`;
  const bookLink = `${WEB_ROUTES.BOOKING}?need=${encodeURIComponent('Khám bệnh')}&step=2&doctorId=${doctor.id}${a?.branchId ? `&branchId=${a.branchId}` : ''}`;
  const name = doctorName(doctor).toUpperCase();
  const pending = 'Đang cập nhật';

  return (
    <div className="bento" style={{ gridColumn: 'span 8', alignSelf: 'start', display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: '16px' }}>
      <div style={{ gridColumn: 'span 8', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}>
        <PhotoImg src={doctorArtOf(doctor, index)} fallback={doctorIllustration(doctor, index)} alt={`Ảnh ${name}`} width="112" height="112" style={{ width: '112px', height: '112px', borderRadius: '28px', objectFit: 'cover', display: 'block', flex: '0 0 auto' }} />
        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span style={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: '600', padding: '4px 10px', borderRadius: '999px', ...(doctor.acceptingFamilies ? { background: 'var(--feature-accent)', color: '#062033' } : { background: 'var(--feature-2)', color: 'var(--feature-muted)' }) }}>
            {doctor.acceptingFamilies ? 'Đang nhận hộ gia đình mới' : 'Đã đủ số hộ phụ trách'}
          </span>
          <h2 style={{ margin: '0', fontSize: '32px', letterSpacing: '-0.8px', fontWeight: '700' }}>
            <A href={`/bac-si/${doctor.id}`} style={{ color: 'inherit', textDecoration: 'underline', textDecorationColor: 'color-mix(in srgb, currentColor 35%, transparent)', textUnderlineOffset: '4px' }}>
              {name}
            </A>
          </h2>
          <span style={{ fontSize: '15px', color: 'var(--feature-muted)' }}>{[doctorLine(doctor), doctor.languages?.length ? doctor.languages.join(', ') : 'Tiếng Việt'].filter(Boolean).join(' · ')}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <A href={doctor.acceptingFamilies ? pkgLink : bookLink} style={{ height: '50px', padding: '0 20px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', textDecoration: 'none', fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {doctor.acceptingFamilies ? 'Chọn làm bác sĩ gia đình' : 'Đặt lịch với bác sĩ này'}
          </A>
          <A href={`/bac-si/${doctor.id}`} style={{ height: '44px', padding: '0 20px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.22)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            Xem hồ sơ đầy đủ
          </A>
        </div>
      </div>
      {[
        ['Kinh nghiệm', doctor.yearsOfExperience != null ? `${doctor.yearsOfExperience} năm` : pending],
        ['Hộ đang phụ trách', households],
        ['Bệnh nhân gắn bó', doctor.retentionPercent != null ? `${doctor.retentionPercent}%` : pending],
        ['Đánh giá 5 sao', doctor.fiveStarRate != null ? `${doctor.fiveStarRate}%` : pending],
      ].map(([l, v]) => (
        <div key={l} style={STAT}>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{l}</span>
          <strong className="num" style={{ fontSize: v === pending ? '16px' : '22px', letterSpacing: '-0.5px', color: v === pending ? 'var(--muted)' : 'var(--text)' }}>
            {v}
          </strong>
        </div>
      ))}
      <div style={{ ...CARD, gridColumn: 'span 4', gap: '10px' }}>
        <h3 style={{ margin: '0', fontSize: '17px', fontWeight: '700' }}>Giới thiệu</h3>
        <p style={{ margin: '0', fontSize: '14px', lineHeight: '1.65', color: 'var(--muted)', textAlign: 'justify' }}>{doctor.bio || 'Bác sĩ chưa cập nhật tiểu sử.'}</p>
        {tags.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: 'auto' }}>
            {tags.map((t) => (
              <span key={t} style={{ fontSize: '12px', fontWeight: '600', padding: '5px 10px', borderRadius: '8px', background: 'var(--surface-2)' }}>
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
      <div style={{ ...CARD, gridColumn: 'span 4', gap: '12px' }}>
        <h3 style={{ margin: '0', fontSize: '17px', fontWeight: '700' }}>Lịch làm việc tuần này</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
          {scheduled.map(([day, short]) => {
            const shifts = doctor.weeklySchedule.find((s) => s.dayOfWeek === day)?.shifts || [];
            const label = dayLabel(shifts);
            const title = shifts.map((s) => `${s.shiftName} ${s.startTime}–${s.endTime}${s.branchName ? ` · ${s.branchName}` : ''}`).join('\n');
            return (
              <div key={day} title={title || 'Nghỉ'} style={{ borderRadius: '12px', padding: '10px 4px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '4px', background: label ? 'var(--accent-soft)' : 'var(--surface-2)' }}>
                <strong style={{ fontSize: '13px' }}>{short}</strong>
                <span style={{ fontSize: '12px', color: label ? 'var(--accent-ink)' : 'var(--muted)' }}>{label || 'Nghỉ'}</span>
              </div>
            );
          })}
        </div>
        {!doctor.weeklySchedule.some((s) => s.shifts.length) && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Chưa có lịch làm việc cố định.</span>}
      </div>
    </div>
  );
}

/** W4.1 Tìm bác sĩ & chi nhánh. */
export default function DoctorsPage() {
  const [params, setParams] = useSearchParams();
  const contact = useContact();
  const doctorsState = useAsync(() => webApi.getPublicDoctors());
  const branchesState = useAsync(() => webApi.getPublicBranches());
  const servicesState = useAsync(() => webApi.getServices().catch(() => []));
  const { loc, status: locStatus, locate } = useUserLocation();
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState('');
  const [area, setArea] = useState(params.get('branchId') || '');
  const [specialty, setSpecialty] = useState('');
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const [group, setGroup] = useState('EXAMINATION');
  const [serviceId, setServiceId] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const doctors = doctorsState.data;
  const branches = branchesState.data;

  // Dịch vụ thật có gắn chuyên khoa → lọc bác sĩ theo chuyên khoa của dịch vụ
  const specialtyName = useMemo(() => new Map((doctors || []).flatMap((d) => d.assignments.filter((a) => a.specialtyId && a.specialtyName).map((a) => [a.specialtyId, a.specialtyName]))), [doctors]);
  const services = useMemo(() => (servicesState.data || []).filter((x) => x.isActive !== false && x.specialtyId && CATEGORY[x.category]).sort((a, b) => a.name.localeCompare(b.name, 'vi')), [servicesState.data]);
  const groups = Object.keys(CATEGORY).filter((g) => services.some((x) => x.category === g));
  const groupItems = services.filter((x) => x.category === group);
  const service = groupItems.find((x) => x.id === serviceId) || groupItems[0] || null;
  const svcSpecialty = service?.specialtyId || null;
  const svcBranchIds = new Set((doctors || []).flatMap((d) => d.assignments.filter((a) => a.specialtyId === svcSpecialty).map((a) => a.branchId)));
  const svcBranches = (branches || []).filter((b) => svcBranchIds.has(b.id));

  const specialties = useMemo(() => [...new Set((doctors || []).flatMap((d) => d.assignments.map((a) => a.specialtyName)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [doctors]);

  // Khoảng cách tới chi nhánh (khi đã cho phép định vị)
  const branchKm = useMemo(() => {
    const m = new Map();
    if (!loc) return m;
    (branches || []).forEach((b) => {
      const c = branchCoords(b);
      if (c) m.set(b.id, { km: distanceKm(loc, c), approx: c.approx });
    });
    return m;
  }, [loc, branches]);
  const doctorKm = useCallback((d) => {
    const ks = d.assignments.map((a) => branchKm.get(a.branchId)).filter(Boolean);
    return ks.length ? ks.reduce((x, y) => (x.km <= y.km ? x : y)) : null;
  }, [branchKm]);

  const branchId = area === NEAR ? '' : area;
  const filtered = (() => {
    const nq = tab === 0 ? norm(q.trim()) : '';
    const list = (doctors || []).filter(
      (d) =>
        (!nq || norm(d.fullName).includes(nq) || norm(doctorName(d)).includes(nq)) &&
        (!branchId || d.assignments.some((a) => a.branchId === branchId)) &&
        (tab === 1 ? d.assignments.some((a) => a.specialtyId && a.specialtyId === svcSpecialty) : !specialty || d.assignments.some((a) => a.specialtyName === specialty)) &&
        (tab === 0 || !acceptingOnly || d.acceptingFamilies),
    );
    return area === NEAR && loc ? [...list].sort((a, b) => (doctorKm(a)?.km ?? 1e9) - (doctorKm(b)?.km ?? 1e9)) : list;
  })();

  const selectedId = params.get('id');
  const selected = filtered.find((d) => d.id === selectedId) || filtered[0] || null;
  const selectedIndex = Math.max(0, filtered.indexOf(selected));
  const shown = filtered.slice(0, Math.max(limit, selectedIndex + 1));
  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set('id', id);
    setParams(next, { replace: true });
  };
  const pickArea = (v) => {
    setArea(v);
    setLimit(PAGE);
    if (v === NEAR && !loc) locate();
  };
  const nearest = loc && (branches || []).filter((b) => branchKm.has(b.id)).sort((a, b) => branchKm.get(a.id).km - branchKm.get(b.id).km)[0];
  const gpsLine =
    area === NEAR
      ? locStatus === 'loading'
        ? 'Đang xác định vị trí của bạn…'
        : locStatus === 'denied' || locStatus === 'unsupported'
          ? 'Chưa lấy được vị trí. Hãy cho phép định vị trong trình duyệt hoặc chọn chi nhánh trong danh sách.'
          : nearest
            ? `Đã định vị · chi nhánh gần nhất ${nearest.name} (${formatKm(branchKm.get(nearest.id).km, branchKm.get(nearest.id).approx)}). Kết quả xếp theo khoảng cách.`
            : 'Đang xếp kết quả theo khoảng cách.'
      : branchId
        ? `Đang tìm tại ${(branches || []).find((b) => b.id === branchId)?.name || 'chi nhánh đã chọn'}. Chọn "Gần tôi (GPS)" để xếp theo khoảng cách.`
        : 'Chọn "Gần tôi (GPS)" để xếp bác sĩ và chi nhánh theo khoảng cách tới bạn.';
  const branchSort = useMemo(() => (loc ? (a, b) => (branchKm.get(a.id)?.km ?? 1e9) - (branchKm.get(b.id)?.km ?? 1e9) : undefined), [loc, branchKm]);
  const kmLabel = (k) => (k ? formatKm(k.km, k.approx) : null);

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '8px' }}>
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>Tìm bác sĩ</span>
          <h1 style={{ margin: '0', fontSize: '48px', lineHeight: '1.05', letterSpacing: '-1.6px', fontWeight: '700' }}>Tìm bác sĩ & chi nhánh</h1>
        </div>

        <section id="tim-bac-si" aria-label="Tìm bác sĩ" style={{ gridColumn: 'span 12', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px', scrollMarginTop: '120px' }}>
          <div role="tablist" aria-label="Cách tìm" style={{ display: 'flex', gap: '4px', padding: '4px', borderRadius: '14px', background: 'var(--surface-2)', alignSelf: 'flex-start' }}>
            {['Tìm bác sĩ', 'Lọc theo dịch vụ'].map((t, i) => (
              <button key={t} type="button" role="tab" aria-selected={tab === i} onClick={() => (setTab(i), setLimit(PAGE))} style={tabStyle(tab === i)}>
                {t}
              </button>
            ))}
          </div>
          {tab === 0 ? (
            <>
              <div className="wrap-sm w-stack-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.3fr) minmax(0, 1.3fr)', gap: '12px', alignItems: 'end' }}>
                <label style={LABEL}>
                  <span>Tên bác sĩ</span>
                  <span style={{ height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', gap: '8px', padding: '0 12px' }}>
                    <Icon name="search" size={18} style={{ color: 'var(--muted)' }} />
                    <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} placeholder="Ví dụ: Hà, Nguyễn Minh, Khoa…" style={{ flex: '1', minWidth: '0', border: '0', background: 'transparent', color: 'var(--text)', font: 'inherit', fontSize: '14px', outline: 'none' }} />
                  </span>
                </label>
                <label style={LABEL}>
                  <span>Địa bàn</span>
                  <select value={area} onChange={(e) => pickArea(e.target.value)} style={SELECT}>
                    <option value="">Tất cả {branches ? branches.length : ''} chi nhánh</option>
                    <option value={NEAR}>Gần tôi (GPS)</option>
                    {(branches || []).map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={LABEL}>
                  <span>Chuyên khoa</span>
                  <select value={specialty} onChange={(e) => (setSpecialty(e.target.value), setLimit(PAGE))} style={SELECT}>
                    <option value="">Tất cả chuyên khoa</option>
                    {specialties.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Icon name="pin" size={15} style={{ color: 'var(--accent-ink)', flex: '0 0 auto' }} />
                {gpsLine}
              </span>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '13px', fontWeight: '600', color: 'var(--muted)', marginRight: '4px' }}>1. Nhóm dịch vụ</span>
                {groups.map((g) => (
                  <button key={g} type="button" aria-pressed={group === g} onClick={() => (setGroup(g), setServiceId(''), setArea(''), setLimit(PAGE))} style={chip(group === g)}>
                    {CATEGORY[g]}
                  </button>
                ))}
                {servicesState.data && groups.length === 0 && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Chưa có dịch vụ được công bố.</span>}
              </div>
              <div className="wrap-sm w-stack-sm" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1.2fr) auto', gap: '12px', alignItems: 'end' }}>
                <label style={LABEL}>
                  <span>2. Dịch vụ</span>
                  <select value={service?.id || ''} onChange={(e) => (setServiceId(e.target.value), setArea(''), setLimit(PAGE))} style={SELECT}>
                    {groupItems.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={LABEL}>
                  <span>3. Chuyên khoa</span>
                  <select value={svcSpecialty || ''} disabled style={{ ...SELECT, opacity: '0.8' }}>
                    <option value={svcSpecialty || ''}>{specialtyName.get(svcSpecialty) || 'Theo dịch vụ'}</option>
                  </select>
                </label>
                <label style={LABEL}>
                  <span>4. Chi nhánh · {svcBranches.length} chi nhánh có dịch vụ</span>
                  <select value={branchId} onChange={(e) => pickArea(e.target.value)} disabled={svcBranches.length < 2} style={SELECT}>
                    <option value="">Tất cả chi nhánh phù hợp</option>
                    {svcBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ height: '44px', padding: '0 14px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', whiteSpace: 'nowrap' }}>
                  <input type="checkbox" checked={acceptingOnly} onChange={(e) => setAcceptingOnly(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: 'var(--accent)' }} /> Đang nhận hộ mới
                </label>
              </div>
              {service && (
                <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)' }}>
                  {[CATEGORY[group], service.name, specialtyName.get(svcSpecialty), branchId ? (branches || []).find((b) => b.id === branchId)?.name : `${svcBranches.length} chi nhánh`, `${filtered.length} bác sĩ`].filter(Boolean).join(' → ')}.
                </span>
              )}
            </>
          )}
        </section>

        <div aria-label="Danh sách bác sĩ" style={{ gridColumn: 'span 4', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span role="status" style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)' }}>
            {doctors ? `Hiển thị ${shown.length}/${filtered.length} bác sĩ${q.trim() ? ` khớp “${q.trim()}”` : ''}` : doctorsState.error || 'Đang tải danh sách bác sĩ…'}
          </span>
          {shown.map((d, i) => {
            const on = selected?.id === d.id;
            return (
              <button key={d.id} type="button" onClick={() => select(d.id)} aria-pressed={on} style={itemStyle(on)}>
                <PhotoImg src={doctorArtOf(d, i)} fallback={doctorIllustration(d, i)} alt="" width="52" height="52" style={{ width: '52px', height: '52px', borderRadius: '16px', objectFit: 'cover', display: 'block', flex: '0 0 auto' }} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left', flex: '1', minWidth: '0' }}>
                  <strong style={{ fontSize: '15px' }}>{doctorName(d).toUpperCase()}</strong>
                  <span style={{ fontSize: '13px', lineHeight: '1.4', color: 'var(--muted)' }}>{[doctorLine(d) || 'Đang cập nhật phân công', kmLabel(doctorKm(d))].filter(Boolean).join(' · ')}</span>
                </span>
                <span aria-label={d.acceptingFamilies ? 'Đang nhận hộ mới' : 'Đã đủ số hộ'} title={d.acceptingFamilies ? 'Đang nhận hộ mới' : 'Đã đủ số hộ'} style={{ width: '10px', height: '10px', borderRadius: '50%', flex: '0 0 auto', background: d.acceptingFamilies ? 'var(--ok)' : 'var(--muted)' }} />
              </button>
            );
          })}
          {filtered.length > shown.length && (
            <button type="button" onClick={() => setLimit((l) => l + PAGE)} style={{ height: '44px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--accent-ink)', font: 'inherit', fontSize: '14px', fontWeight: '600', cursor: 'pointer' }}>
              Xem thêm {Math.min(PAGE, filtered.length - shown.length)} bác sĩ
            </button>
          )}
          {doctors && filtered.length === 0 && <span style={{ fontSize: '14px', lineHeight: '1.5', border: '1px dashed var(--line)', borderRadius: '16px', padding: '16px' }}>Không có bác sĩ phù hợp bộ lọc. Thử bỏ bớt điều kiện hoặc gọi tổng đài để được tư vấn.</span>}
          <div style={{ marginTop: 'auto', background: 'var(--accent-soft)', borderRadius: '20px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <strong style={{ fontSize: '15px', color: 'var(--accent-ink)' }}>Chưa biết chọn bác sĩ nào?</strong>
            <span style={{ fontSize: '13px', lineHeight: '1.55', color: 'var(--text)', textAlign: 'justify' }}>Điều dưỡng điều phối tư vấn bác sĩ phù hợp với từng thành viên trong hộ.</span>
            {contact.hotline && (
              <a href={`tel:${contact.hotlineTel}`} style={{ alignSelf: 'flex-start', height: '40px', padding: '0 14px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Icon name="phone" size={16} /> {contact.hotline}
              </a>
            )}
          </div>
        </div>

        {selected ? <DoctorDetail doctor={selected} index={selectedIndex} /> : <div style={{ gridColumn: 'span 8' }} />}

        <BranchLiveTable branches={branches} error={branchesState.error} title={loc ? 'Chi nhánh gần bạn nhất' : 'Hệ thống chi nhánh D-CARE'} sortBy={branchSort} distanceOf={loc ? (b) => kmLabel(branchKm.get(b.id)) : undefined} />
      </div>
    </div>
  );
}
