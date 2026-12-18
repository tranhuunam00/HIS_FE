import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Col, Form, Input, InputNumber, Modal, Progress, Row, Select, Space, Statistic, Table, Tabs, Tag } from 'antd';
import { CalculatorOutlined, LineChartOutlined, PlusOutlined, ReloadOutlined, SendOutlined, SettingOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { hubService } from '../../../services/expansionService';
import { apiError, ddmmyyyy } from '../../care/careUtils';
import '../../care/care.css';

const vnd = (v) => (
  <span style={{ whiteSpace: 'nowrap' }}>
    {`${Math.round(Number(v) || 0).toLocaleString('vi-VN')} ₫`}
  </span>
);

const PAYROLL_STATUS_META = {
  DRAFT: { label: 'Nháp', color: 'default' },
  CONFIRMED: { label: 'Đã duyệt', color: 'blue' },
  PAID: { label: 'Đã chi', color: 'green' },
};

/** Hub chuỗi: Tổng quan & Hòa vốn, BSC 4 góc nhìn, Công & Lương 3P tự động, CRM chăm sóc hộ. */
export default function ChainHubPage() {
  const { message } = App.useApp();
  const [periodMonth, setPeriodMonth] = useState(() => dayjs().format('YYYY-MM'));
  const [overview, setOverview] = useState(null);
  const [salaryConfigs, setSalaryConfigs] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [crm, setCrm] = useState({ segments: [], campaigns: [] });
  const [loading, setLoading] = useState(false);

  const [kpiModal, setKpiModal] = useState(null);
  const [cfgModal, setCfgModal] = useState(null);
  const [crmModal, setCrmModal] = useState(false);
  const [kpiForm] = Form.useForm();
  const [cfgForm] = Form.useForm();
  const [crmForm] = Form.useForm();

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, cfgs, pays, crmData] = await Promise.all([
        hubService.getOverview(periodMonth),
        hubService.listSalaryConfigs(),
        hubService.listPayrolls(periodMonth),
        hubService.getCrm(),
      ]);
      setOverview(ov);
      setSalaryConfigs(cfgs || []);
      setPayrolls(pays || []);
      setCrm(crmData || { segments: [], campaigns: [] });
    } catch (err) {
      message.error(apiError(err, 'Không tải được dữ liệu Hub chuỗi'));
    } finally {
      setLoading(false);
    }
  }, [message, periodMonth]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openKpiEdit = (b) => {
    setKpiModal(b);
    kpiForm.setFieldsValue({
      branchId: b.branchId || null,
      periodMonth,
      revenueTarget: b.revenueTarget ?? 0,
      visitTarget: b.visitTarget ?? 0,
      newHouseholdTarget: b.newHouseholdTarget ?? 0,
      fixedCost: b.fixedCost ?? 0,
      variableCostRate: b.variableCostRate ?? 30,
    });
  };

  const saveKpi = async () => {
    const v = await kpiForm.validateFields();
    try {
      await hubService.upsertKpiTarget({ ...v, periodMonth });
      message.success('Đã lưu mục tiêu KPI & điểm hòa vốn');
      setKpiModal(null);
      loadAll();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được mục tiêu KPI'));
    }
  };

  const saveSalaryCfg = async () => {
    const v = await cfgForm.validateFields();
    try {
      await hubService.upsertSalaryConfig({ staffId: cfgModal.staffId, ...v });
      message.success('Đã cập nhật hệ số Lương 3P');
      setCfgModal(null);
      loadAll();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được cấu hình 3P'));
    }
  };

  const runPayroll = async () => {
    try {
      const list = await hubService.generatePayroll({ periodMonth });
      message.success(`Đã tính tự động bảng lương 3P cho ${list.length} nhân sự`);
      loadAll();
    } catch (err) {
      message.error(apiError(err, 'Không tính được bảng lương 3P'));
    }
  };

  const changePayrollStatus = async (row, status) => {
    try {
      await hubService.updatePayroll(row.id, { status });
      message.success('Đã cập nhật trạng thái bảng lương');
      loadAll();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được bảng lương'));
    }
  };

  const sendCampaign = async () => {
    const v = await crmForm.validateFields();
    try {
      const res = await hubService.createCampaign(v);
      message.success(`Chiến dịch ${res.code} đã xử lý (${res.sentCount}/${res.targetCount})`);
      setCrmModal(false);
      crmForm.resetFields();
      loadAll();
    } catch (err) {
      message.error(apiError(err, 'Không phát hành được chiến dịch CRM'));
    }
  };

  const bsc = overview?.bsc || {};
  const monthOptions = Array.from({ length: 6 }, (_, i) => {
    const m = dayjs().subtract(i, 'month').format('YYYY-MM');
    return { value: m, label: `Kỳ ${m}` };
  });

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Hub điều hành chuỗi · Quản trị đa chi nhánh</div>
          <h1 className="dcp-head__title">KPI, Thẻ điểm cân bằng (BSC), Hòa vốn, Lương 3P &amp; CRM</h1>
        </div>
        <Space>
          <Select style={{ width: 150 }} value={periodMonth} onChange={setPeriodMonth} options={monthOptions} />
          <Button icon={<ReloadOutlined />} onClick={loadAll} loading={loading}>Làm mới</Button>
        </Space>
      </div>

      <div className="dcp-card">
        <Tabs
          items={[
            {
              key: 'breakeven',
              label: 'Chuỗi & Điểm hòa vốn',
              children: (
                <Space orientation="vertical" size={14} style={{ width: '100%' }}>
                  <Row gutter={[12, 12]}>
                    <Col xs={12} md={6}><Card size="small"><Statistic title="Doanh thu chuỗi" value={vnd(bsc.financial?.actualRevenue)} /></Card></Col>
                    <Col xs={12} md={6}><Card size="small"><Statistic title="Điểm hòa vốn chuỗi" value={bsc.financial?.chainBreakEven?.breakEvenRevenue ? vnd(bsc.financial.chainBreakEven.breakEvenRevenue) : 'Chưa cấu hình'} /></Card></Col>
                    <Col xs={12} md={6}><Card size="small"><Statistic title="Lợi nhuận ước tính" value={vnd(bsc.financial?.chainBreakEven?.estimatedProfit)} styles={{ content: { color: (bsc.financial?.chainBreakEven?.estimatedProfit || 0) >= 0 ? '#057f71' : '#dc2626' } }} /></Card></Col>
                    <Col xs={12} md={6}><Card size="small"><Statistic title="Tổng hộ gia đình" value={bsc.customer?.totalHouseholds || 0} /></Card></Col>
                  </Row>
                  <Table
                    size="small"
                    rowKey="branchId"
                    loading={loading}
                    dataSource={overview?.branches || []}
                    pagination={false}
                    columns={[
                      { title: 'Chi nhánh', render: (_, r) => <b>{r.branchName}</b> },
                      { title: 'Doanh thu thực tế', dataIndex: 'actualRevenue', align: 'right', render: vnd },
                      { title: 'Mục tiêu KPI', dataIndex: 'revenueTarget', align: 'right', render: vnd },
                      { title: 'Định phí + Biến phí', render: (_, r) => `${vnd(r.fixedCost)} + ${r.variableCostRate}%` },
                      { title: 'Điểm hòa vốn', dataIndex: 'breakEvenRevenue', align: 'right', render: (v) => (v ? vnd(v) : 'Chưa nhập định phí') },
                      {
                        title: 'Tiến độ hòa vốn',
                        width: 170,
                        render: (_, r) => r.breakEvenProgressPercent != null ? <Progress percent={Math.min(100, r.breakEvenProgressPercent)} size="small" status={r.status === 'PROFITABLE' ? 'success' : 'active'} /> : '—',
                      },
                      {
                        title: 'Kết quả',
                        render: (_, r) => (
                          <Tag color={r.status === 'PROFITABLE' ? 'green' : r.status === 'BELOW_BREAK_EVEN' ? 'orange' : 'default'}>
                            {r.status === 'PROFITABLE' ? 'Vượt hòa vốn' : r.status === 'BELOW_BREAK_EVEN' ? 'Dưới hòa vốn' : 'Chưa thiết lập'}
                          </Tag>
                        ),
                      },
                      { title: '', width: 110, render: (_, r) => <Button size="small" icon={<SettingOutlined />} onClick={() => openKpiEdit(r)}>KPI / Định phí</Button> },
                    ]}
                  />
                </Space>
              ),
            },
            {
              key: 'bsc',
              label: 'Thẻ điểm cân bằng (BSC)',
              children: (
                <Row gutter={[12, 12]}>
                  <Col xs={24} md={12}>
                    <Card title="1. Góc nhìn Tài chính" size="small">
                      <p>Doanh thu kỳ {periodMonth}: <b>{vnd(bsc.financial?.actualRevenue)}</b></p>
                      <p>Mục tiêu doanh thu: <b>{vnd(bsc.financial?.revenueTarget)}</b></p>
                      <p>Định phí khai báo: <b>{vnd(bsc.financial?.totalFixedCost)}</b></p>
                    </Card>
                  </Col>
                  <Col xs={24} md={12}>
                    <Card title="2. Góc nhìn Khách hàng" size="small">
                      <p>Hộ gia đình toàn chuỗi: <b>{bsc.customer?.totalHouseholds || 0} hộ</b></p>
                      <p>Điểm đánh giá 5 sao trung bình: <b>{bsc.customer?.avgFiveStarRate != null ? `${bsc.customer.avgFiveStarRate}%` : 'Chưa có dữ liệu'}</b></p>
                    </Card>
                  </Col>
                  <Col xs={24} md={12}>
                    <Card title="3. Góc nhìn Quy trình nội bộ" size="small">
                      <p>Tổng lượt khám trong kỳ: <b>{bsc.internalProcess?.totalVisits || 0} lượt</b></p>
                      <p>Tỷ lệ khép vòng chuyển tuyến: <b>{bsc.internalProcess?.referralCloseRate != null ? `${bsc.internalProcess.referralCloseRate}%` : 'Chưa có phiếu'}</b></p>
                      <p>Cảnh báo đỏ đang mở: <b>{bsc.internalProcess?.openRedAlerts || 0}</b></p>
                    </Card>
                  </Col>
                  <Col xs={24} md={12}>
                    <Card title="4. Góc nhìn Học hỏi & Phát triển" size="small">
                      <p>Nhân sự đang hoạt động: <b>{bsc.learningGrowth?.activeStaff || 0} nhân sự</b></p>
                      <p>Bảng lương 3P đã lập kỳ này: <b>{payrolls.length} bảng lương</b></p>
                    </Card>
                  </Col>
                </Row>
              ),
            },
            {
              key: 'payroll3p',
              label: `Bảng công & Lương 3P (${payrolls.length})`,
              children: (
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <span className="dcp-muted">Tổng hợp ngày công từ Chấm công ca trực &amp; lượt khám + doanh thu bác sĩ kỳ {periodMonth}.</span>
                    <Button type="primary" icon={<CalculatorOutlined />} onClick={runPayroll}>
                      Tính tự động bảng lương 3P kỳ {periodMonth}
                    </Button>
                  </div>
                  <Table
                    size="small"
                    rowKey="id"
                    dataSource={payrolls}
                    pagination={{ pageSize: 12 }}
                    columns={[
                      { title: 'Nhân sự', render: (_, r) => <div><b>{r.staffName}</b><div className="dcp-muted" style={{ fontSize: 11 }}>{r.roleName}</div></div> },
                      { title: 'Ngày công', dataIndex: 'workedDays', width: 90, align: 'center' },
                      { title: 'Lượt khám', dataIndex: 'completedVisits', width: 90, align: 'center' },
                      { title: 'Doanh thu tạo ra', dataIndex: 'generatedRevenue', align: 'right', render: vnd },
                      { title: 'P1 (Cơ bản)', dataIndex: 'p1Amount', align: 'right', render: vnd },
                      { title: 'P2 (Phụ cấp)', dataIndex: 'p2Amount', align: 'right', render: vnd },
                      { title: 'P3 (Hiệu suất)', dataIndex: 'p3Amount', align: 'right', render: vnd },
                      { title: 'Tổng lĩnh', dataIndex: 'totalSalary', align: 'right', render: (v) => <b>{vnd(v)}</b> },
                      { title: 'Trạng thái', dataIndex: 'status', render: (v) => <Tag color={PAYROLL_STATUS_META[v]?.color}>{PAYROLL_STATUS_META[v]?.label || v}</Tag> },
                      {
                        title: '',
                        width: 150,
                        render: (_, r) => (
                          <Space size={4}>
                            {r.status === 'DRAFT' && <Button size="small" onClick={() => changePayrollStatus(r, 'CONFIRMED')}>Duyệt</Button>}
                            {r.status === 'CONFIRMED' && <Button size="small" type="primary" onClick={() => changePayrollStatus(r, 'PAID')}>Đã chi</Button>}
                          </Space>
                        ),
                      },
                    ]}
                  />
                  <h4>Cấu hình hệ số Lương 3P theo nhân sự</h4>
                  <Table
                    size="small"
                    rowKey="staffId"
                    dataSource={salaryConfigs}
                    pagination={{ pageSize: 8 }}
                    columns={[
                      { title: 'Mã NV', dataIndex: 'staffCode', width: 90 },
                      { title: 'Họ tên', dataIndex: 'fullName' },
                      { title: 'P1 Lương cơ bản', dataIndex: 'p1BaseSalary', align: 'right', render: vnd },
                      { title: 'P2 Phụ cấp', dataIndex: 'p2PositionAllowance', align: 'right', render: vnd },
                      { title: 'P3 / lượt khám', dataIndex: 'p3VisitCommission', align: 'right', render: vnd },
                      { title: 'P3 % doanh thu', dataIndex: 'p3RevenuePercent', width: 110, align: 'center', render: (v) => `${v}%` },
                      {
                        title: '',
                        width: 90,
                        render: (_, r) => (
                          <Button size="small" onClick={() => { setCfgModal(r); cfgForm.setFieldsValue(r); }}>Cấu hình</Button>
                        ),
                      },
                    ]}
                  />
                </Space>
              ),
            },
            {
              key: 'crm',
              label: `CRM Chăm sóc (${crm.campaigns?.length || 0})`,
              children: (
                <Space orientation="vertical" size={12} style={{ width: '100%' }}>
                  <Row gutter={[12, 12]}>
                    {(crm.segments || []).map((seg) => (
                      <Col xs={12} md={6} key={seg.key}>
                        <Card size="small">
                          <Statistic title={seg.label} value={seg.count} prefix={<LineChartOutlined />} />
                        </Card>
                      </Col>
                    ))}
                  </Row>
                  <div style={{ textAlign: 'right' }}>
                    <Button type="primary" icon={<PlusOutlined />} onClick={() => setCrmModal(true)}>
                      Tạo &amp; gửi chiến dịch chăm sóc
                    </Button>
                  </div>
                  <Table
                    size="small"
                    rowKey="id"
                    dataSource={crm.campaigns || []}
                    pagination={{ pageSize: 10 }}
                    columns={[
                      { title: 'Mã', dataIndex: 'code', width: 120 },
                      { title: 'Tên chiến dịch', dataIndex: 'title' },
                      { title: 'Nhóm mục tiêu', dataIndex: 'segment', width: 170 },
                      { title: 'Kênh', dataIndex: 'channel', width: 130, render: (v) => <Tag color="blue">{v}</Tag> },
                      { title: 'Đã gửi / Tổng', render: (_, r) => `${r.sentCount}/${r.targetCount}` },
                      { title: 'Ngày tạo', dataIndex: 'createdAt', width: 110, render: ddmmyyyy },
                    ]}
                  />
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Modal title={`Thiết lập KPI & Hòa vốn · ${kpiModal?.branchName || ''}`} open={!!kpiModal} forceRender onCancel={() => setKpiModal(null)} onOk={saveKpi} okText="Lưu" cancelText="Hủy">
        <Form form={kpiForm} layout="vertical" size="small">
          <Form.Item name="branchId" hidden><Input /></Form.Item>
          <Form.Item name="revenueTarget" label="Mục tiêu doanh thu tháng (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="visitTarget" label="Mục tiêu lượt khám" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={12}><Form.Item name="newHouseholdTarget" label="Mục tiêu hộ mới" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Row gutter={12}>
            <Col span={14}><Form.Item name="fixedCost" label="Định phí chi nhánh/tháng (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={10}><Form.Item name="variableCostRate" label="Biến phí (%)" rules={[{ required: true }]}><InputNumber min={0} max={99} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>

      <Modal title={`Cấu hình Lương 3P · ${cfgModal?.fullName || ''}`} open={!!cfgModal} forceRender onCancel={() => setCfgModal(null)} onOk={saveSalaryCfg} okText="Lưu" cancelText="Hủy">
        <Form form={cfgForm} layout="vertical" size="small">
          <Form.Item name="p1BaseSalary" label="P1 Lương cơ bản theo công chuẩn (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="p2PositionAllowance" label="P2 Phụ cấp trách nhiệm (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="p3VisitCommission" label="P3 Thưởng / lượt khám (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={12}><Form.Item name="p3RevenuePercent" label="P3 Hoa hồng doanh thu (%)" rules={[{ required: true }]}><InputNumber min={0} max={100} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Form.Item name="standardWorkDays" label="Số ngày công chuẩn / tháng" rules={[{ required: true }]}><InputNumber min={1} max={31} style={{ width: '100%' }} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Tạo & Gửi chiến dịch CRM" open={crmModal} forceRender onCancel={() => setCrmModal(false)} onOk={sendCampaign} okText="Phát hành" cancelText="Hủy" okButtonProps={{ icon: <SendOutlined /> }}>
        <Form form={crmForm} layout="vertical" size="small" initialValues={{ segment: 'ALL_MEMBERS', channel: 'IN_APP_CHAT' }}>
          <Form.Item name="title" label="Tên chiến dịch" rules={[{ required: true }]}><Input placeholder="VD: Nhắc khám định kỳ quý IV" /></Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="segment" label="Nhóm mục tiêu" rules={[{ required: true }]}>
                <Select options={(crm.segments || []).map((s) => ({ value: s.key, label: `${s.label} (${s.count})` }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="channel" label="Kênh thực hiện" rules={[{ required: true }]}>
                <Select options={[
                  { value: 'IN_APP_CHAT', label: 'Tin nhắn trong App D-CARE' },
                  { value: 'CALL_LIST', label: 'Danh sách điều dưỡng gọi điện' },
                ]} />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="messageTemplate" label="Nội dung lời nhắc" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="D-CARE kính mời gia đình kiểm tra sức khỏe định kỳ..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
