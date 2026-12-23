import { useState } from 'react';
import { App, AutoComplete, DatePicker, Form, Input, InputNumber, Modal, Select, TimePicker } from 'antd';
import dayjs from 'dayjs';
import { homeVisitService } from '../../../services/homeVisitService';
import { patientService } from '../../../services/patientService';
import { apiError } from '../careUtils';

/** Lập kế hoạch chăm sóc nhiều buổi tại nhà – hệ thống tạo sẵn từng buổi. */
export default function CarePlanModal({ open, branches, services, onClose, onCreated }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [patientOptions, setPatientOptions] = useState([]);
  const [patientId, setPatientId] = useState(null);
  const [saving, setSaving] = useState(false);

  const search = async (q) => {
    if (!q || q.length < 2) return setPatientOptions([]);
    const res = await patientService.getPatients(q).catch(() => []);
    const items = Array.isArray(res) ? res : res?.items || res?.data || [];
    setPatientOptions(items.slice(0, 20).map((p) => ({ value: p.id, label: `${p.fullName} · ${p.patientCode}`, address: p.address, phone: p.phone })));
  };

  const submit = async () => {
    if (!patientId) return message.warning('Chọn người bệnh');
    const v = await form.validateFields();
    setSaving(true);
    try {
      const plan = await homeVisitService.createPlan({
        patientId,
        branchId: v.branchId,
        serviceType: v.serviceType,
        title: v.title,
        totalSessions: v.totalSessions,
        intervalDays: v.intervalDays,
        startDate: v.startDate.format('YYYY-MM-DD'),
        startTime: v.startTime.format('HH:mm'),
        address: v.address,
        contactPhone: v.contactPhone || undefined,
        note: v.note || undefined,
      });
      message.success(`Đã tạo kế hoạch ${plan.totalSessions} buổi – phân công đội cho từng buổi trong danh sách`);
      form.resetFields();
      setPatientId(null);
      onCreated();
    } catch (err) {
      message.error(apiError(err, 'Không tạo được kế hoạch'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Lập kế hoạch chăm sóc nhiều buổi tại nhà" onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Tạo kế hoạch" width={560}>
      <Form form={form} layout="vertical" initialValues={{ totalSessions: 5, intervalDays: 1, startTime: dayjs('08:00', 'HH:mm') }}>
        <Form.Item label="Người bệnh" required>
          <AutoComplete
            options={patientOptions}
            onSearch={search}
            onSelect={(id, opt) => {
              setPatientId(id);
              form.setFieldsValue({ address: opt.address || form.getFieldValue('address'), contactPhone: opt.phone || '' });
            }}
            placeholder="Gõ tên / mã / SĐT người bệnh"
          />
        </Form.Item>
        <Form.Item name="branchId" label="Chi nhánh phụ trách" rules={[{ required: true }]}>
          <Select options={branches.map((b) => ({ value: b.id, label: b.name }))} />
        </Form.Item>
        <Form.Item name="serviceType" label="Dịch vụ" rules={[{ required: true }]}>
          <Select options={services.map((s) => ({ value: s.code, label: s.label }))} />
        </Form.Item>
        <Form.Item name="title" label="Tên kế hoạch" rules={[{ required: true, min: 3, max: 255 }]}>
          <Input placeholder="VD: Thay băng vết mổ 10 buổi" />
        </Form.Item>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Form.Item name="totalSessions" label="Số buổi" rules={[{ required: true }]}><InputNumber min={1} max={60} /></Form.Item>
          <Form.Item name="intervalDays" label="Cách nhau (ngày)" rules={[{ required: true }]}><InputNumber min={1} max={60} /></Form.Item>
          <Form.Item name="startDate" label="Buổi đầu" rules={[{ required: true }]}>
            <DatePicker format="DD/MM/YYYY" disabledDate={(d) => d && d < dayjs().startOf('day')} />
          </Form.Item>
          <Form.Item name="startTime" label="Giờ" rules={[{ required: true }]}><TimePicker format="HH:mm" minuteStep={15} /></Form.Item>
        </div>
        <Form.Item name="address" label="Địa chỉ" rules={[{ required: true, min: 5, max: 500 }]}><Input /></Form.Item>
        <Form.Item name="contactPhone" label="SĐT liên hệ"><Input /></Form.Item>
        <Form.Item name="note" label="Ghi chú chuyên môn"><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
      </Form>
    </Modal>
  );
}
