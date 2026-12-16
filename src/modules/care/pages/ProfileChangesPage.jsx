import { useCallback, useEffect, useState } from 'react';
import { App, Button, Input, Modal, Table } from 'antd';
import { careService } from '../../../services/careService';
import { toDisplayUrl } from '../../../utils/fileUrl';
import { apiError, ddmmyyyy, describeChange, hhmm, professionalPrefix, PROFILE_SECTION_LABEL, PROFILE_STATUS_LABEL } from '../careUtils';
import '../care.css';

const STATUS_TABS = [
  ['PENDING', 'Chờ duyệt'],
  ['APPROVED', 'Đã duyệt'],
  ['REJECTED', 'Từ chối'],
  ['', 'Tất cả'],
];
const FIELD_LABEL = {
  academicTitle: 'Học hàm',
  degree: 'Học vị',
  specialtyLevel: 'Trình độ chuyên khoa',
  trainingInstitution: 'Cơ sở đào tạo',
  graduationYear: 'Năm tốt nghiệp',
  specialtyGroup: 'Nhóm chuyên khoa',
  focusAreas: 'Chuyên khoa sâu',
  certificateNumber: 'Số giấy phép',
  issuedDate: 'Ngày cấp',
  issuedBy: 'Nơi cấp',
  scopeOfPractice: 'Phạm vi chuyên môn',
};
const show = (v) => (Array.isArray(v) ? v.join(', ') || '—' : v ?? '—');

/** Phòng Nhân sự / Kiểm soát chất lượng duyệt thay đổi hồ sơ nhân viên (mục 02, 04, 05). */
export default function ProfileChangesPage() {
  const { message } = App.useApp();
  const [status, setStatus] = useState('PENDING');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await careService.listProfileChanges(status || undefined));
    } catch (err) {
      message.error(apiError(err, 'Không tải được danh sách'));
    } finally {
      setLoading(false);
    }
  }, [status, message]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const decide = async (approve) => {
    if (!approve && !note.trim()) {
      message.warning('Nhập lý do từ chối để nhân viên bổ sung');
      return;
    }
    setBusy(true);
    try {
      await careService.reviewProfileChange(open.id, approve, note);
      message.success(approve ? 'Đã duyệt và áp dụng vào hồ sơ' : 'Đã từ chối yêu cầu');
      setOpen(null);
      load();
    } catch (err) {
      message.error(apiError(err, 'Không xử lý được yêu cầu'));
    } finally {
      setBusy(false);
    }
  };

  const fields = open ? Object.keys(FIELD_LABEL).filter((k) => k in (open.payload || {})) : [];
  const files = open ? [...(open.payload?.documentUrls || []), open.payload?.documentUrl].filter(Boolean) : [];

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Nhân sự › Duyệt hồ sơ</div>
          <h1 className="dcp-head__title">Duyệt thay đổi hồ sơ nhân viên</h1>
          <div className="dcp-muted">Học hàm/học vị, chuyên khoa và giấy phép hành nghề chỉ áp dụng sau khi đối chiếu văn bản gốc.</div>
        </div>
        <div className="dcp-segment">
          {STATUS_TABS.map(([k, label]) => (
            <button key={k || 'all'} type="button" className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>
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
          locale={{ emptyText: 'Không có yêu cầu' }}
          onRow={(r) => ({ onClick: () => (setOpen(r), setNote('')), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'Nhân viên', render: (_, r) => (
              <>
                <div className="dcp-strong">{r.staffName}</div>
                <div className="dcp-muted" style={{ fontSize: 11.5 }}>{r.staffCode}</div>
              </>
            ) },
            { title: 'Mục', dataIndex: 'section', render: (s) => PROFILE_SECTION_LABEL[s] },
            { title: 'Thay đổi', render: (_, r) => describeChange(r) },
            { title: 'Gửi lúc', dataIndex: 'requestedAt', render: (v) => `${hhmm(v)} ${ddmmyyyy(v)}` },
            { title: 'Trạng thái', dataIndex: 'status', render: (s, r) => {
              const [tone, label] = PROFILE_STATUS_LABEL[s] || [];
              return (
                <>
                  <span className={`dcp-pill dcp-pill--${tone}`}>{label}</span>
                  {r.reviewedByName && <div className="dcp-muted" style={{ fontSize: 11 }}>{r.reviewedByName}</div>}
                </>
              );
            } },
          ]}
        />
      </div>

      <Modal
        open={!!open}
        title={open ? `${PROFILE_SECTION_LABEL[open.section]} · ${open.staffName}` : ''}
        onCancel={() => setOpen(null)}
        footer={
          open?.status === 'PENDING'
            ? [
                <Button key="reject" danger loading={busy} onClick={() => decide(false)}>
                  Từ chối
                </Button>,
                <Button key="approve" type="primary" loading={busy} onClick={() => decide(true)}>
                  Duyệt & áp dụng
                </Button>,
              ]
            : null
        }
      >
        {open && (
          <>
            <table style={{ width: '100%', fontSize: 13 }}>
              <thead>
                <tr className="dcp-muted">
                  <th style={{ textAlign: 'left' }}>Thông tin</th>
                  <th style={{ textAlign: 'left' }}>Hiện tại</th>
                  <th style={{ textAlign: 'left' }}>Đề nghị</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((k) => {
                  const changed = JSON.stringify(open.previous?.[k] ?? null) !== JSON.stringify(open.payload[k] ?? null);
                  return (
                    <tr key={k}>
                      <td className="dcp-muted">{FIELD_LABEL[k]}</td>
                      <td>{show(open.previous?.[k])}</td>
                      <td style={changed ? { fontWeight: 600, color: '#057f71' } : undefined}>{show(open.payload[k])}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {open.section === 'ACADEMIC' && (
              <div className="dcp-note dcp-note--soft">
                Danh xưng mới: <b>{professionalPrefix({ ...open.payload, isDoctor: true })}</b>
              </div>
            )}
            <div className="dcp-field-label">Văn bản đính kèm</div>
            {files.length ? (
              files.map((f, i) => (
                <div key={f}>
                  <a href={toDisplayUrl(f)} target="_blank" rel="noreferrer">
                    Tệp {i + 1}
                  </a>
                </div>
              ))
            ) : (
              <div className="dcp-muted">Không có tệp — yêu cầu nhân viên nộp bản scan nếu cần.</div>
            )}
            {open.status === 'PENDING' ? (
              <>
                <div className="dcp-field-label">Ghi chú duyệt</div>
                <Input.TextArea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Bắt buộc khi từ chối" />
              </>
            ) : (
              open.reviewNote && <div className="dcp-note">Ghi chú: {open.reviewNote}</div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
