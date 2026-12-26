import { useEffect, useMemo, useState } from 'react';
import { A, Icon } from '../design/kit';
import { webApi } from '../services/webApi';
import { AccountHead, MemberAvatar } from './AccountShell';
import { DataTable, EmptyNote, PillTabs } from './AccountUi';
import {
  APPT_STATUS, CARD, GENDER_LABEL, H2, VITAL_KINDS, ageAt, apptSort, dayMonth, doctorOf, hhmm, openResultFile, pillStyle, todayKey, useAccount, visitSort, vitalSeries,
} from './accountData';
import { fullDate } from '../utils';

const DAY = 86400000;
const W = 880;
const H = 220;
const TABS = ['Lần khám', 'Xét nghiệm', 'Đơn thuốc', 'Tài liệu', 'Lịch hẹn'];

const tileStyle = (on) => ({
  minHeight: '92px', padding: '14px 16px', borderRadius: '18px', font: 'inherit', color: 'var(--text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '8px', textAlign: 'left',
  ...(on ? { background: 'var(--surface)', border: '2px solid var(--accent)', boxShadow: '0 0 0 4px var(--accent-soft)' } : { background: 'var(--surface)', border: '1px solid var(--line)' }),
});
const linkBtn = { border: '0', background: 'transparent', padding: '0', font: 'inherit', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'underline', textUnderlineOffset: '3px', cursor: 'pointer' };

