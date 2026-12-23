import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useOutletContext } from 'react-router-dom';
import { Bell, CalendarDays, ChevronRight, FileText, LogOut, MapPin, MessageSquare, PhoneMissed, Pill as PillIcon, QrCode, RefreshCw, UserRound, Video } from 'lucide-react';
import { webApi } from '../services/webApi';
import { WEB_ROUTES } from '../data/site';
import { Eyebrow, Modal, Pill } from '../components/ui';
import { branchAddress, fullDate } from '../utils';

const GENDER_LABEL = { MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' };

// Trạng thái lịch hẹn: cùng nhãn với app D-CARE
const APPT_STATUS = {
  BOOKED: { label: 'Chờ xác nhận', tone: 'amber' },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'green' },
  CHECKED_IN: { label: 'Đã đến khám', tone: 'mint' },
  CANCELLED: { label: 'Đã hủy', tone: 'grey' },
};
const VISIT_STATUS = {
  COMPLETED: { label: 'Đã hoàn thành', tone: 'green' },
  CANCELLED: { label: 'Đã hủy', tone: 'grey' },
};
const VISIT_IN_PROGRESS = { label: 'Đang khám', tone: 'amber' };

// Khớp PATIENT_CANCEL_CUTOFF_MINUTES ở backend
const CANCEL_CUTOFF_MINUTES = 60;
const CANCEL_REASONS = ['Bận việc đột xuất', 'Đã đỡ, không cần khám', 'Muốn đổi ngày khác', 'Lý do khác'];

// Nhóm kết quả dịch vụ như màn Kết quả khám của app
const RESULT_GROUPS = [
  { key: 'exam', label: 'Khám lâm sàng', match: (c) => c === 'EXAMINATION' },
  { key: 'lab', label: 'Xét nghiệm', match: (c) => c === 'LAB_TEST' },
  { key: 'imaging', label: 'Chẩn đoán hình ảnh', match: (c) => c === 'IMAGING' },
  { key: 'other', label: 'Thủ thuật & thăm dò chức năng', match: (c) => !['EXAMINATION', 'LAB_TEST', 'IMAGING'].includes(c) },
];

// Khoảng sinh hiệu tham khảo theo tuổi (giống app): trẻ em mạch nhanh, huyết áp thấp hơn người lớn
const VITAL_BANDS = [
  { maxAge: 1, pulse: [100, 160], sys: [70, 100], dia: [45, 65] },
  { maxAge: 6, pulse: [80, 130], sys: [80, 110], dia: [50, 70] },
  { maxAge: 13, pulse: [70, 110], sys: [90, 120], dia: [55, 80] },
  { maxAge: Infinity, pulse: [60, 90], sys: [90, 130], dia: [60, 80] },
];

