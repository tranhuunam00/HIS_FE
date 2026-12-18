import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { Eyebrow, Pill } from '../components/ui';
import BranchLiveTable from '../components/BranchLiveTable';
import { WEB_ROUTES } from '../data/site';
import { doctorArtOf, doctorLine, doctorName, doctorTags, primaryAssignment } from '../doctorUtils';
import { webApi } from '../services/webApi';
import { useAsync, useSiteSettings } from '../hooks';
import { toMinutes } from '../utils';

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

/** Sáng / Chiều / Cả ngày theo giờ ca; không có ca là nghỉ. */
function dayLabel(shifts) {
  if (!shifts?.length) return null;
  const start = Math.min(...shifts.map((s) => toMinutes(s.startTime) ?? 0));
  const end = Math.max(...shifts.map((s) => toMinutes(s.endTime) ?? 0));
  if (start < NOON && end > AFTERNOON) return 'Cả ngày';
  return start < NOON ? 'Sáng' : 'Chiều';
}

function Stat({ label, value, hint }) {
  return (
    <div className="w-stat">
      <small>{label}</small>
      <b>{value}</b>
      {hint && <em>{hint}</em>}
    </div>
  );
}

function DoctorDetail({ doctor, index }) {
  const a = primaryAssignment(doctor);
  const own = doctorTags(doctor);
  const tags = own.length ? [...new Set([...own, ...(doctor.expertise || [])])] : [...new Set(doctor.assignments.map((x) => x.specialtyName).filter(Boolean))];
  const scheduled = WEEK.filter(([day]) => day !== 'Sunday' || doctor.weeklySchedule.some((s) => s.dayOfWeek === 'Sunday' && s.shifts.length));
  const households = doctor.familyCapacity ? `${doctor.activeHouseholds}/${doctor.familyCapacity}` : String(doctor.activeHouseholds);
  const pkgLink = `${WEB_ROUTES.PACKAGES}?doctorId=${doctor.id}${a?.branchId ? `&branchId=${a.branchId}` : ''}`;
  const bookLink = `${WEB_ROUTES.BOOKING}?need=${encodeURIComponent('Khám bệnh')}&step=2&doctorId=${doctor.id}${a?.branchId ? `&branchId=${a.branchId}` : ''}`;

  return (
    <div className="w-doc-detail">
      <div className="w-doc-hero">
        <div className="w-doc-hero__art">
          <img src={doctorArtOf(doctor, index)} alt="" />
        </div>
        <div className="w-doc-hero__main">
          {doctor.acceptingFamilies ? <Pill tone="mint-solid">Đang nhận hộ gia đình mới</Pill> : <Pill tone="grey">Đã đủ số hộ phụ trách</Pill>}
          <h2>{doctorName(doctor).toUpperCase()}</h2>
          <p>{[doctorLine(doctor), doctor.languages?.join(', ')].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="w-doc-hero__actions">
          {doctor.acceptingFamilies && (
            <Link to={pkgLink} className="w-btn w-btn--mint">
              Chọn làm bác sĩ gia đình
            </Link>
          )}
          <Link to={bookLink} className="w-btn w-btn--outline-light">
            Đặt lịch khám thử
          </Link>
        </div>
      </div>

      <div className="w-stats">
        <Stat label="Kinh nghiệm" value={doctor.yearsOfExperience != null ? `${doctor.yearsOfExperience} năm` : 'Đang cập nhật'} />
        <Stat label="Hộ đang phụ trách" value={households} />
        <Stat label="Bệnh nhân gắn bó" value={doctor.retentionPercent != null ? `${doctor.retentionPercent}%` : 'Đang cập nhật'} hint="Khám từ 2 lần trở lên" />
        <Stat label="Đánh giá 5 sao" value={doctor.fiveStarRate != null ? `${doctor.fiveStarRate}%` : 'Đang cập nhật'} />
      </div>

      <div className="w-doc-cards">
        <div className="w-card w-doc-about">
          <h3>Giới thiệu</h3>
          <p>{doctor.bio || 'Bác sĩ chưa cập nhật tiểu sử.'}</p>
          {tags.length > 0 && (
            <div className="w-chips">
              {tags.map((t) => (
                <Pill key={t} tone="mint">
                  {t}
                </Pill>
              ))}
            </div>
          )}
        </div>
        <div className="w-card w-doc-week">
          <h3>Lịch làm việc tuần này</h3>
          <div className="w-week">
            {scheduled.map(([day, short]) => {
              const shifts = doctor.weeklySchedule.find((s) => s.dayOfWeek === day)?.shifts || [];
              const label = dayLabel(shifts);
              const title = shifts.map((s) => `${s.shiftName} ${s.startTime}–${s.endTime}${s.branchName ? ` · ${s.branchName}` : ''}`).join('\n');
              return (
                <div key={day} className={`w-week__day${label ? '' : ' is-off'}`} title={title || 'Nghỉ'}>
                  <b>{short}</b>
                  <small>{label || 'Nghỉ'}</small>
                </div>
              );
            })}
          </div>
          {!doctor.weeklySchedule.some((s) => s.shifts.length) && <p className="w-empty">Chưa có lịch làm việc cố định.</p>}
        </div>
      </div>
    </div>
  );
}

/** PDF trang 8: chọn bác sĩ gia đình + bảng chi nhánh theo thời gian thực. */
export default function DoctorsPage() {
  const [params, setParams] = useSearchParams();
  const settings = useSiteSettings();
  const doctorsState = useAsync(() => webApi.getPublicDoctors());
  const branchesState = useAsync(() => webApi.getPublicBranches());
  const [branchId, setBranchId] = useState(params.get('branchId') || '');
  const [specialty, setSpecialty] = useState('');
  const [acceptingOnly, setAcceptingOnly] = useState(false);
  const doctors = doctorsState.data;
  const hotline = settings?.contact?.hotline;

  const specialties = useMemo(
    () => [...new Set((doctors || []).flatMap((d) => d.assignments.map((a) => a.specialtyName)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')),
    [doctors],
  );

  const filtered = useMemo(
    () =>
      (doctors || []).filter(
        (d) =>
          (!branchId || d.assignments.some((a) => a.branchId === branchId)) &&
          (!specialty || d.assignments.some((a) => a.specialtyName === specialty)) &&
          (!acceptingOnly || d.acceptingFamilies),
      ),
    [doctors, branchId, specialty, acceptingOnly],
  );

  const selectedId = params.get('id');
  const selected = filtered.find((d) => d.id === selectedId) || filtered[0] || null;
  const selectedIndex = Math.max(0, filtered.indexOf(selected));
  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set('id', id);
    setParams(next, { replace: true });
  };

  return (
    <div className="w-container">
      <section className="w-page-head">
        <Eyebrow>Bác sĩ gia đình</Eyebrow>
        <h1>Chọn bác sĩ đồng hành cho cả nhà</h1>
      </section>

      <div className="w-filters">
        <select className="w-select" value={branchId} onChange={(e) => setBranchId(e.target.value)} aria-label="Chi nhánh">
          <option value="">Tất cả {branchesState.data ? branchesState.data.length : ''} chi nhánh</option>
          {(branchesState.data || []).map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select className="w-select" value={specialty} onChange={(e) => setSpecialty(e.target.value)} aria-label="Chuyên khoa">
          <option value="">Mọi chuyên khoa</option>
          {specialties.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <label className="w-check">
          <input type="checkbox" checked={acceptingOnly} onChange={(e) => setAcceptingOnly(e.target.checked)} />
          Đang nhận hộ mới
        </label>
      </div>

      <div className="w-doc-layout">
        <aside className="w-doc-list">
          {doctorsState.error && <p className="w-error">{doctorsState.error}</p>}
          {!doctors && !doctorsState.error && <p className="w-empty">Đang tải danh sách bác sĩ…</p>}
          {doctors && filtered.length === 0 && <p className="w-empty">Không có bác sĩ phù hợp bộ lọc.</p>}
          {filtered.map((d, i) => (
            <button key={d.id} type="button" className={`w-card w-doc-item${selected?.id === d.id ? ' is-active' : ''}`} onClick={() => select(d.id)}>
              <span className="w-doc-item__art">
                <img src={doctorArtOf(d, i)} alt="" />
              </span>
              <span className="w-doc-item__text">
                <b>{doctorName(d).toUpperCase()}</b>
                <small>{doctorLine(d) || 'Đang cập nhật phân công'}</small>
              </span>
              <i className={`w-dot${d.acceptingFamilies ? ' is-on' : ''}`} title={d.acceptingFamilies ? 'Đang nhận hộ mới' : 'Đã đủ số hộ'} />
            </button>
          ))}
          <div className="w-help-card">
            <h3>Chưa biết chọn bác sĩ nào?</h3>
            <p>Điều dưỡng điều phối tư vấn bác sĩ phù hợp với từng thành viên trong hộ.</p>
            {hotline && (
              <a href={`tel:${hotline.replace(/\s/g, '')}`} className="w-btn w-btn--primary w-btn--sm">
                <Phone size={15} /> {hotline}
              </a>
            )}
          </div>
        </aside>
        {selected ? <DoctorDetail doctor={selected} index={selectedIndex} /> : <div />}
      </div>

      <BranchLiveTable branches={branchesState.data} error={branchesState.error} />
    </div>
  );
}
