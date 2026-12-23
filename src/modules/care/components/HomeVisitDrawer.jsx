import { useEffect, useMemo, useState } from 'react';
import { App, Button, Checkbox, DatePicker, Drawer, Input, Select, Space, TimePicker } from 'antd';
import dayjs from 'dayjs';
import { homeVisitService, HOME_VISIT_STATUS_VIEW } from '../../../services/homeVisitService';
import { staffService } from '../../../services/staffService';
import { apiError, ddmmyyyy, hhmm } from '../careUtils';

const NEXT = {
  SCHEDULED: [['ON_THE_WAY', 'Bắt đầu lên đường', 'primary']],
  ON_THE_WAY: [['ARRIVED', 'Đã đến nhà', 'primary']],
  ARRIVED: [['COMPLETED', 'Hoàn tất chuyến đi', 'primary']],
};
const CHECKLIST_OPEN = ['SCHEDULED', 'ON_THE_WAY', 'ARRIVED'];

/** Chi tiết 1 chuyến đi: phân công đội, checklist theo SOP, cập nhật trạng thái. */
export default function HomeVisitDrawer({ visit, redFlagLabels, onClose, onChanged }) {
  const { message } = App.useApp();
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visit) return;
    let alive = true;
    staffService
      .getStaffList({ branchId: visit.branchId, isActive: true })
      .then((res) => alive && setStaff(Array.isArray(res) ? res : res?.items || res?.data || []))
      .catch(() => {});
    Promise.resolve().then(() => {
      setForm({
        leadStaffId: visit.leadStaffId || undefined,
        teamStaffIds: visit.teamStaffIds || [],
        date: visit.scheduledDate || visit.preferredDate || null,
        time: visit.scheduledTime || visit.preferredTime || '08:00',
      });
      setNote('');
    });
    return () => {
      alive = false;
    };
  }, [visit]);

  const staffOptions = useMemo(() => staff.map((s) => ({ value: s.id, label: `${s.fullName}${s.title ? ` · ${s.title}` : ''}` })), [staff]);

  if (!visit) return null;
  const [tone, statusLabel] = HOME_VISIT_STATUS_VIEW[visit.status] || [];
  const canAssign = visit.status === 'NEW' || visit.status === 'SCHEDULED';
  const canCancel = ['NEW', 'SCHEDULED', 'ON_THE_WAY', 'ARRIVED'].includes(visit.status);

  const run = async (fn, okMsg) => {
    setBusy(true);
    try {
      const updated = await fn();
      message.success(okMsg);
      onChanged(updated);
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được'));
    } finally {
      setBusy(false);
    }
  };

  const assign = () => {
    if (!form.leadStaffId || !form.date || !form.time) return message.warning('Chọn người phụ trách, ngày và giờ đến');
    return run(
      () => homeVisitService.assign(visit.id, { leadStaffId: form.leadStaffId, teamStaffIds: form.teamStaffIds, scheduledDate: form.date, scheduledTime: form.time }),
      'Đã phân công và báo người bệnh',
    );
  };

  return (
    <Drawer open width={520} onClose={onClose} title={`${visit.code} · ${visit.serviceLabel}`}>
      <div style={{ display: 'grid', gap: 14 }}>
        <div>
          <span className={`dcp-pill dcp-pill--${tone}`}>{statusLabel}</span>
          {visit.sessionNo && <span className="dcp-muted" style={{ marginLeft: 8 }}>Buổi {visit.sessionNo} của kế hoạch chăm sóc</span>}
        </div>
        <div className="dcp-card" style={{ padding: 12 }}>
          <div className="dcp-strong">{visit.patientName || 'Người bệnh'}</div>
          <div>
            {visit.contactPhone || visit.patientPhone ? <a href={`tel:${visit.contactPhone || visit.patientPhone}`}>{visit.contactPhone || visit.patientPhone}</a> : 'Chưa có SĐT'} · {visit.branchName}
          </div>
          <div>📍 {visit.address}</div>
          {visit.preferredDate && <div className="dcp-muted">Mong muốn: {visit.preferredTime || ''} {ddmmyyyy(visit.preferredDate)}</div>}
          {visit.symptoms && <div style={{ marginTop: 6 }}>Triệu chứng: {visit.symptoms}</div>}
          {visit.redFlags?.length > 0 && (
            <div style={{ marginTop: 6, color: '#c0392b' }}>⚠ Dấu hiệu cấp cứu: {visit.redFlags.map((f) => redFlagLabels[f] || f).join('; ')}</div>
          )}
        </div>

        {canAssign && (
          <div className="dcp-card" style={{ padding: 12, display: 'grid', gap: 8 }}>
            <b>Phân công đội</b>
            <Select showSearch optionFilterProp="label" placeholder="Người phụ trách" value={form.leadStaffId} options={staffOptions} onChange={(v) => setForm((f) => ({ ...f, leadStaffId: v }))} />
            <Select mode="multiple" optionFilterProp="label" placeholder="Thành viên đi cùng (không bắt buộc)" value={form.teamStaffIds} options={staffOptions.filter((o) => o.value !== form.leadStaffId)} onChange={(v) => setForm((f) => ({ ...f, teamStaffIds: v }))} />
            <Space>
              <DatePicker format="DD/MM/YYYY" value={form.date ? dayjs(form.date) : null} disabledDate={(d) => d && d < dayjs().startOf('day')} onChange={(d) => setForm((f) => ({ ...f, date: d ? d.format('YYYY-MM-DD') : null }))} />
              <TimePicker format="HH:mm" minuteStep={15} value={form.time ? dayjs(form.time, 'HH:mm') : null} onChange={(t) => setForm((f) => ({ ...f, time: t ? t.format('HH:mm') : null }))} />
            </Space>
            <Button type="primary" loading={busy} onClick={assign}>{visit.status === 'NEW' ? 'Phân công & xếp lịch' : 'Lưu đổi lịch / đội'}</Button>
          </div>
        )}
        {!canAssign && visit.leadStaffName && (
          <div>
            Đội: <b>{visit.leadStaffName}</b>
            {visit.teamStaffNames?.length ? `, ${visit.teamStaffNames.join(', ')}` : ''} · {visit.scheduledTime} {ddmmyyyy(visit.scheduledDate)}
          </div>
        )}

        {visit.checklist?.length > 0 && (
          <div className="dcp-card" style={{ padding: 12 }}>
            <b>Checklist theo quy trình {visit.sopCode}</b>
            {visit.checklist.map((item, i) => (
              <div key={i} style={{ marginTop: 6 }}>
                <Checkbox
                  checked={item.done}
                  disabled={busy || !CHECKLIST_OPEN.includes(visit.status)}
                  onChange={(e) => run(() => homeVisitService.toggleChecklist(visit.id, i, e.target.checked), 'Đã cập nhật checklist')}
                >
                  {item.title}
                </Checkbox>
                {item.doneAt && <span className="dcp-muted" style={{ fontSize: 11, marginLeft: 6 }}>{hhmm(item.doneAt)}</span>}
              </div>
            ))}
          </div>
        )}

        {(NEXT[visit.status] || canCancel) && (
          <div style={{ display: 'grid', gap: 8 }}>
            <Input.TextArea rows={2} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Kết quả / dặn dò (khi hoàn tất) hoặc lý do hủy" />
            <Space wrap>
              {(NEXT[visit.status] || []).map(([s, text, type]) => (
                <Button key={s} type={type} loading={busy} onClick={() => run(() => homeVisitService.setStatus(visit.id, s, note), 'Đã cập nhật chuyến đi')}>{text}</Button>
              ))}
              {canCancel && (
                <Button danger loading={busy} onClick={() => (note.trim() ? run(() => homeVisitService.setStatus(visit.id, 'CANCELLED', note), 'Đã hủy') : message.warning('Nhập lý do hủy'))}>
                  Hủy chuyến
                </Button>
              )}
            </Space>
          </div>
        )}
        {visit.resultNote && <div>Kết quả: {visit.resultNote}</div>}
        {visit.cancelReason && <div className="dcp-muted">Lý do hủy: {visit.cancelReason}</div>}
      </div>
    </Drawer>
  );
}
