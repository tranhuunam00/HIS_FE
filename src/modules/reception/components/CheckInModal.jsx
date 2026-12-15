import { useEffect, useState } from 'react';
import { Modal, Form, Input, InputNumber, Row, Col, message, Radio, Collapse, Typography } from 'antd';
import { UserOutlined } from '@ant-design/icons';
import { visitService } from '../../../services/visitService';
import { PRIORITY_META } from '../../../constants/status';
import { BRAND } from '../../../constants/brand';
import { formatDateTime } from '../../../utils/format';

const { Text } = Typography;

const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const printTicket = (visit, patientName) => {
  const w = window.open('', '_blank');
  if (!w) {
    message.warning('Trình duyệt đang chặn cửa sổ in. Hãy cho phép popup để in phiếu.');
    return;
  }
  const meta = PRIORITY_META[visit.priorityLevel] || PRIORITY_META.REGULAR;
  w.document.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu tiếp nhận</title>
    <style>
      body{font-family:Arial,sans-serif;text-align:center;padding:16px;width:280px;margin:0 auto;color:#1f1f1f}
      .t{border:1px dashed #999;padding:14px;border-radius:8px}
      h3{margin:0;font-size:16px;color:#237804}
      .sub{margin:2px 0 8px;font-size:12px;color:#595959}
      .badge{display:inline-block;padding:2px 10px;border-radius:10px;font-size:11px;font-weight:700;color:#fff;background:${meta.hex}}
      .num{font-size:56px;font-weight:700;margin:8px 0;color:${meta.hex}}
      p{margin:3px 0;font-size:12px;text-align:left}
      .ft{margin-top:12px;font-size:10px;color:#8c8c8c;border-top:1px dashed #ccc;padding-top:8px}
    </style></head><body>
    <div class="t"><h3>${escapeHtml(BRAND.NAME)}</h3><div class="sub">Phiếu tiếp nhận &amp; số thứ tự</div>
      <span class="badge">${escapeHtml(meta.label.toUpperCase())}</span>
      <div class="num">${escapeHtml(visit.queueCode || visit.queueNumber)}</div>
      <p><b>Mã lượt khám:</b> ${escapeHtml(visit.visitCode)}</p>
      <p><b>Bệnh nhân:</b> ${escapeHtml(String(patientName).toUpperCase())}</p>
      <p>Vui lòng chờ gọi số trên màn hình và đến phòng khám được hướng dẫn.</p>
      <div class="ft">Tiếp nhận lúc ${escapeHtml(formatDateTime(new Date()))}</div>
    </div>
    <script>window.onload=function(){window.print();setTimeout(function(){window.close()},300)}</script>
    </body></html>`);
  w.document.close();
};

/** Đối tượng được ưu tiên theo tuổi (Luật KBCB 2023): trẻ em dưới 6 tuổi, người từ 75 tuổi trở lên. */
function agePriorityHint(dob, now = new Date()) {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  if (age < 6) return `Trẻ em ${age} tuổi (dưới 6 tuổi) thuộc diện ưu tiên`;
  if (age >= 75) return `Người cao tuổi ${age} tuổi (từ 75 tuổi) thuộc diện ưu tiên`;
  return null;
}

export default function CheckInModal({ visible, onCancel, onSuccess, appointment, patient, branchId }) {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const ageHint = agePriorityHint((appointment?.patient || patient)?.dob);

  useEffect(() => {
    if (!visible) return;
    form.resetFields();
    if (appointment) {
      form.setFieldsValue({ patientId: appointment.patientId, reason: appointment.notes || '', priorityLevel: 'PRIORITY' });
    } else if (patient) {
      form.setFieldsValue({ patientId: patient.id, priorityLevel: agePriorityHint(patient.dob) ? 'PRIORITY' : 'REGULAR' });
    }
  }, [visible, appointment, patient, form]);

  const handleSubmit = async () => {
    try {
      setLoading(true);
      const values = await form.validateFields();
      const result = await visitService.checkIn({
        branchId,
        patientId: values.patientId,
        appointmentId: appointment?.id || undefined,
        reason: values.reason,
        priorityLevel: values.priorityLevel,
        pulse: values.pulse,
        bloodPressure: values.bloodPressure,
        temperature: values.temperature,
        weight: values.weight,
        height: values.height,
      });
      message.success(`Đã tiếp nhận · số thứ tự ${result.queueCode || result.queueNumber}`);
      printTicket(result, appointment?.patient?.fullName || patient?.fullName || 'Bệnh nhân');
      onSuccess(result);
      onCancel();
    } catch (err) {
      if (err?.errorFields) return;
      console.error(err);
      message.error(err.response?.data?.message || 'Tiếp nhận thất bại');
    } finally {
      setLoading(false);
    }
  };

  const p = appointment?.patient || patient || {};

  return (
    <Modal
      title="Tiếp nhận & cấp số thứ tự"
      open={visible}
      onCancel={onCancel}
      onOk={handleSubmit}
      confirmLoading={loading}
      width={520}
      okText="Tiếp nhận & in số"
      cancelText="Hủy"
      destroyOnHidden
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          marginBottom: 12,
          borderRadius: 6,
          background: '#f6ffed',
          border: '1px solid #d9f7be',
        }}
      >
        <UserOutlined style={{ color: '#237804' }} />
        <div style={{ lineHeight: 1.3 }}>
          <div style={{ fontWeight: 600 }}>{p.fullName}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {[p.patientCode, p.phone].filter(Boolean).join(' · ')}
            {appointment && ' · Có lịch hẹn'}
          </Text>
        </div>
      </div>

      <Form form={form} layout="vertical">
        <Form.Item name="patientId" hidden>
          <Input />
        </Form.Item>

        <Form.Item name="priorityLevel" label="Mức ưu tiên" rules={[{ required: true, message: 'Chọn mức ưu tiên' }]} extra={ageHint}>
          <Radio.Group buttonStyle="solid" optionType="button" style={{ display: 'flex' }}>
            {['REGULAR', 'PRIORITY', 'EMERGENCY'].map((key) => (
              <Radio.Button key={key} value={key} style={{ flex: 1, textAlign: 'center' }}>
                {PRIORITY_META[key].label}
              </Radio.Button>
            ))}
          </Radio.Group>
        </Form.Item>

        <Form.Item name="reason" label="Lý do đến khám" rules={[{ required: true, message: 'Nhập lý do đến khám' }]}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} placeholder="Ví dụ: đau bụng 2 ngày, sốt nhẹ, khám sức khỏe định kỳ" />
        </Form.Item>

        <Collapse
          size="small"
          ghost
          items={[
            {
              key: 'vitals',
              label: <Text type="secondary">Sinh hiệu ban đầu (không bắt buộc)</Text>,
              children: (
                <Row gutter={8}>
                  <Col span={8}>
                    <Form.Item name="pulse" label="Mạch (lần/phút)">
                      <InputNumber placeholder="80" style={{ width: '100%' }} min={30} max={250} />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="bloodPressure" label="Huyết áp (mmHg)">
                      <Input placeholder="120/80" />
                    </Form.Item>
                  </Col>
                  <Col span={8}>
                    <Form.Item name="temperature" label="Nhiệt độ (°C)">
                      <InputNumber placeholder="36.5" style={{ width: '100%' }} min={34} max={43} step={0.1} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="weight" label="Cân nặng (kg)">
                      <InputNumber placeholder="62.5" style={{ width: '100%' }} min={1} max={300} step={0.1} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="height" label="Chiều cao (cm)">
                      <InputNumber placeholder="165" style={{ width: '100%' }} min={30} max={250} step={0.5} />
                    </Form.Item>
                  </Col>
                </Row>
              ),
            },
          ]}
        />
      </Form>
    </Modal>
  );
}
