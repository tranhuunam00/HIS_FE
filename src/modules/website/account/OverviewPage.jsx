import { useEffect, useState } from 'react';
import { A, Icon } from '../design/kit';
import { webApi } from '../services/webApi';
import { DOCTOR_ART } from '../data/site';
import { AccountHead, MemberAvatar } from './AccountShell';
import {
  CARD, H2, LINK, ageAt, apptAt, dayMonth, doctorOf, headlineMetric, healthFlag, hhmm, isOpenReferral, nextAppointment, pillStyle, useAccount, vaccinePlan, visitSort, weekday,
} from './accountData';

const TILE = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '18px', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', gap: '10px' };
const TILE_ICON = { width: '40px', height: '40px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' };

const staffPhoto = (s, fallback) => s?.avatarUrl || fallback;

/** Thành viên ngắn gọn: tên cuối (vd "Lan") để ghép câu. */
const shortName = (p) => String(p?.fullName || '').trim().split(/\s+/).pop() || '';

function RecentActivity({ patientId }) {
  const [items, setItems] = useState(null);
  useEffect(() => {
    if (!patientId) return undefined;
    let alive = true;
    webApi
      .getActivity(patientId)
      .then((list) => alive && setItems(Array.isArray(list) ? list : []))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [patientId]);
  if (!items) return <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Đang tải…</span>;
  if (!items.length) return <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Chưa có hoạt động nào.</span>;
  return (
    <ol style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {items.slice(0, 5).map((i) => (
        <li key={i.id} style={{ display: 'flex', gap: '10px', fontSize: '13px', lineHeight: '1.5' }}>
          <span className="num" style={{ color: 'var(--muted)', flex: '0 0 44px' }}>
            {dayMonth(i.at)}
          </span>
          <span>
            {i.title}
            {i.body ? ` · ${i.body}` : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** W2.2 Tổng quan tài khoản. */
export default function OverviewPage() {
  const { loading, patients, household, byPatient, branches, owner, displayName, relation, openAppointment } = useAccount();

  const next = nextAppointment(patients, byPatient);
  const nextBranch = next && branches.find((b) => b.id === next.branchId);
  const alertEntry = patients.map((p) => ({ p, flag: healthFlag(byPatient[p.id]) })).find((x) => x.flag.alert);
  const allVisits = patients.flatMap((p) => (byPatient[p.id]?.visits || []).map((v) => ({ ...v, who: p })));
  const lastDone = allVisits.filter((v) => v.status === 'COMPLETED').sort(visitSort)[0];
  const openRefs = patients.flatMap((p) => byPatient[p.id]?.referrals || []).filter(isOpenReferral);
  const overdue = patients.flatMap((p) => vaccinePlan(p, byPatient[p.id]?.vaccinations).filter((v) => v.status === 'missing').map((v) => ({ ...v, who: p })));
  const doctor = household?.primaryDoctor || doctorOf(null, allVisits.sort(visitSort));
  const nurse = household?.primaryNurse || null;

  const subParts = household
    ? [`Hộ gia đình ${household.members?.length || patients.length} thành viên`, household.branch?.name]
    : [patients.length ? `${patients.length} hồ sơ trong tài khoản` : 'Chưa có hồ sơ', 'dùng chung với ứng dụng D-CARE'];

  return (
    <>
      <AccountHead title={displayName ? `Xin chào, ${displayName}` : 'Xin chào'} sub={subParts.filter(Boolean).join(' · ')} />

      <div className="w-acc-grid3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '16px' }}>
        {next ? (
          <button
            type="button"
            onClick={() => openAppointment(next)}
            className="w-next-card"
            style={{ gridColumn: 'span 2', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '20px', padding: '24px', border: '0', font: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'flex', gap: '20px', alignItems: 'center' }}
          >
            <span style={{ width: '72px', height: '72px', borderRadius: '18px', background: 'var(--feature-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
              <span style={{ fontSize: '12px', color: 'var(--feature-muted)' }}>{weekday(apptAt(next))}</span>
              <strong className="num" style={{ fontSize: '26px' }}>
                {dayMonth(apptAt(next))}
              </strong>
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1px', color: 'var(--feature-accent)' }}>LỊCH HẸN SẮP TỚI</span>
              <strong style={{ fontSize: '20px' }}>
                {next.service?.name || next.notes?.split('\n')[0] || 'Khám bệnh'} · {shortName(next.patient)}
              </strong>
              <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>{[hhmm(next.startTime), next.doctor?.fullName, nextBranch?.name].filter(Boolean).join(' · ')}</span>
            </span>
            <span style={{ marginLeft: 'auto', height: '44px', padding: '0 16px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', fontWeight: '700', fontSize: '14px', display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>Xem chi tiết</span>
          </button>
        ) : (
          <A href="/dat-lich" className="w-next-card" style={{ gridColumn: 'span 2', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '20px', padding: '24px', textDecoration: 'none', display: 'flex', gap: '20px', alignItems: 'center' }}>
            <span style={{ width: '72px', height: '72px', borderRadius: '18px', background: 'var(--feature-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto', color: 'var(--feature-accent)' }}>
              <Icon name="calendar" size={30} />
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1px', color: 'var(--feature-accent)' }}>LỊCH HẸN SẮP TỚI</span>
              <strong style={{ fontSize: '20px' }}>{loading ? 'Đang tải lịch hẹn…' : 'Chưa có lịch hẹn nào sắp tới'}</strong>
              <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>Đặt lịch bằng hồ sơ có sẵn, không cần khai lại thông tin.</span>
            </span>
            <span style={{ marginLeft: 'auto', height: '44px', padding: '0 16px', borderRadius: '12px', background: 'var(--feature-accent)', color: '#062033', fontWeight: '700', fontSize: '14px', display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>Đặt lịch khám</span>
          </A>
        )}

        {alertEntry ? (
          <div role="alert" style={{ background: 'var(--danger-soft)', color: 'var(--danger)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: '15px' }}>Cần chú ý: {shortName(alertEntry.p)}</strong>
            <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--text)' }}>
              {alertEntry.flag.alert.message}
              {nurse ? (
                <>
                  {' '}
                  <A href={`/bac-si/${nurse.id}`} style={LINK}>
                    {nurse.fullName}
                  </A>{' '}
                  sẽ gọi lại cho gia đình.
                </>
              ) : (
                ' Điều dưỡng D-CARE sẽ gọi lại cho gia đình.'
              )}
            </span>
            <A href="/tai-khoan/ho-so" style={{ fontSize: '13px', fontWeight: '700', color: 'inherit' }}>
              Xem biểu đồ →
            </A>
          </div>
        ) : (
          <div style={{ background: 'var(--ok-soft)', color: 'var(--ok)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: '15px' }}>{loading ? 'Đang kiểm tra chỉ số…' : 'Chưa có cảnh báo nào'}</strong>
            <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--text)' }}>Khi chỉ số đo tại nhà vượt ngưỡng 2 lần liên tiếp, điều dưỡng sẽ gọi lại trong 15 phút.</span>
            <A href="/tai-khoan/ho-so" style={{ fontSize: '13px', fontWeight: '700', color: 'inherit' }}>
              Xem biểu đồ →
            </A>
          </div>
        )}
      </div>

      <div className="w-acc-grid4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
        <A href="/tai-khoan/kham-truc-tuyen" style={TILE}>
          <span style={TILE_ICON}>
            <Icon name="video" size={20} />
          </span>
          <strong style={{ fontSize: '15px' }}>Khám trực tuyến</strong>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Kiểm tra thiết bị và gọi video với bác sĩ gia đình</span>
        </A>
        <A href="/tai-khoan/ho-so" style={TILE}>
          <span style={TILE_ICON}>
            <Icon name="file" size={20} />
          </span>
          <strong style={{ fontSize: '15px' }}>Kết quả mới</strong>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{lastDone ? `${lastDone.diagnosis || lastDone.reason || 'Lượt khám'} · ${shortName(lastDone.who)} · ${dayMonth(lastDone.createdAt)}` : 'Chưa có kết quả khám'}</span>
        </A>
        <A href="/tai-khoan/ket-noi" style={TILE}>
          <span style={TILE_ICON}>
            <Icon name="link" size={20} />
          </span>
          <strong style={{ fontSize: '15px' }}>Chuyển tuyến</strong>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{openRefs.length ? `${openRefs.length} phiếu đang chờ hồi chuyển` : 'Chưa có phiếu đang mở'}</span>
        </A>
        <A href="/tai-khoan/du-phong" style={TILE}>
          <span style={TILE_ICON}>
            <Icon name="shield" size={20} />
          </span>
          <strong style={{ fontSize: '15px' }}>Dự phòng</strong>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
            {overdue.length ? `${overdue.length} mũi tiêm quá hạn${overdue.length === 1 ? ` của ${shortName(overdue[0].who)}` : ''}` : 'Không có mũi tiêm quá hạn'}
          </span>
        </A>
      </div>

      <div className="w-acc-grid2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: '16px', alignItems: 'start' }}>
        <section style={CARD}>
          <h2 style={H2}>Sức khỏe cả nhà</h2>
          {loading && <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Đang tải hồ sơ…</span>}
          {!loading && !patients.length && (
            <span style={{ fontSize: '14px', color: 'var(--muted)', lineHeight: '1.6' }}>
              Chưa có hồ sơ nào. Hồ sơ được tạo khi bạn <A href="/dat-lich" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>đặt lịch khám</A> hoặc thêm thành viên trên app D-CARE.
            </span>
          )}
          {patients.map((p) => {
            const d = byPatient[p.id];
            const flag = healthFlag(d);
            const age = ageAt(p.dob);
            const doc = doctorOf(household, [...(d?.visits || [])].sort(visitSort));
            return (
              <A
                key={p.id}
                href="/tai-khoan/ho-so"
                style={{ display: 'grid', gridTemplateColumns: '48px minmax(0, 1fr) auto', gap: '14px', alignItems: 'center', padding: '12px', border: '1px solid var(--line)', borderRadius: '16px', textDecoration: 'none', color: 'var(--text)' }}
              >
                <MemberAvatar patient={p} size={48} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' }}>
                  <strong style={{ fontSize: '14px' }}>
                    {p.fullName} ·{' '}
                    <span style={{ fontWeight: '500', color: 'var(--muted)' }}>
                      {relation(p)}
                      {age != null ? `, ${age} tuổi` : ''}
                    </span>
                  </strong>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
                    {headlineMetric(d)}
                    {doc ? ` · bác sĩ ${doc.fullName}` : ''}
                  </span>
                </span>
                <span style={pillStyle(flag.tone)}>{flag.text}</span>
              </A>
            );
          })}
        </section>

        <section style={CARD}>
          <h2 style={H2}>Nhóm chăm sóc của hộ</h2>
          {doctor || nurse ? (
            [
              [doctor, 'Bác sĩ gia đình chính', DOCTOR_ART.FEMALE[0]],
              [nurse, 'Điều dưỡng điều phối', '/website/d/b69dd1e12350.jpg'],
            ]
              .filter(([s]) => s)
              .map(([s, role, art]) => (
                <div key={s.id} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <img src={staffPhoto(s, art)} alt="" width="48" height="48" style={{ width: '48px', height: '48px', borderRadius: '14px', objectFit: 'cover', display: 'block' }} />
                  <span style={{ display: 'flex', flexDirection: 'column' }}>
                    <strong style={{ fontSize: '14px' }}>
                      <A href={`/bac-si/${s.id}`} style={LINK}>
                        {s.fullName}
                      </A>
                    </strong>
                    <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{role}</span>
                  </span>
                </div>
              ))
          ) : (
            <span style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: '1.6' }}>
              Hộ chưa có bác sĩ gia đình. <A href="/bac-si#tim-bac-si" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>Chọn bác sĩ gia đình →</A>
            </span>
          )}
          <h2 style={{ ...H2, marginTop: '8px' }}>Hoạt động gần đây</h2>
          <RecentActivity patientId={owner?.id} />
        </section>
      </div>
    </>
  );
}
