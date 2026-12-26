import { useEffect, useState } from 'react';
import { MapPin, Pill as PillIcon, QrCode } from 'lucide-react';
import { webApi } from '../services/webApi';
import { Modal, Pill } from '../components/ui';
import { branchAddress, fullDate } from '../utils';
import { ageAt, dateTime, hhmm, openResultFile } from './accountData';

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

function vitalRanges(dob, at) {
  const age = ageAt(dob, at);
  const b = VITAL_BANDS.find((x) => (age ?? 99) < x.maxAge);
  return { pulse: `${b.pulse[0]} - ${b.pulse[1]}`, bp: `${b.sys[0]}/${b.dia[0]} - ${b.sys[1]}/${b.dia[1]}` };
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
export function AppointmentModal({ appointment: a, branch, onClose, onCancelled }) {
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
export function VisitModal({ visit: v, dob, onClose }) {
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
