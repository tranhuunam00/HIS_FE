import { useCallback, useEffect, useState } from 'react';
import { App, Button, DatePicker, Empty, Form, Input, InputNumber, Modal, Select, Table } from 'antd';
import { careService } from '../../../services/careService';
import { TOOLS as WEBSITE_SCREENING_TOOLS } from '../../website/data/screeningTools';
import { TIER, apiError, ddmmyyyy } from '../careUtils';
import '../care.css';

const LEVEL = { LOW: { label: 'Thấp', pill: 'green' }, MEDIUM: { label: 'Trung bình', pill: 'amber' }, HIGH: { label: 'Cao', pill: 'red' } };
const SOURCE = { CLINIC: 'Phòng khám ghi nhận', SELF_DECLARED: 'Người bệnh tự khai' };
const COMMON_VACCINES = [
  ['FLU', 'Cúm mùa'],
  ['JE', 'Viêm não Nhật Bản'],
  ['MR', 'Sởi – Rubella'],
  ['5IN1', 'Bạch hầu – Ho gà – Uốn ván – Bại liệt – Hib'],
  ['HPV', 'HPV'],
  ['PCV', 'Phế cầu'],
  ['HEPB', 'Viêm gan B'],
  ['COVID', 'COVID-19'],
];
const SCREEN_TOOLS = [
  ...WEBSITE_SCREENING_TOOLS.map((t) => [t.id, t.title]),
  ['phq9', 'Sàng lọc trầm cảm (PHQ-9)'],
];

