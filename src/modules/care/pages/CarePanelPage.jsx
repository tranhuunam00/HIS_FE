import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Button, Input, Modal, Skeleton, Table } from 'antd';
import { careService } from '../../../services/careService';
import { CARE_ROUTES, TIER, apiError, ddmm, hhmm, slaText, todayLabel } from '../careUtils';
import '../care.css';

const FILTERS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'RED', label: 'Đỏ' },
  { key: 'YELLOW', label: 'Vàng' },
  { key: 'GREEN', label: 'Xanh' },
  { key: 'DISCHARGE', label: 'Mới ra viện' },
];
const REFRESH_MS = 60_000;

/** Bảng điều khiển hộ gia đình (thiết kế trang 56). */
export default function CarePanelPage() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [calling, setCalling] = useState(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await careService.getPanel());
    } catch (err) {
      message.error(apiError(err, 'Không tải được bảng điều khiển hộ'));
    }
  }, [message]);

  useEffect(() => {
    // Tải sau khi render (không setState đồng bộ trong effect)
    Promise.resolve().then(load);
    const t = setInterval(load, REFRESH_MS);
    window.addEventListener('branchChanged', load);
    return () => {
      clearInterval(t);
      window.removeEventListener('branchChanged', load);
    };
  }, [load]);

  const rows = useMemo(() => {
    const list = data?.households || [];
    if (filter === 'ALL') return list;
    if (filter === 'DISCHARGE') return list.filter((h) => h.recentDischarge);
    return list.filter((h) => h.tier === filter);
  }, [data, filter]);

  const markCalled = async () => {
    try {
      await careService.updateAlert(calling.id, { status: 'CALLED', note: note || undefined });
      message.success('Đã ghi nhận gọi lại người bệnh');
      setCalling(null);
      setNote('');
      load();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được cảnh báo'));
    }
  };

  if (!data) {
    return (
      <div className="dcp">
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  const { totals, quality } = data;
  const pct = (n) => (totals.households ? Math.round((n / totals.households) * 100) : 0);
  const counts = {
    ALL: totals.households,
    RED: totals.red,
    YELLOW: totals.yellow,
    GREEN: totals.green,
    DISCHARGE: totals.recentDischarge,
  };
  const handled = (data.households || []).length;

  const columns = [
    { title: 'Hộ gia đình', dataIndex: 'name', render: (v) => <span className="dcp-strong">{v}</span> },
    { title: 'Thành viên', dataIndex: 'memberCount', width: 90 },
    {
      title: 'Phân tầng',
      width: 110,
      render: (_, h) =>
        h.recentDischarge ? (
          <span className="dcp-pill dcp-pill--red">Mới ra viện</span>
        ) : (
          <span className={`dcp-pill dcp-pill--${TIER[h.tier].pill}`}>{TIER[h.tier].label}</span>
        ),
    },
    { title: 'Lý do', dataIndex: 'reason' },
    { title: 'Lần khám gần nhất', dataIndex: 'lastVisitAt', width: 110, render: ddmm },
    { title: 'Điều dưỡng', width: 140, render: (_, h) => <span className="dcp-muted">{h.nurse?.fullName?.toUpperCase() || '—'}</span> },
    {
      title: '',
      width: 50,
      render: (_, h) => (
        <button type="button" className="dcp-link" onClick={() => navigate(`${CARE_ROUTES.CHART}/${h.ownerPatientId}`)}>
          Mở
        </button>
      ),
    },
  ];

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">{todayLabel()} · Bác sĩ gia đình</div>
          <h1 className="dcp-head__title">Bảng điều khiển hộ gia đình</h1>
        </div>
        <div className="dcp-head__actions">
          <Button onClick={() => navigate(CARE_ROUTES.APPOINTMENTS)}>Lịch khám hôm nay</Button>
          <Button type="primary" onClick={() => navigate('/admin/patients')}>
            + Tiếp nhận người bệnh
          </Button>
        </div>
      </div>

      <div className="dcp-grid dcp-grid--kpi">
        <div className="dcp-kpi">
          <span className="dcp-kpi__label">Hộ đang phụ trách</span>
          <span className="dcp-kpi__value">
            {totals.households} {totals.capacity ? <small>/ {totals.capacity} hộ</small> : null}
          </span>
          {totals.capacity ? (
            <div className="dcp-bar">
              <span style={{ width: `${Math.min(100, (totals.households / totals.capacity) * 100)}%` }} />
            </div>
          ) : null}
        </div>
        <div className="dcp-kpi dcp-kpi--red">
          <span className="dcp-kpi__label">● Đỏ · vượt ngưỡng / mới ra viện</span>
          <span className="dcp-kpi__value">{totals.red}</span>
          <span className="dcp-kpi__sub">{totals.openRedAlerts} cảnh báo chưa xử lý</span>
        </div>
        <div className="dcp-kpi dcp-kpi--amber">
          <span className="dcp-kpi__label">● Vàng · cần theo dõi</span>
          <span className="dcp-kpi__value">{totals.yellow}</span>
          <span className="dcp-kpi__sub">{pct(totals.yellow)}% tổng số hộ</span>
        </div>
        <div className="dcp-kpi dcp-kpi--green">
          <span className="dcp-kpi__label">● Xanh · ổn định / dự phòng</span>
          <span className="dcp-kpi__value">{totals.green}</span>
          <span className="dcp-kpi__sub">{pct(totals.green)}% tổng số hộ</span>
        </div>
        <div className="dcp-kpi">
          <span className="dcp-kpi__label">Mạn tính quá hạn tái khám &gt; 15 ngày</span>
          <span className="dcp-kpi__value">{totals.overdueChronic}</span>
          <button type="button" className="dcp-link" style={{ fontSize: 11, textAlign: 'left' }} onClick={() => setFilter('YELLOW')}>
            Xem danh sách →
          </button>
        </div>
      </div>

      <div className="dcp-grid dcp-grid--main">
        <div className="dcp-card">
          <div className="dcp-card__head">
            <span className="dcp-card__title">Cảnh báo đỏ cần xử lý</span>
            <span className="dcp-card__hint">SLA gọi lại: 15 phút</span>
          </div>
          {data.redAlerts.length === 0 && <div className="dcp-muted">Không có cảnh báo đỏ đang chờ.</div>}
          {data.redAlerts.map((a) => (
            <div className="dcp-alert" key={a.id}>
              <span className="dcp-alert__dot" />
              <div>
                <div className="dcp-alert__name">
                  {a.patient?.fullName} · {a.patientAge} tuổi
                </div>
                <div className="dcp-alert__msg">{a.message}</div>
              </div>
              <span className={`dcp-pill dcp-pill--${a.slaRemainingMinutes >= 0 ? 'outline-red' : 'red'}`}>
                {slaText(a.slaRemainingMinutes)}
              </span>
              <div className="dcp-alert__actions">
                <Button type="primary" onClick={() => setCalling(a)}>
                  Gọi điện
                </Button>
                <Button onClick={() => navigate(`${CARE_ROUTES.CHART}/${a.patientId}`)}>Đặt Telehealth</Button>
              </div>
            </div>
          ))}
          {(data.recentlyHandled || []).map((a) => (
            <div className="dcp-alert dcp-alert--done" key={a.id}>
              <span className="dcp-alert__dot" />
              <div>
                <div className="dcp-alert__name">
                  {a.patient?.fullName} · {a.patientAge} tuổi
                </div>
                <div className="dcp-alert__msg">{a.message}</div>
              </div>
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span className="dcp-pill dcp-pill--mint">
                  {a.handledByName || 'Đã'} gọi {hhmm(a.handledAt)}
                </span>
                <Button onClick={() => navigate(`${CARE_ROUTES.CHART}/${a.patientId}`)}>Mở bệnh án</Button>
              </span>
            </div>
          ))}
        </div>

        <div className="dcp-stack">
          <div className="dcp-card">
            <div className="dcp-card__head">
              <span className="dcp-card__title">Hồi chuyển chờ rà soát</span>
              <button type="button" className="dcp-link" onClick={() => navigate(CARE_ROUTES.REFERRALS)}>
                Tất cả
              </button>
            </div>
            {data.pendingCounterReferrals.length === 0 && <div className="dcp-muted">Không có hồi chuyển chờ rà soát.</div>}
            {data.pendingCounterReferrals.map((r) => (
              <div className="dcp-list-row" key={r.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`${CARE_ROUTES.REFERRALS}?review=${r.id}`)}>
                <div>
                  <div className="dcp-list-row__title">{r.patient?.fullName}</div>
                  <div className="dcp-list-row__sub">
                    {r.specialty} · {r.counterSource === 'PATIENT' ? 'người bệnh tự tải lên' : `[${r.partnerName}]`}
                  </div>
                </div>
                <span className="dcp-muted">{ddmm(r.counterAt)}</span>
              </div>
            ))}
          </div>
          <div className="dcp-card">
            <div className="dcp-card__head">
              <span className="dcp-card__title">Chỉ số chất lượng tháng này</span>
            </div>
            {[
              ['Liên tục chăm sóc (COCI)', quality.coci],
              ['Hoàn tất vòng chuyển tuyến', quality.referralCompletion],
              ['Tuân thủ dự phòng (14 ngày)', quality.prevention],
            ].map(([label, m]) => {
              const below = m.value < m.target;
              return (
                <div className="dcp-metric" key={label}>
                  <div className="dcp-metric__row">
                    <span>{label}</span>
                    <span>
                      <b className={below ? 'is-amber' : ''}>{m.value}%</b> <span className="dcp-muted">/ ≥{m.target}%</span>
                    </span>
                  </div>
                  <div className={`dcp-bar${below ? ' dcp-bar--amber' : ''}`}>
                    <span style={{ width: `${m.value}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="dcp-card">
        <div className="dcp-card__head">
          <span className="dcp-card__title">Danh sách hộ gia đình (Panel)</span>
          <div className="dcp-segment">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" className={filter === f.key ? 'is-active' : ''} onClick={() => setFilter(f.key)}>
                {f.label} ({counts[f.key]})
              </button>
            ))}
          </div>
        </div>
        <Table
          className="dcp-table"
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={rows}
          pagination={rows.length > 20 ? { pageSize: 20 } : false}
          locale={{ emptyText: handled ? 'Không có hộ ở nhóm này' : 'Chưa có hộ nào được giao' }}
        />
      </div>

      <Modal
        title={calling ? `Gọi lại ${calling.patient?.fullName}` : ''}
        open={!!calling}
        onCancel={() => setCalling(null)}
        onOk={markCalled}
        okText="Đã gọi xong"
        cancelText="Đóng"
      >
        {calling && (
          <>
            <p style={{ marginBottom: 8 }}>
              SĐT: {calling.patient?.phone ? <a href={`tel:${calling.patient.phone}`}><b>{calling.patient.phone}</b></a> : <b>—</b>} · cảnh báo lúc {hhmm(calling.createdAt)}
            </p>
            <Input.TextArea rows={3} placeholder="Ghi chú cuộc gọi (vd: đã hướng dẫn nghỉ ngơi, hẹn telehealth)" value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        )}
      </Modal>
    </div>
  );
}
