import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, DatePicker, Select, Table } from 'antd';
import dayjs from 'dayjs';
import { homeVisitService, HOME_VISIT_STATUS_VIEW } from '../../../services/homeVisitService';
import { orgService } from '../../../services/orgService';
import { apiError, ddmmyyyy } from '../careUtils';
import HomeVisitDrawer from '../components/HomeVisitDrawer';
import CarePlanModal from '../components/CarePlanModal';
import '../care.css';

const STATUS_TABS = [
  ['NEW', 'Chờ phân công'],
  ['SCHEDULED', 'Đã xếp lịch'],
  ['ON_THE_WAY', 'Đang đến'],
  ['ARRIVED', 'Đã đến'],
  ['COMPLETED', 'Hoàn tất'],
  ['EMERGENCY_115', 'Cấp cứu'],
  ['', 'Tất cả'],
];

/** Mục 3.1 – điều phối khám & dịch vụ tại nhà. */
export default function HomeVisitsPage() {
  const { message } = App.useApp();
  const [status, setStatus] = useState('NEW');
  const [date, setDate] = useState(null);
  const [branchId, setBranchId] = useState(undefined);
  const [branches, setBranches] = useState([]);
  const [options, setOptions] = useState({ services: [], redFlags: [] });
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [planOpen, setPlanOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await homeVisitService.list({ status: status || undefined, date: date || undefined, branchId }));
    } catch (err) {
      message.error(apiError(err, 'Không tải được danh sách'));
    } finally {
      setLoading(false);
    }
  }, [status, date, branchId, message]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  useEffect(() => {
    homeVisitService.options().then(setOptions).catch(() => {});
    orgService
      .getBranches()
      .then((res) => setBranches(Array.isArray(res) ? res : res?.items || res?.data || []))
      .catch(() => {});
  }, []);

  const redFlagLabels = useMemo(() => Object.fromEntries(options.redFlags.map((f) => [f.code, f.label])), [options]);
  const open = rows.find((r) => r.id === openId) || null;

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Chăm sóc › Tại nhà</div>
          <h1 className="dcp-head__title">Khám & dịch vụ tại nhà</h1>
          <div className="dcp-muted">Tiếp nhận → sàng lọc cấp cứu → phân công đội → chuyến đi theo checklist quy trình chuẩn.</div>
        </div>
        <Button type="primary" onClick={() => setPlanOpen(true)}>+ Kế hoạch nhiều buổi</Button>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <div className="dcp-segment">
          {STATUS_TABS.map(([k, label]) => (
            <button key={k || 'all'} type="button" className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>
              {label}
            </button>
          ))}
        </div>
        <DatePicker format="DD/MM/YYYY" placeholder="Mọi ngày" value={date ? dayjs(date) : null} onChange={(d) => setDate(d ? d.format('YYYY-MM-DD') : null)} />
        <Select allowClear placeholder="Mọi chi nhánh" style={{ minWidth: 200 }} value={branchId} onChange={setBranchId} options={branches.map((b) => ({ value: b.id, label: b.name }))} />
      </div>

      <div className="dcp-card dcp-table">
        <Table
          rowKey="id"
          loading={loading}
          dataSource={rows}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          locale={{ emptyText: 'Không có yêu cầu' }}
          onRow={(r) => ({ onClick: () => setOpenId(r.id), style: { cursor: 'pointer' } })}
          columns={[
            { title: 'Mã', dataIndex: 'code', render: (v, r) => <>{v}{r.sessionNo ? <div className="dcp-muted" style={{ fontSize: 11 }}>Buổi {r.sessionNo}</div> : null}</> },
            { title: 'Người bệnh', render: (_, r) => <><div className="dcp-strong">{r.patientName}</div><div className="dcp-muted" style={{ fontSize: 11.5 }}>{r.contactPhone || r.patientPhone}</div></> },
            { title: 'Dịch vụ', dataIndex: 'serviceLabel' },
            { title: 'Địa chỉ', dataIndex: 'address', ellipsis: true },
            {
              title: 'Lịch',
              render: (_, r) =>
                r.scheduledDate ? `${r.scheduledTime} ${ddmmyyyy(r.scheduledDate)}` : r.preferredDate ? <span className="dcp-muted">Mong muốn {r.preferredTime || ''} {ddmmyyyy(r.preferredDate)}</span> : '—',
            },
            { title: 'Đội', render: (_, r) => r.leadStaffName || '—' },
            {
              title: 'Trạng thái',
              dataIndex: 'status',
              render: (s) => {
                const [tone, label] = HOME_VISIT_STATUS_VIEW[s] || [];
                return <span className={`dcp-pill dcp-pill--${tone}`}>{label}</span>;
              },
            },
          ]}
        />
      </div>

      {open && (
        <HomeVisitDrawer
          visit={open}
          redFlagLabels={redFlagLabels}
          onClose={() => setOpenId(null)}
          onChanged={(updated) => setRows((list) => list.map((r) => (r.id === updated.id ? updated : r)))}
        />
      )}
      <CarePlanModal
        open={planOpen}
        branches={branches}
        services={options.services}
        onClose={() => setPlanOpen(false)}
        onCreated={() => {
          setPlanOpen(false);
          setStatus('');
          load();
        }}
      />
    </div>
  );
}