/** Biểu đồ 30 ngày của một chỉ số, trục thời gian thật, vạch đứt = ngưỡng cảnh báo. */
function VitalChart({ kind, series }) {
  // Mốc thời gian chốt khi mở trang (render phải thuần)
  const [now] = useState(() => Date.now());
  const from = now - 30 * DAY;
  const pts = series.filter((p) => new Date(p.at).getTime() >= from);
  if (!pts.length) {
    return <EmptyNote>Chưa có số đo {kind.label.toLowerCase()} trong 30 ngày qua. Số đo từ máy kết nối hoặc nhập trên app D-CARE sẽ hiện ở đây.</EmptyNote>;
  }
  const vals = pts.map((p) => p.value).concat(kind.thr != null ? [kind.thr] : []);
  const span = Math.max(...vals) - Math.min(...vals) || Math.max(...vals) * 0.1 || 1;
  const lo = Math.min(...vals) - span * 0.25;
  const hi = Math.max(...vals) + span * 0.25;
  const x = (at) => (((new Date(at).getTime() - from) / (now - from)) * W).toFixed(1);
  const y = (v) => (H - ((v - lo) / (hi - lo)) * H).toFixed(1);
  const ticks = [0, 1, 2, 3, 4].map((i) => dayMonth(from + (i * (now - from)) / 4));
  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="220" role="img" aria-label={`Biểu đồ ${kind.label}`} style={{ display: 'block', overflow: 'visible' }}>
        {kind.thr != null && <line x1="0" x2={W} y1={y(kind.thr)} y2={y(kind.thr)} stroke="var(--danger)" strokeWidth="1.5" strokeDasharray="6 6" />}
        <polyline points={pts.map((p) => `${x(p.at)},${y(p.value)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <circle key={i} cx={x(p.at)} cy={y(p.value)} r="5" fill={p.abnormal ? 'var(--danger)' : 'var(--accent)'} stroke="var(--surface)" strokeWidth="2">
            <title>
              {fullDate(new Date(p.at))}: {p.label} {kind.unit}
            </title>
          </circle>
        ))}
      </svg>
      <div className="num" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: 'var(--muted)' }}>
        {ticks.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    </>
  );
}

/** Dịch vụ chỉ định của các lượt khám (xét nghiệm, tệp kết quả) — tải khi mở tab cần đến. */
function useVisitOrders(visits, enabled) {
  const [orders, setOrders] = useState({});
  const ids = visits.map((v) => v.id).join(',');
  useEffect(() => {
    if (!enabled || !ids) return undefined;
    let alive = true;
    Promise.all(ids.split(',').map((id) => webApi.getVisitServices(id).then((o) => [id, o]).catch(() => [id, null]))).then((list) => alive && setOrders(Object.fromEntries(list)));
    return () => {
      alive = false;
    };
  }, [ids, enabled]);
  return orders;
}

/** Liều đã uống 7 ngày qua (tuân thủ thuốc). */
function useIntakes(patientId, enabled) {
  const [intakes, setIntakes] = useState(null);
  useEffect(() => {
    if (!enabled || !patientId) return undefined;
    let alive = true;
    const to = todayKey();
    const d = new Date(Date.now() - 6 * DAY);
    const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    webApi
      .getIntakes(patientId, from, to)
      .then((l) => alive && setIntakes(l || []))
      .catch(() => alive && setIntakes([]));
    return () => {
      alive = false;
    };
  }, [patientId, enabled]);
  return intakes;
}

/** W2.3 Hồ sơ sức khỏe của từng thành viên. */
export default function HealthRecordPage() {
  const { loading, member, household, byPatient, branches, relation, openVisit, openAppointment } = useAccount();
  const [kindIdx, setKindIdx] = useState(0);
  const [tab, setTab] = useState(0);
  const d = member ? byPatient[member.id] : null;
  const visits = useMemo(() => [...(d?.visits || [])].sort(visitSort), [d]);
  const appointments = useMemo(() => [...(d?.appointments || [])].sort(apptSort), [d]);
  const orders = useVisitOrders(visits, tab === 1 || tab === 3);
  const intakes = useIntakes(member?.id, tab === 2);

  if (!member) {
    return (
      <>
        <AccountHead title="Hồ sơ sức khỏe" sub="Chỉ số theo dõi, lần khám, xét nghiệm, đơn thuốc và tài liệu của từng thành viên" />
        <EmptyNote>
          {loading ? 'Đang tải hồ sơ…' : (
            <>
              Chưa có hồ sơ nào. Hồ sơ được tạo khi bạn <A href="/dat-lich" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>đặt lịch khám</A> hoặc thêm thành viên trên app D-CARE.
            </>
          )}
        </EmptyNote>
      </>
    );
  }

  const age = ageAt(member.dob);
  const doc = doctorOf(household, visits);
  const series = VITAL_KINDS.map((k) => vitalSeries(k.key, d?.vitals, visits));
  const kind = VITAL_KINDS[kindIdx];
  const items = visits.flatMap((v) => (orders[v.id]?.items || []).filter((i) => i.status !== 'CANCELLED').map((i) => ({ ...i, visit: v })));
  const labs = items.filter((i) => i.category === 'LAB_TEST');
  const files = items.flatMap((i) => (i.resultFiles || []).map((f) => ({ ...f, item: i })));
  const meds = visits.flatMap((v) => (v.prescriptions || []).map((m, i) => ({ ...m, key: `${v.id}-${i}`, visit: v })));
  const taken = (name) => (intakes ? new Set(intakes.filter((x) => x.medicationName === name).map((x) => x.doseDate)).size : null);
  const branchName = (id) => branches.find((b) => b.id === id)?.name;

  return (
    <>
      <AccountHead title="Hồ sơ sức khỏe" sub="Chỉ số theo dõi, lần khám, xét nghiệm, đơn thuốc và tài liệu của từng thành viên" />

      <section className="w-acc-profile" style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '22px', display: 'grid', gridTemplateColumns: '72px minmax(0, 1fr) repeat(3, minmax(0, 0.8fr))', gap: '18px', alignItems: 'center' }}>
        <MemberAvatar patient={member} size={72} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }}>
          <strong style={{ fontSize: '20px' }}>{member.fullName}</strong>
          <span style={{ fontSize: '14px', color: 'var(--muted)' }}>
            {[relation(member), [GENDER_LABEL[member.gender], age != null ? `${age} tuổi` : null].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
          </span>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{['Mã hồ sơ ' + member.patientCode, member.phone].filter(Boolean).join(' · ')}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Bệnh nền / tiền sử</span>
          <strong style={{ fontSize: '14px' }}>{member.medicalHistory || 'Chưa ghi nhận'}</strong>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Tiền sử gia đình</span>
          <strong style={{ fontSize: '14px', color: member.familyHistory ? 'var(--danger)' : 'var(--text)' }}>{member.familyHistory || 'Chưa ghi nhận'}</strong>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Bác sĩ phụ trách</span>
          <strong style={{ fontSize: '14px' }}>{doc ? <A href={`/bac-si/${doc.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>{doc.fullName}</A> : 'Chưa phân công'}</strong>
        </div>
      </section>

      <div className="w-acc-grid4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '12px' }}>
        {VITAL_KINDS.map((k, i) => {
          const s = series[i];
          const last = s[s.length - 1];
          const flag = !last ? ['Chưa đo', 'muted'] : last.abnormal ? ['Vượt ngưỡng', 'danger'] : ['Ổn định', 'ok'];
          return (
            <button key={k.key} type="button" onClick={() => setKindIdx(i)} aria-pressed={i === kindIdx} style={tileStyle(i === kindIdx)}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', width: '100%', fontSize: '13px', color: 'var(--muted)' }}>
                {k.label}
                <span style={pillStyle(flag[1])}>{flag[0]}</span>
              </span>
              <strong className="num" style={{ fontSize: '26px', letterSpacing: '-0.6px' }}>
                {last ? last.label : '--'} <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--muted)' }}>{k.unit}</span>
              </strong>
            </button>
          );
        })}
      </div>

      <section style={{ ...CARD, gap: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h2 style={H2}>{kind.label} · 30 ngày gần nhất</h2>
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Đo tại nhà và tại phòng khám{kind.thr != null ? ' · đường đứt: ngưỡng cảnh báo' : ''}</span>
        </div>
        <VitalChart kind={kind} series={series[kindIdx]} />
      </section>

      <section style={{ ...CARD, gap: '14px' }}>
        <PillTabs tabs={TABS} value={tab} onChange={setTab} label="Hồ sơ" />
        {tab === 0 && (
          <DataTable
            cols={[{ label: 'Ngày', width: '12%', num: true }, { label: 'Nơi khám', width: '20%' }, { label: 'Bác sĩ', width: '20%' }, { label: 'Chẩn đoán (ICD-10)', width: '30%' }, { label: 'Hồ sơ', width: '18%' }]}
            empty="Chưa có lượt khám nào."
            rows={visits.map((v) => ({
              key: v.id,
              cells: [
                dayMonth(v.createdAt),
                v.branch?.name || 'D-CARE',
                v.currentDoctor?.fullName || '—',
                <>
                  <strong>{v.diagnosis || 'Chưa có chẩn đoán'}</strong>
                  <br />
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{v.advice || v.reason || ''}</span>
                </>,
                <button type="button" style={linkBtn} onClick={() => openVisit(v, member)}>
                  Xem tóm tắt
                </button>,
              ],
            }))}
          />
        )}
        {tab === 1 && (
          <DataTable
            cols={[{ label: 'Xét nghiệm', width: '30%' }, { label: 'Kết quả', width: '26%' }, { label: 'Thực hiện', width: '16%' }, { label: 'Ngày', width: '12%', num: true }, { label: 'Đánh giá', width: '16%' }]}
            empty={visits.length && !Object.keys(orders).length ? 'Đang tải kết quả xét nghiệm…' : 'Chưa có xét nghiệm nào.'}
            rows={labs.map((i) => {
              const done = i.status === 'COMPLETED' && i.resultStatus === 'COMPLETED';
              return {
                key: i.id,
                cells: [
                  <strong>{i.serviceName || 'Xét nghiệm'}</strong>,
                  <span style={{ fontWeight: '600' }}>{done ? i.resultNotes || 'Đã có kết quả' : '—'}</span>,
                  <span style={{ color: 'var(--muted)' }}>{i.performedByName || '—'}</span>,
                  dayMonth(i.visit.createdAt),
                  <span style={pillStyle(done ? 'ok' : 'warn')}>{done ? 'Đã có kết quả' : 'Chờ kết quả'}</span>,
                ],
              };
            })}
          />
        )}
        {tab === 2 && (
          <DataTable
            cols={[{ label: 'Thuốc', width: '28%' }, { label: 'Liều dùng', width: '30%' }, { label: 'Ngày kê', width: '12%', num: true }, { label: 'Kê bởi', width: '18%' }, { label: 'Tuân thủ 7 ngày', width: '12%' }]}
            empty="Chưa có đơn thuốc nào."
            rows={meds.map((m) => {
              const n = taken(m.name);
              return {
                key: m.key,
                cells: [
                  <strong>{m.name}</strong>,
                  [m.instruction, m.quantity].filter(Boolean).join(' · ') || '—',
                  dayMonth(m.visit.createdAt),
                  m.visit.currentDoctor?.fullName || '—',
                  <span style={pillStyle(n == null ? 'muted' : n >= 6 ? 'ok' : n > 0 ? 'warn' : 'muted')}>{n == null ? '…' : `${n}/7`}</span>,
                ],
              };
            })}
          />
        )}
        {tab === 3 &&
          (files.length ? (
            <div className="w-acc-grid3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
              {files.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => openResultFile(f.item.visit.id, f.item.id, f.id)}
                  style={{ border: '1px solid var(--line)', borderRadius: '14px', padding: '14px', display: 'flex', gap: '12px', alignItems: 'center', background: 'var(--surface)', color: 'var(--text)', font: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                >
                  <span style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
                    <Icon name="file" size={18} />
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' }}>
                    <strong style={{ fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.fileName}</strong>
                    <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {f.item.serviceName} · {dayMonth(f.item.visit.createdAt)}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyNote>{visits.length && !Object.keys(orders).length ? 'Đang tải tài liệu…' : 'Chưa có tệp kết quả nào. Phiếu kết quả, ảnh chụp chẩn đoán do phòng khám tải lên sẽ hiện ở đây.'}</EmptyNote>
          ))}
        {tab === 4 && (
          <DataTable
            cols={[{ label: 'Ngày giờ', width: '18%', num: true }, { label: 'Dịch vụ', width: '26%' }, { label: 'Bác sĩ', width: '20%' }, { label: 'Chi nhánh', width: '20%' }, { label: 'Trạng thái', width: '16%' }]}
            empty="Chưa có lịch hẹn nào."
            rows={appointments.map((a) => {
              const st = APPT_STATUS[a.status] || { label: a.status, tone: 'muted' };
              return {
                key: a.id,
                cells: [
                  <button type="button" style={linkBtn} onClick={() => openAppointment({ ...a, patient: a.patient || member })}>
                    {fullDate(a.appointmentDate)} · {hhmm(a.startTime)}
                  </button>,
                  a.service?.name || 'Khám bệnh',
                  a.doctor?.fullName || 'Lễ tân xếp khi đến',
                  branchName(a.branchId) || '—',
                  <span style={pillStyle(st.tone)}>{st.label}</span>,
                ],
              };
            })}
          />
        )}
        <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Hồ sơ sức khỏe điện tử dùng chung trên web, app và mọi chi nhánh D-CARE. Dữ liệu được bảo vệ theo Luật Bảo vệ dữ liệu cá nhân 2025.</span>
      </section>
    </>
  );
}
