import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { App, Button, Input, Modal, Table } from 'antd';
import { careService } from '../../../services/careService';
import { CARE_ROUTES, apiError, ddmmyyyy, hhmm } from '../careUtils';
import '../care.css';

/** '' = việc còn mở (chưa gọi + không nghe máy), khớp mặc định của API */
const STATUS_TABS = [
  ['', 'Cần gọi'],
  ['DONE', 'Đã gọi'],
  ['SKIPPED', 'Bỏ qua'],
];
const STATUS_VIEW = {
  PENDING: ['amber', 'Chưa gọi'],
  NO_ANSWER: ['red', 'Không nghe máy'],
  DONE: ['green', 'Đã gọi'],
  SKIPPED: ['outline', 'Bỏ qua'],
};
const CLOSED = ['DONE', 'SKIPPED'];

/** Mục 2.6 – gọi hỏi thăm người bệnh 48 giờ sau khám. */
export default function FollowUpCallsPage() {
  const { message } = App.useApp();
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await careService.listFollowUpCalls(status || undefined));
    } catch (err) {
      message.error(apiError(err, 'Không tải được danh sách gọi hỏi thăm'));
    } finally {
      setLoading(false);
    }
  }, [status, message]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const save = async (next) => {
    if (next !== 'NO_ANSWER' && !note.trim()) {
      message.warning(next === 'SKIPPED' ? 'Ghi lý do bỏ qua' : 'Ghi tình trạng người bệnh sau khi gọi');
      return;
    }
    setBusy(true);
    try {
      await careService.updateFollowUpCall(open.id, { status: next, note: note.trim() || undefined });
      message.success(next === 'NO_ANSWER' ? 'Đã ghi nhận không nghe máy – việc vẫn nằm trong danh sách cần gọi' : 'Đã lưu kết quả gọi');
      setOpen(null);
      load();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được kết quả'));
    } finally {
      setBusy(false);
    }
  };

  const dueCount = rows.filter((r) => r.isDue && !CLOSED.includes(r.status)).length;

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Chăm sóc › Theo dõi sau khám</div>
          <h1 className="dcp-head__title">Gọi hỏi thăm sau khám</h1>
          <div className="dcp-muted">
            Mỗi lượt khám xong tự tạo 1 việc gọi sau 48 giờ.{!status && dueCount > 0 && ` ${dueCount} người đã đến hạn gọi.`}
          </div>
        </div>
        <div className="dcp-segment">
          {STATUS_TABS.map(([k, label]) => (
            <button key={k || 'open'} type="button" className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="dcp-card dcp-table">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: 'Không có việc cần gọi' }}
          onRow={(r) => ({ onClick: () => (setOpen(r), setNote(r.outcomeNote || '')), style: { cursor: 'pointer' } })}
          columns={[
            {
              title: 'Người bệnh',
              render: (_, r) => (
                <>
                  <div className="dcp-strong">{r.patientName || '—'}</div>
                  <div className="dcp-muted" style={{ fontSize: 11.5 }}>
                    {r.patientPhone ? <a href={`tel:${r.patientPhone}`} onClick={(e) => e.stopPropagation()}>{r.patientPhone}</a> : 'Chưa có SĐT'}
                  </div>
                </>
              ),
            },
            { title: 'Lượt khám', render: (_, r) => <>{r.visitCode || '—'}<div className="dcp-muted" style={{ fontSize: 11.5 }}>{r.doctorName || ''}</div></> },
            { title: 'Chẩn đoán', dataIndex: 'diagnosis', render: (v) => v || '—' },
            {
              title: 'Hạn gọi',
              dataIndex: 'dueAt',
              render: (v, r) => (
                <span className={r.isDue && !CLOSED.includes(r.status) ? 'dcp-strong' : ''}>
                  {hhmm(v)} {ddmmyyyy(v)}
                </span>
              ),
            },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (s, r) => {
                const [tone, label] = STATUS_VIEW[s] || [];
                return (
                  <>
                    <span className={`dcp-pill dcp-pill--${tone}`}>{label}</span>
                    {r.calledAt && <div className="dcp-muted" style={{ fontSize: 11 }}>{hhmm(r.calledAt)} {ddmmyyyy(r.calledAt)}</div>}
                  </>
                );
              },
            },
          ]}
        />
      </div>

      <Modal
        open={!!open}
        title={open ? `Gọi hỏi thăm · ${open.patientName || ''}` : ''}
        onCancel={() => setOpen(null)}
        footer={
          open && !CLOSED.includes(open.status)
            ? [
                <Button key="skip" loading={busy} onClick={() => save('SKIPPED')}>Bỏ qua</Button>,
                <Button key="noanswer" loading={busy} onClick={() => save('NO_ANSWER')}>Không nghe máy</Button>,
                <Button key="done" type="primary" loading={busy} onClick={() => save('DONE')}>Đã gọi</Button>,
              ]
            : null
        }
      >
        {open && (
          <div style={{ display: 'grid', gap: 10 }}>
            <div>
              SĐT: {open.patientPhone ? <a href={`tel:${open.patientPhone}`}>{open.patientPhone}</a> : 'Chưa có'} · Lượt khám {open.visitCode || '—'}
              {open.diagnosis && <> · {open.diagnosis}</>}
            </div>
            <Link to={`${CARE_ROUTES.CHART}/${open.patientId}`}>Mở bệnh án điện tử</Link>
            <Input.TextArea
              rows={4}
              maxLength={1000}
              value={note}
              disabled={CLOSED.includes(open.status)}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tình trạng sau khám: đỡ/không đỡ, tác dụng phụ của thuốc, cần hẹn tái khám sớm…"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