/** Tiêm chủng & tầm soát theo hộ gia đình. */
export default function PreventionPage() {
  const { message } = App.useApp();
  const [households, setHouseholds] = useState([]);
  const [household, setHousehold] = useState(null);
  const [patientId, setPatientId] = useState(null);
  const [vaccines, setVaccines] = useState([]);
  const [screens, setScreens] = useState([]);
  const [modal, setModal] = useState(null);
  const [form] = Form.useForm();

  useEffect(() => {
    careService
      .getPanel()
      .then((d) => setHouseholds(d.households || []))
      .catch((err) => message.error(apiError(err, 'Không tải được danh sách hộ')));
  }, [message]);

  const openHousehold = async (h) => {
    try {
      const full = await careService.getHousehold(h.id);
      setHousehold(full);
      const first = full.members.find((m) => m.patientId);
      setPatientId(first?.patientId || null);
    } catch (err) {
      message.error(apiError(err, 'Không tải được hộ'));
    }
  };

  const loadPatient = useCallback(async () => {
    if (!patientId) return;
    const [v, s] = await Promise.all([careService.listVaccinations(patientId), careService.listScreenings(patientId)]);
    setVaccines(v);
    setScreens(s);
  }, [patientId]);

  useEffect(() => {
    Promise.resolve().then(loadPatient).catch((err) => message.error(apiError(err, 'Không tải được dữ liệu dự phòng')));
  }, [loadPatient, message]);

  const submit = async () => {
    const v = await form.validateFields();
    try {
      if (modal === 'vaccine') {
        const [code, name] = COMMON_VACCINES.find(([c]) => c === v.vaccineCode) || [v.vaccineCode, v.vaccineCode];
        await careService.addVaccination(patientId, {
          vaccineCode: code,
          vaccineName: name,
          doseNo: v.doseNo,
          administeredAt: v.administeredAt.format('YYYY-MM-DD'),
          place: v.place,
        });
      } else {
        const [toolId, toolName] = SCREEN_TOOLS.find(([id]) => id === v.toolId);
        await careService.addScreening(patientId, { toolId, toolName, score: v.score, level: v.level, summary: v.summary });
      }
      message.success('Đã ghi nhận');
      setModal(null);
      form.resetFields();
      loadPatient();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được'));
    }
  };

  const members = (household?.members || []).filter((m) => m.patientId);

  return (
    <div className="dcp">
      <div className="dcp-head">
        <div>
          <div className="dcp-head__eyebrow">Dự phòng theo hộ gia đình</div>
          <h1 className="dcp-head__title">Tiêm chủng &amp; tầm soát</h1>
        </div>
      </div>
      <div className="dcp-grid" style={{ gridTemplateColumns: 'minmax(260px, 0.8fr) minmax(0, 2fr)' }}>
        <div className="dcp-card" style={{ alignSelf: 'start' }}>
          <div className="dcp-card__title" style={{ marginBottom: 8 }}>
            Hộ đang phụ trách
          </div>
          {households.length === 0 && <Empty description="Chưa có hộ" />}
          {households.map((h) => (
            <div
              key={h.id}
              className="dcp-list-row"
              style={{ cursor: 'pointer', background: household?.id === h.id ? '#eef9f7' : undefined, padding: '10px 8px', borderRadius: 8 }}
              onClick={() => openHousehold(h)}
            >
              <div>
                <div className="dcp-list-row__title">{h.name}</div>
                <div className="dcp-list-row__sub">{h.memberCount} thành viên</div>
              </div>
              <span className={`dcp-pill dcp-pill--${TIER[h.tier].pill}`}>{TIER[h.tier].label}</span>
            </div>
          ))}
        </div>

        <div className="dcp-stack">
          {!household ? (
            <div className="dcp-card">
              <Empty description="Chọn một hộ để xem lịch tiêm và kết quả tầm soát" />
            </div>
          ) : (
            <>
              <div className="dcp-card">
                <div className="dcp-segment">
                  {members.map((m) => (
                    <button key={m.id} type="button" className={patientId === m.patientId ? 'is-active' : ''} onClick={() => setPatientId(m.patientId)}>
                      {m.patient?.fullName || m.displayName}
                    </button>
                  ))}
                </div>
              </div>
              <div className="dcp-card">
                <div className="dcp-card__head">
                  <span className="dcp-card__title">Sổ tiêm chủng</span>
                  <Button type="primary" onClick={() => setModal('vaccine')} disabled={!patientId}>
                    + Ghi nhận mũi tiêm
                  </Button>
                </div>
                <Table
                  className="dcp-table"
                  size="small"
                  rowKey="id"
                  pagination={false}
                  dataSource={vaccines}
                  columns={[
                    { title: 'Vắc xin', dataIndex: 'vaccineName', render: (v) => <span className="dcp-strong">{v}</span> },
                    { title: 'Mũi', dataIndex: 'doseNo', width: 60 },
                    { title: 'Ngày tiêm', dataIndex: 'administeredAt', width: 110, render: ddmmyyyy },
                    { title: 'Nơi tiêm', dataIndex: 'place' },
                    { title: 'Nguồn', dataIndex: 'source', render: (s) => <span className={`dcp-pill dcp-pill--${s === 'CLINIC' ? 'mint' : 'outline'}`}>{SOURCE[s]}</span> },
                  ]}
                />
              </div>
              <div className="dcp-card">
                <div className="dcp-card__head">
                  <span className="dcp-card__title">Kết quả tầm soát / tự sàng lọc</span>
                  <Button onClick={() => setModal('screen')} disabled={!patientId}>
                    + Thêm kết quả
                  </Button>
                </div>
                <Table
                  className="dcp-table"
                  size="small"
                  rowKey="id"
                  pagination={false}
                  dataSource={screens}
                  columns={[
                    { title: 'Công cụ', dataIndex: 'toolName', render: (v) => <span className="dcp-strong">{v}</span> },
                    { title: 'Điểm', dataIndex: 'score', width: 70 },
                    { title: 'Mức nguy cơ', dataIndex: 'level', width: 120, render: (l) => <span className={`dcp-pill dcp-pill--${LEVEL[l]?.pill}`}>{LEVEL[l]?.label || l}</span> },
                    { title: 'Kết luận', dataIndex: 'summary' },
                    { title: 'Ngày', dataIndex: 'createdAt', width: 100, render: ddmmyyyy },
                  ]}
                />
              </div>
            </>
          )}
        </div>
      </div>

      <Modal title={modal === 'vaccine' ? 'Ghi nhận mũi tiêm' : 'Thêm kết quả tầm soát'} open={!!modal} onCancel={() => setModal(null)} onOk={submit} okText="Lưu" cancelText="Huỷ" destroyOnHidden>
        <Form form={form} layout="vertical">
          {modal === 'vaccine' ? (
            <>
              <Form.Item name="vaccineCode" label="Vắc xin" rules={[{ required: true, message: 'Chọn vắc xin' }]}>
                <Select options={COMMON_VACCINES.map(([v, l]) => ({ value: v, label: l }))} />
              </Form.Item>
              <Form.Item name="doseNo" label="Mũi số" initialValue={1}>
                <InputNumber min={1} max={10} />
              </Form.Item>
              <Form.Item name="administeredAt" label="Ngày tiêm" rules={[{ required: true, message: 'Chọn ngày' }]}>
                <DatePicker format="DD/MM/YYYY" />
              </Form.Item>
              <Form.Item name="place" label="Nơi tiêm" initialValue="D-CARE">
                <Input />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item name="toolId" label="Công cụ" rules={[{ required: true, message: 'Chọn công cụ' }]}>
                <Select options={SCREEN_TOOLS.map(([v, l]) => ({ value: v, label: l }))} />
              </Form.Item>
              <Form.Item name="score" label="Điểm">
                <InputNumber min={0} />
              </Form.Item>
              <Form.Item name="level" label="Mức nguy cơ" rules={[{ required: true, message: 'Chọn mức' }]}>
                <Select options={Object.entries(LEVEL).map(([v, x]) => ({ value: v, label: x.label }))} />
              </Form.Item>
              <Form.Item name="summary" label="Kết luận" rules={[{ required: true, message: 'Nhập kết luận' }]}>
                <Input />
              </Form.Item>
            </>
          )}
        </Form>
      </Modal>
    </div>
  );
}