const hhmm = (t) => String(t || '').slice(0, 5);
const dateTime = (iso) => {
  const d = new Date(iso);
  // Ngày lấy theo giờ địa phương (createdAt là giờ UTC; fullDate(chuỗi) đọc 10 ký tự đầu → lệch ngày trước 7h sáng)
  return Number.isNaN(d.getTime()) ? '' : `${fullDate(d)} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function ageAt(dob, at) {
  const birth = new Date(dob);
  if (!dob || Number.isNaN(birth.getTime())) return null;
  let age = at.getFullYear() - birth.getFullYear();
  const m = at.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && at.getDate() < birth.getDate())) age--;
  return Math.max(age, 0);
}

function vitalRanges(dob, at) {
  const age = ageAt(dob, at);
  const b = VITAL_BANDS.find((x) => (age ?? 99) < x.maxAge);
  return { pulse: `${b.pulse[0]} - ${b.pulse[1]}`, bp: `${b.sys[0]}/${b.dia[0]} - ${b.sys[1]}/${b.dia[1]}` };
}

const apptSort = (a, b) => `${b.appointmentDate} ${b.startTime}`.localeCompare(`${a.appointmentDate} ${a.startTime}`);
const visitSort = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

/** Hồ sơ + lịch hẹn + lượt khám của tài khoản: cùng API và cùng dữ liệu với app D-CARE. */
async function loadAccountData() {
  const [list, branches] = await Promise.all([webApi.getMyPatients(), webApi.getBranches().catch(() => [])]);
  const entries = await Promise.all(
    list.map(async (p) => {
      const [appointments, visits] = await Promise.all([
        webApi.getAppointments(p.id).catch(() => null),
        webApi.getVisits(p.id).catch(() => null),
      ]);
      return [p.id, { appointments, visits }];
    }),
  );
  return { list, byPatient: Object.fromEntries(entries), branches };
}

function Row({ label, children }) {
  return (
    <div className="w-account__row">
      <span>{label}</span>
      <b>{children}</b>
    </div>
  );
}

/** Vé lịch hẹn + hủy lịch (trước giờ hẹn tối thiểu 60 phút), như app. */
function AppointmentModal({ appointment: a, branch, onClose, onCancelled }) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = APPT_STATUS[a.status] || { label: a.status, tone: 'grey' };
  const [openedAt] = useState(() => Date.now());
  const minutesLeft = (new Date(`${a.appointmentDate}T${hhmm(a.startTime)}:00`) - openedAt) / 60000;
  const cancellable = ['BOOKED', 'CONFIRMED'].includes(a.status);
  const canCancel = cancellable && minutesLeft >= CANCEL_CUTOFF_MINUTES;

  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      await webApi.cancelAppointment(a.id, reason);
      onCancelled();
    } catch (err) {
      setError(err.message || 'Không hủy được lịch hẹn. Vui lòng gọi chi nhánh.');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Lịch hẹn của bạn" onClose={onClose}>
      <div className="w-account__ticket">
        <Pill tone={status.tone}>{status.label}</Pill>
        <QrCode size={64} strokeWidth={1.2} />
        <b>{a.appointmentCode}</b>
        <small>Đưa mã này cho lễ tân khi đến chi nhánh để tiếp đón nhanh.</small>
      </div>
      <div className="w-account__rows">
        <Row label="Người khám">{a.patient?.fullName || '—'}</Row>
        <Row label="Thời gian">
          {fullDate(a.appointmentDate)} · {hhmm(a.startTime)}
          {a.endTime ? ` - ${hhmm(a.endTime)}` : ''}
        </Row>
        <Row label="Chi nhánh">{branch?.name || '—'}</Row>
        {branch && (
          <Row label="Địa chỉ">
            {branch.googleMapUrl ? (
              <a href={branch.googleMapUrl} target="_blank" rel="noopener noreferrer">
                <MapPin size={13} /> {branchAddress(branch)}
              </a>
            ) : (
              branchAddress(branch)
            )}
          </Row>
        )}
        {branch?.hotline && <Row label="Hotline">{branch.hotline}</Row>}
        <Row label="Bác sĩ">{a.doctor?.fullName || 'Lễ tân xếp khi bạn đến'}</Row>
        {a.room?.name && <Row label="Phòng">{a.room.name}</Row>}
        {a.service?.name && <Row label="Dịch vụ">{a.service.name}</Row>}
        {a.notes && <Row label="Ghi chú">{a.notes}</Row>}
        {a.status === 'CANCELLED' && <Row label="Lý do hủy">{a.cancelReason || '—'}</Row>}
      </div>

      {error && (
        <div className="w-account__error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {confirming ? (
        <div className="w-account__cancel">
          <b>Lý do hủy (không bắt buộc)</b>
          <div className="w-tabs">
            {CANCEL_REASONS.map((r) => (
              <button key={r} type="button" className={`w-tab${reason === r ? ' is-active' : ''}`} onClick={() => setReason(reason === r ? '' : r)}>
                {r}
              </button>
            ))}
          </div>
          <div className="w-account__cancel-actions">
            <button type="button" className="w-btn w-btn--outline" onClick={() => setConfirming(false)} disabled={busy}>
              Giữ lịch
            </button>
            <button type="button" className="w-btn w-btn--danger" onClick={cancel} disabled={busy}>
              {busy ? 'Đang hủy…' : 'Xác nhận hủy'}
            </button>
          </div>
        </div>
      ) : canCancel ? (
        <button type="button" className="w-btn w-btn--outline w-account__full" onClick={() => setConfirming(true)}>
          Hủy lịch hẹn
        </button>
      ) : (
        cancellable && (
          <p className="w-account__hint">
            Giờ hẹn đã qua hoặc còn dưới {CANCEL_CUTOFF_MINUTES} phút nên không hủy được trực tuyến. Gọi {branch?.hotline || 'chi nhánh'} nếu cần đổi lịch.
          </p>
        )
      )}
    </Modal>
  );
}

/** Chi tiết một lượt khám: bác sĩ, chẩn đoán, lời dặn, chỉ số, kết quả dịch vụ, đơn thuốc (như app). */
/** Mở tệp kết quả qua link tạm (mở tab trước để trình duyệt không chặn popup). */
async function openResultFile(visitId, itemId, fileId) {
  const tab = window.open('', '_blank');
  try {
    const link = await webApi.getResultFileLink(visitId, itemId, fileId);
    if (tab) tab.location.href = link.url;
    else window.open(link.url, '_blank', 'noopener');
  } catch {
    tab?.close();
    window.alert('Chưa mở được tệp kết quả, vui lòng thử lại.');
  }
}

function VisitModal({ visit: v, dob, onClose }) {
  const [order, setOrder] = useState(undefined);
  useEffect(() => {
    let alive = true;
    webApi
      .getVisitServices(v.id)
      .catch(() => null)
      .then((o) => alive && setOrder(o));
    return () => {
      alive = false;
    };
  }, [v.id]);

  const items = (order?.items || []).filter((i) => i.status !== 'CANCELLED');
  const r = vitalRanges(dob, new Date(v.createdAt));
  const vitals = [
    ['Huyết áp', v.bloodPressure, 'mmHg', r.bp],
    ['Nhịp tim', v.pulse, 'lần/phút', r.pulse],
    ['Nhiệt độ', v.temperature, '°C', '36,1 - 37,5'],
    ['SpO2', v.spo2, '%', '≥ 95'],
    ['Cân nặng', v.weight, 'kg', ''],
    ['Chiều cao', v.height, 'cm', ''],
  ].filter(([, value]) => value != null && value !== '');
  const status = VISIT_STATUS[v.status] || VISIT_IN_PROGRESS;

  return (
    <Modal title={v.reason || 'Lượt khám'} onClose={onClose} wide>
      <p className="w-account__hint">
        {dateTime(v.createdAt)} · {v.branch?.name || 'D-CARE'} · #{v.visitCode} <Pill tone={status.tone}>{status.label}</Pill>
      </p>
      <div className="w-account__rows">
        <Row label="Bác sĩ">{v.currentDoctor?.fullName || 'Chưa phân công'}</Row>
        {v.currentRoom?.name && <Row label="Phòng">{v.currentRoom.name}</Row>}
        <Row label="Lý do khám">{v.reason || '—'}</Row>
        <Row label="Chẩn đoán">{v.diagnosis || 'Chưa có chẩn đoán'}</Row>
        <Row label="Lời dặn">{v.advice || '—'}</Row>
      </div>

      {vitals.length > 0 && (
        <section className="w-account__block">
          <h4>Chỉ số đo được</h4>
          <div className="w-account__rows">
            {vitals.map(([label, value, unit, ref]) => (
              <Row
                key={label}
                label={
                  <>
                    {label}
                    {ref && <small>Tham khảo {ref}</small>}
                  </>
                }
              >
                {value} {unit}
              </Row>
            ))}
          </div>
        </section>
      )}

      <section className="w-account__block">
        <h4>Kết quả dịch vụ</h4>
        {order === undefined ? (
          <p className="w-empty">Đang tải…</p>
        ) : items.length ? (
          RESULT_GROUPS.map((g) => {
            const list = items.filter((i) => g.match(i.category));
            if (!list.length) return null;
            return (
              <div key={g.key} className="w-account__group">
                <span className="w-account__group-label">{g.label}</span>
                <div className="w-account__rows">
                  {list.map((i) => {
                    const done = i.status === 'COMPLETED' && i.resultStatus === 'COMPLETED';
                    return (
                      <Row
                        key={i.id}
                        label={
                          <>
                            {i.serviceName || 'Dịch vụ'}
                            {done && i.performedByName && <small>Thực hiện: {i.performedByName}</small>}
                          </>
                        }
                      >
                        {done ? i.resultNotes || 'Đã thực hiện' : <Pill tone="amber">Chưa có kết quả</Pill>}
                        {done &&
                          i.resultFiles?.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              className="w-link"
                              style={{ display: 'block', marginTop: 4 }}
                              onClick={() => openResultFile(v.id, i.id, f.id)}
                            >
                              📎 {f.fileName}
                            </button>
                          ))}
                      </Row>
                    );
                  })}
                </div>
              </div>
            );
          })
        ) : (
          <p className="w-empty">Không có dịch vụ chỉ định.</p>
        )}
      </section>

      <section className="w-account__block">
        <h4>Đơn thuốc</h4>
        {v.prescriptions?.length ? (
          <ul className="w-account__meds">
            {v.prescriptions.map((m, i) => (
              <li key={i}>
                <PillIcon size={18} />
                <div>
                  <b>{m.name}</b>
                  {m.instruction && <small>{m.instruction}</small>}
                </div>
                {m.quantity != null && <span>{m.quantity}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="w-empty">Không kê đơn thuốc.</p>
        )}
      </section>
    </Modal>
  );
}

const ACTIVITY_ICON = {
  RESULT: FileText,
  APPOINTMENT: CalendarDays,
  CHAT: MessageSquare,
  CALL: Video,
};

/** Thông báo & lịch sử: kết quả đã trả, lịch khám, cuộc gọi khám từ xa, tin nhắn bác sĩ */
function ActivityList({ patientId }) {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    webApi
      .getActivity(patientId)
      .then((list) => alive && setItems(Array.isArray(list) ? list : []))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [patientId]);
  if (failed) return <p className="w-account__none">Không tải được thông báo. Bấm Tải lại để thử lại.</p>;
  if (!items) return <p className="w-account__none">Đang tải...</p>;
  if (!items.length) return <p className="w-account__none">Chưa có thông báo nào.</p>;
  return (
    <ul className="w-account__list">
      {items.map((i) => {
        const Icon = i.kind === 'CALL' && i.status === 'MISSED' ? PhoneMissed : ACTIVITY_ICON[i.kind] || Bell;
        const alert = i.status === 'MISSED' || i.status === 'CANCELLED';
        return (
          <li key={i.id}>
            <div className="w-account__activity">
              <Icon size={20} className="w-account__icon" style={alert ? { color: '#d4380d' } : undefined} />
              <div>
                <b>{i.title}</b>
                {i.body && <small>{i.body}</small>}
                <small>{dateTime(i.at)}</small>
              </div>
              {i.status === 'UNREAD' && <Pill tone="amber">Mới</Pill>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MemberCard({ patient: p, data, branches, onOpenAppt, onOpenVisit }) {
  const [tab, setTab] = useState('appointments');
  const appointments = [...(data?.appointments || [])].sort(apptSort);
  const visits = [...(data?.visits || [])].sort(visitSort);
  const failed = tab === 'activity' ? false : tab === 'appointments' ? data?.appointments == null : data?.visits == null;
  const branchName = (id) => branches.find((b) => b.id === id)?.name;

  return (
    <article className="w-card w-account__member">
      <header>
        <span className="w-account__avatar">
          {p.avatarUrl ? <img src={p.avatarUrl} alt="" referrerPolicy="no-referrer" /> : <UserRound size={20} />}
        </span>
        <div>
          <b>{p.fullName}</b>
          <small>{[p.patientCode, GENDER_LABEL[p.gender], p.dob && `Sinh ${fullDate(p.dob)}`, p.phone].filter(Boolean).join(' · ')}</small>
        </div>
      </header>

      <div className="w-tabs w-tabs--soft w-account__tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'appointments'} className={`w-tab${tab === 'appointments' ? ' is-active' : ''}`} onClick={() => setTab('appointments')}>
          Lịch hẹn <span>{appointments.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'visits'} className={`w-tab${tab === 'visits' ? ' is-active' : ''}`} onClick={() => setTab('visits')}>
          Lượt khám &amp; kết quả <span>{visits.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === 'activity'} className={`w-tab${tab === 'activity' ? ' is-active' : ''}`} onClick={() => setTab('activity')}>
          Thông báo &amp; lịch sử
        </button>
      </div>

      {tab === 'activity' ? (
        <ActivityList patientId={p.id} />
      ) : failed ? (
        <p className="w-account__none">Không tải được dữ liệu. Bấm Tải lại để thử lại.</p>
      ) : tab === 'appointments' ? (
        appointments.length === 0 ? (
          <p className="w-account__none">Chưa có lịch hẹn.</p>
        ) : (
          <ul className="w-account__list">
            {appointments.map((a) => {
              const st = APPT_STATUS[a.status] || { label: a.status, tone: 'grey' };
              return (
                <li key={a.id}>
                  <button type="button" onClick={() => onOpenAppt(a)}>
                    <CalendarDays size={20} className="w-account__icon" />
                    <div>
                      <b>
                        {fullDate(a.appointmentDate)} · {hhmm(a.startTime)}
                      </b>
                      <small>{[a.service?.name || 'Khám bệnh', a.doctor?.fullName, branchName(a.branchId)].filter(Boolean).join(' · ')}</small>
                    </div>
                    <Pill tone={st.tone}>{st.label}</Pill>
                    <ChevronRight size={18} />
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : visits.length === 0 ? (
        <p className="w-account__none">Chưa có lượt khám nào.</p>
      ) : (
        <ul className="w-account__list">
          {visits.map((v) => {
            const st = VISIT_STATUS[v.status] || VISIT_IN_PROGRESS;
            return (
              <li key={v.id}>
                <button type="button" onClick={() => onOpenVisit(v, p)}>
                  {v.prescriptions?.length ? <PillIcon size={20} className="w-account__icon" /> : <FileText size={20} className="w-account__icon" />}
                  <div>
                    <b>{v.diagnosis || v.reason || 'Lượt khám'}</b>
                    <small>
                      {[dateTime(v.createdAt), v.branch?.name, v.currentDoctor?.fullName, v.prescriptions?.length && `${v.prescriptions.length} thuốc`].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                  <Pill tone={st.tone}>{st.label}</Pill>
                  <ChevronRight size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

/** Tài khoản của tôi: hồ sơ gia đình, lịch hẹn và lượt khám của từng người. */
export default function AccountPage() {
  const { session } = useOutletContext();
  const [patients, setPatients] = useState([]);
  const [data, setData] = useState({});
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openAppt, setOpenAppt] = useState(null);
  const [openVisit, setOpenVisit] = useState(null);

  // Tải từ backend: cùng nguồn dữ liệu với app D-CARE (một tài khoản, một nguồn)
  const load = useCallback(() => {
    let alive = true;
    loadAccountData()
      .then(({ list, byPatient, branches: bs }) => {
        if (!alive) return;
        setPatients(list);
        setData(byPatient);
        setBranches(bs);
        setError('');
      })
      .catch((err) => alive && setError(err.message || 'Không tải được hồ sơ. Vui lòng thử lại.'))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => (session ? load() : undefined), [session, load]);

  const reload = () => {
    setLoading(true);
    setError('');
    load();
  };

  if (!session) return <Navigate to={`${WEB_ROUTES.LOGIN}?next=${encodeURIComponent(WEB_ROUTES.ACCOUNT)}`} replace />;

  const user = session.user || {};
  const email = String(user.email || '').toLowerCase();
  const owner = patients.find((p) => email && String(p.email || '').toLowerCase() === email) || patients[0];
  const displayName = user.name || owner?.fullName;

  return (
    <div className="w-container w-account">
      <section className="w-account__head">
        <div>
          <Eyebrow>Tài khoản của tôi</Eyebrow>
          <h1>{displayName ? `Xin chào, ${displayName}` : 'Xin chào'}</h1>
          <p>{[user.email, user.username].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="w-account__actions">
          <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--primary">
            <CalendarDays size={17} /> Đặt lịch khám
          </Link>
          <button type="button" className="w-btn w-btn--outline" onClick={webApi.logout}>
            <LogOut size={17} /> Đăng xuất
          </button>
        </div>
      </section>

      <section className="w-account__section">
        <div className="w-account__title">
          <h2>Hồ sơ gia đình</h2>
          <button type="button" className="w-btn w-btn--ghost w-btn--sm" onClick={reload} disabled={loading}>
            <RefreshCw size={15} /> Tải lại
          </button>
        </div>

        {loading && <p className="w-empty">Đang tải hồ sơ…</p>}
        {!loading && error && (
          <div className="w-account__error" role="alert">
            <span>{error}</span>
            <button type="button" className="w-btn w-btn--outline w-btn--sm" onClick={reload}>
              Thử lại
            </button>
          </div>
        )}
        {!loading && !error && patients.length === 0 && (
          <p className="w-empty">
            Chưa có hồ sơ nào. Hồ sơ được tạo khi bạn <Link to={WEB_ROUTES.BOOKING}>đặt lịch khám</Link> hoặc thêm thành viên trên app D-CARE.
          </p>
        )}

        {!loading &&
          !error &&
          patients.map((p) => (
            <MemberCard
              key={p.id}
              patient={p}
              data={data[p.id]}
              branches={branches}
              onOpenAppt={setOpenAppt}
              onOpenVisit={(v, pt) => setOpenVisit({ visit: v, dob: pt.dob })}
            />
          ))}
      </section>

      {openAppt && (
        <AppointmentModal
          appointment={openAppt}
          branch={branches.find((b) => b.id === openAppt.branchId)}
          onClose={() => setOpenAppt(null)}
          onCancelled={() => {
            setOpenAppt(null);
            reload();
          }}
        />
      )}
      {openVisit && <VisitModal visit={openVisit.visit} dob={openVisit.dob} onClose={() => setOpenVisit(null)} />}
    </div>
  );
}
