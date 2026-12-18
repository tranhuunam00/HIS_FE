import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Col, DatePicker, Form, Input, InputNumber, Modal, Progress, Row, Select, Space, Statistic, Table, Tabs, Tag } from 'antd';
import { CopyOutlined, DownloadOutlined, FileTextOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { corporateService } from '../../../services/expansionService';
import { orgService } from '../../../services/orgService';
import { parseCsvLineSafe, parseSpreadsheetFile } from '../../../utils/spreadsheet';
import { apiError, ddmmyyyy } from '../../care/careUtils';
import '../../care/care.css';

const GRADE_OPTIONS = [
  { value: 'LOAI_1', label: 'Loại I (Rất khỏe)' },
  { value: 'LOAI_2', label: 'Loại II (Khỏe)' },
  { value: 'LOAI_3', label: 'Loại III (Trung bình)' },
  { value: 'LOAI_4', label: 'Loại IV (Yếu)' },
  { value: 'LOAI_5', label: 'Loại V (Rất yếu / Bệnh nặng)' },
];

const EXAM_STATUS = {
  PENDING: { label: 'Chưa khám', color: 'default' },
  CHECKED_IN: { label: 'Đang khám', color: 'blue' },
  COMPLETED: { label: 'Đã kết luận', color: 'green' },
};

/** Cổng DN KSK: Quản lý doanh nghiệp, hợp đồng khám đoàn, import CSV nhân viên & tổng hợp kết quả. */
export default function CorporateKskPage() {
  const { message } = App.useApp();
  const [clients, setClients] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [branches, setBranches] = useState([]);
  const [selectedContractId, setSelectedContractId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  const [clientModal, setClientModal] = useState(false);
  const [contractModal, setContractModal] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [editRow, setEditRow] = useState(null);
  const [csvText, setCsvText] = useState('');

  const [clientForm] = Form.useForm();
  const [contractForm] = Form.useForm();
  const [resultForm] = Form.useForm();

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [cls, cons, brs] = await Promise.all([
        corporateService.listClients(),
        corporateService.listContracts(),
        orgService.getBranches(),
      ]);
      setClients(cls || []);
      setContracts(cons || []);
      setBranches(brs || []);
      if (!selectedContractId && cons?.length) {
        setSelectedContractId(cons[0].id);
      }
    } catch (err) {
      message.error(apiError(err, 'Không tải được dữ liệu KSK doanh nghiệp'));
    } finally {
      setLoading(false);
    }
  }, [message, selectedContractId]);

  const loadContractDetail = useCallback(async (cid) => {
    if (!cid) return setDetail(null);
    try {
      const d = await corporateService.getContractDetail(cid);
      setDetail(d);
    } catch (err) {
      message.error(apiError(err, 'Không tải được chi tiết hợp đồng'));
    }
  }, [message]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    if (selectedContractId) loadContractDetail(selectedContractId);
  }, [selectedContractId, loadContractDetail]);

  const saveClient = async () => {
    const v = await clientForm.validateFields();
    try {
      await corporateService.createClient(v);
      message.success('Đã thêm doanh nghiệp đối tác KSK');
      setClientModal(false);
      clientForm.resetFields();
      loadBase();
    } catch (err) {
      message.error(apiError(err, 'Không tạo được doanh nghiệp'));
    }
  };

  const saveContract = async () => {
    const v = await contractForm.validateFields();
    try {
      const created = await corporateService.createContract({
        corporateId: v.corporateId,
        branchId: v.branchId,
        title: v.title,
        packageName: v.packageName,
        examStartDate: v.dates[0].format('YYYY-MM-DD'),
        examEndDate: v.dates[1].format('YYYY-MM-DD'),
        unitPrice: v.unitPrice,
        notes: v.notes,
      });
      message.success(`Đã tạo hợp đồng ${created.contractCode}`);
      setContractModal(false);
      contractForm.resetFields();
      setSelectedContractId(created.id);
      loadBase();
    } catch (err) {
      message.error(apiError(err, 'Không tạo được hợp đồng'));
    }
  };

  const parseAndImport = async () => {
    if (!selectedContractId) return;
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length) return message.warning('Dán danh sách hoặc chọn file CSV trước');

    const rows = lines
      .filter((line, idx) => !(idx === 0 && /ho.?ten|full.?name|ma.?nv/i.test(line)))
      .map((line) => {
        const cols = parseCsvLineSafe(line);
        return {
          employeeCode: cols[0] || undefined,
          fullName: cols[1] || cols[0] || 'Chưa rõ tên',
          department: cols[2] || undefined,
          phone: cols[3] || undefined,
          gender: cols[4] || undefined,
          dob: cols[5] && /^\d{4}-\d{2}-\d{2}$/.test(cols[5]) ? cols[5] : undefined,
        };
      });

    try {
      const res = await corporateService.importExaminees(selectedContractId, rows);
      message.success(`Đã import ${res.imported} nhân viên vào đoàn khám`);
      setImportModal(false);
      setCsvText('');
      loadContractDetail(selectedContractId);
      loadBase();
    } catch (err) {
      message.error(apiError(err, 'Import danh sách thất bại'));
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      setCsvText(parsed);
      message.success(`Đã đọc tệp ${file.name}`);
    } catch (err) {
      message.error(err?.message || 'Không đọc được tệp bảng tính');
    } finally {
      e.target.value = '';
    }
  };

  const saveExamineeResult = async () => {
    const v = await resultForm.validateFields();
    try {
      await corporateService.updateExaminee(editRow.id, v);
      message.success('Đã cập nhật kết quả KSK');
      setEditRow(null);
      loadContractDetail(selectedContractId);
      loadBase();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được kết quả'));
    }
  };

  const exportCsvReport = () => {
    if (!detail?.examinees?.length) return;
    const headers = ['Ma NV', 'Ho ten', 'Phong ban', 'SDT', 'Trang thai', 'Ngay kham', 'BMI', 'Huyet ap', 'Phan loai', 'Ket luan'];
    const lines = [
      headers.join(','),
      ...detail.examinees.map((e) =>
        [e.employeeCode, e.fullName, e.department, e.phone, e.examStatus, e.examDate, e.bmiSummary, e.bpSummary, e.healthGrade, e.doctorConclusion]
          .map((cell) => `"${String(cell || '').replace(/"/g, '""')}"`)
          .join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bao_cao_KSK_${detail.contract.contractCode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyHrLink = (token) => {
    const link = `${window.location.origin}/corporate/ksk/${token}`;
    navigator.clipboard?.writeText(link);
    message.success('Đã sao chép link Cổng HR Doanh nghiệp');
  };

  const analytics = detail?.analytics;

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Khám sức khỏe doanh nghiệp · KSK Đoàn</div>
          <h1 className="dcp-head__title">Cổng Doanh nghiệp Khám sức khỏe (DN KSK)</h1>
        </div>
        <Space>
          <Button icon={<PlusOutlined />} onClick={() => setClientModal(true)}>Thêm Doanh nghiệp</Button>
          <Button
            type="primary"
            icon={<FileTextOutlined />}
            onClick={() => {
              contractForm.setFieldsValue({ branchId: branches[0]?.id, dates: [dayjs(), dayjs().add(7, 'day')], unitPrice: 1200000 });
              setContractModal(true);
            }}
          >
            Tạo Hợp đồng KSK
          </Button>
        </Space>
      </div>

      <div className="dcp-card">
        <Tabs
          items={[
            {
              key: 'contracts',
              label: `Hợp đồng & Đoàn khám (${contracts.length})`,
              children: (
                <Space orientation="vertical" size={14} style={{ width: '100%' }}>
                  <Row gutter={[12, 12]} align="middle">
                    <Col xs={24} md={10}>
                      <Select
                        style={{ width: '100%' }}
                        placeholder="Chọn hợp đồng KSK..."
                        value={selectedContractId}
                        onChange={setSelectedContractId}
                        options={contracts.map((c) => ({
                          value: c.id,
                          label: `${c.contractCode} · ${c.corporate?.companyName || ''} — ${c.title}`,
                        }))}
                      />
                    </Col>
                    {detail && (
                      <Col xs={24} md={14}>
                        <Space wrap>
                          <Button icon={<UploadOutlined />} onClick={() => setImportModal(true)}>Import nhân viên (Excel / CSV)</Button>
                          <Button icon={<DownloadOutlined />} onClick={exportCsvReport} disabled={!detail.examinees?.length}>Xuất báo cáo CSV</Button>
                          {detail.contract?.corporate?.accessToken && (
                            <Button icon={<CopyOutlined />} onClick={() => copyHrLink(detail.contract.corporate.accessToken)}>
                              Link HR Portal
                            </Button>
                          )}
                        </Space>
                      </Col>
                    )}
                  </Row>

                  {analytics && (
                    <Row gutter={[12, 12]}>
                      <Col xs={12} md={6}><Card size="small"><Statistic title="Tổng nhân sự đoàn" value={analytics.total} /></Card></Col>
                      <Col xs={12} md={6}><Card size="small"><Statistic title="Đã kết luận" value={analytics.completed} suffix={`/ ${analytics.total}`} /></Card></Col>
                      <Col xs={12} md={6}><Card size="small"><div><small className="dcp-muted">Tiến độ hoàn thành</small><Progress percent={analytics.completionRate} /></div></Card></Col>
                      <Col xs={12} md={6}>
                        <Card size="small">
                          <small className="dcp-muted">Phân loại I → V</small>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                            {GRADE_OPTIONS.map((g) => (
                              <Tag key={g.value}>{g.value.replace('LOAI_', 'L')}: {analytics.grades[g.value] || 0}</Tag>
                            ))}
                          </div>
                        </Card>
                      </Col>
                    </Row>
                  )}

                  <Table
                    size="small"
                    rowKey="id"
                    loading={loading}
                    dataSource={detail?.examinees || []}
                    pagination={{ pageSize: 15 }}
                    columns={[
                      { title: 'Mã NV', dataIndex: 'employeeCode', width: 95, render: (v) => v || '—' },
                      { title: 'Họ và tên', dataIndex: 'fullName', render: (v) => <b>{v}</b> },
                      { title: 'Phòng ban', dataIndex: 'department', width: 150, render: (v) => v || '—' },
                      { title: 'SĐT', dataIndex: 'phone', width: 115, render: (v) => v || '—' },
                      { title: 'Trạng thái', dataIndex: 'examStatus', width: 120, render: (v) => <Tag color={EXAM_STATUS[v]?.color}>{EXAM_STATUS[v]?.label || v}</Tag> },
                      { title: 'Phân loại', dataIndex: 'healthGrade', width: 100, render: (v) => (v ? <Tag color="blue">{v.replace('LOAI_', 'Loại ')}</Tag> : '—') },
                      { title: 'Kết luận bác sĩ', dataIndex: 'doctorConclusion', ellipsis: true },
                      {
                        title: '',
                        width: 110,
                        render: (_, r) => (
                          <Button
                            size="small"
                            onClick={() => {
                              setEditRow(r);
                              resultForm.setFieldsValue({
                                examStatus: r.examStatus === 'PENDING' ? 'COMPLETED' : r.examStatus,
                                bmiSummary: r.bmiSummary,
                                bpSummary: r.bpSummary,
                                healthGrade: r.healthGrade || 'LOAI_1',
                                doctorConclusion: r.doctorConclusion,
                                recommendations: r.recommendations,
                              });
                            }}
                          >
                            Nhập KQ
                          </Button>
                        ),
                      },
                    ]}
                  />
                </Space>
              ),
            },
            {
              key: 'clients',
              label: `Doanh nghiệp đối tác (${clients.length})`,
              children: (
                <Table
                  size="small"
                  rowKey="id"
                  dataSource={clients}
                  pagination={{ pageSize: 12 }}
                  columns={[
                    { title: 'Mã DN', dataIndex: 'code', width: 110 },
                    { title: 'Tên công ty', dataIndex: 'companyName', render: (v) => <b>{v}</b> },
                    { title: 'MST', dataIndex: 'taxCode', width: 130, render: (v) => v || '—' },
                    { title: 'Đầu mối HR', dataIndex: 'contactName', width: 160 },
                    { title: 'SĐT liên hệ', dataIndex: 'contactPhone', width: 120 },
                    { title: 'Ngày tạo', dataIndex: 'createdAt', width: 110, render: ddmmyyyy },
                    {
                      title: 'Cổng HR',
                      width: 150,
                      render: (_, r) => (
                        <Button size="small" icon={<CopyOutlined />} onClick={() => copyHrLink(r.accessToken)}>
                          Sao chép link HR
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>

      <Modal title="Thêm Doanh nghiệp đối tác KSK" open={clientModal} forceRender onCancel={() => setClientModal(false)} onOk={saveClient} okText="Lưu" cancelText="Hủy">
        <Form form={clientForm} layout="vertical" size="small">
          <Form.Item name="companyName" label="Tên doanh nghiệp" rules={[{ required: true }]}><Input /></Form.Item>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="taxCode" label="Mã số thuế"><Input /></Form.Item></Col>
            <Col span={12}><Form.Item name="contactPhone" label="SĐT đầu mối" rules={[{ required: true }]}><Input /></Form.Item></Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="contactName" label="Người phụ trách HR" rules={[{ required: true }]}><Input /></Form.Item></Col>
            <Col span={12}><Form.Item name="contactEmail" label="Email HR"><Input /></Form.Item></Col>
          </Row>
          <Form.Item name="address" label="Địa chỉ"><Input /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Tạo Hợp đồng khám sức khỏe định kỳ" open={contractModal} forceRender onCancel={() => setContractModal(false)} onOk={saveContract} okText="Tạo" cancelText="Hủy">
        <Form form={contractForm} layout="vertical" size="small">
          <Form.Item name="corporateId" label="Doanh nghiệp" rules={[{ required: true }]}>
            <Select showSearch optionFilterProp="label" options={clients.map((c) => ({ value: c.id, label: `${c.companyName} (${c.code})` }))} />
          </Form.Item>
          <Form.Item name="branchId" label="Chi nhánh phụ trách" rules={[{ required: true }]}>
            <Select options={branches.map((b) => ({ value: b.id, label: b.name }))} />
          </Form.Item>
          <Form.Item name="title" label="Tên đợt khám / Hợp đồng" rules={[{ required: true }]}><Input placeholder="VD: KSK Định kỳ Quý IV/2026" /></Form.Item>
          <Row gutter={12}>
            <Col span={14}><Form.Item name="packageName" label="Gói khám áp dụng" rules={[{ required: true }]}><Input placeholder="Gói KSK Nâng cao Thông tư 32" /></Form.Item></Col>
            <Col span={10}><Form.Item name="unitPrice" label="Đơn giá / người (₫)" rules={[{ required: true }]}><InputNumber min={0} style={{ width: '100%' }} /></Form.Item></Col>
          </Row>
          <Form.Item name="dates" label="Thời gian triển khai" rules={[{ required: true }]}><DatePicker.RangePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="notes" label="Ghi chú"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="Import danh sách nhân viên đoàn KSK (Excel .xlsx / CSV)" open={importModal} forceRender onCancel={() => setImportModal(false)} onOk={parseAndImport} okText="Import" cancelText="Hủy" width={640}>
        <Space orientation="vertical" style={{ width: '100%' }}>
          <p className="dcp-muted" style={{ margin: 0 }}>Chọn file Excel <code>.xlsx</code>, <code>.csv</code> hoặc dán từng dòng: <code>Mã NV, Họ tên, Phòng ban, SĐT, Giới tính, YYYY-MM-DD</code></p>
          <input type="file" accept=".xlsx,.csv,.txt" onChange={handleFileUpload} />
          <Input.TextArea
            rows={8}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'NV001, Nguyễn Văn A, Kỹ thuật, 0901234567, MALE, 1992-05-10\nNV002, Trần Thị B, Kế toán, 0907654321, FEMALE, 1995-11-20'}
          />
        </Space>
      </Modal>

      <Modal title={`Cập nhật kết quả KSK · ${editRow?.fullName || ''}`} open={!!editRow} forceRender onCancel={() => setEditRow(null)} onOk={saveExamineeResult} okText="Lưu kết quả" cancelText="Hủy">
        <Form form={resultForm} layout="vertical" size="small">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="examStatus" label="Trạng thái khám" rules={[{ required: true }]}>
                <Select options={Object.entries(EXAM_STATUS).map(([k, v]) => ({ value: k, label: v.label }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="healthGrade" label="Phân loại sức khỏe">
                <Select allowClear options={GRADE_OPTIONS} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}><Form.Item name="bmiSummary" label="Chỉ số BMI"><Input placeholder="22.4 (Bình thường)" /></Form.Item></Col>
            <Col span={12}><Form.Item name="bpSummary" label="Huyết áp"><Input placeholder="120/80 mmHg" /></Form.Item></Col>
          </Row>
          <Form.Item name="doctorConclusion" label="Kết luận tổng quát"><Input.TextArea rows={2} /></Form.Item>
          <Form.Item name="recommendations" label="Khuyến nghị theo dõi"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
