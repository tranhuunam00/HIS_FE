import { useCallback, useEffect, useState } from 'react';
import { App, Button, Form, Input, InputNumber, Modal, Switch, Table } from 'antd';
import { realtimeService } from '../../../services/expansionService';
import { apiError } from '../careUtils';

/** Mục 3.2 – quản trị viên rà soát danh mục bệnh được khám từ xa (người bệnh chỉ chọn được mục đang bật). */
export default function TelehealthConditionsModal({ open, onClose, canEdit }) {
  const { message } = App.useApp();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await realtimeService.listTelehealthConditions());
    } catch (err) {
      message.error(apiError(err, 'Không tải được danh mục'));
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    if (open) Promise.resolve().then(load);
  }, [open, load]);

  const startEdit = (row) => {
    setEditing(row || {});
    form.setFieldsValue(row || { code: '', name: '', groupName: '', note: '', isActive: true, sortOrder: (rows.length + 1) * 10 });
  };

  const save = async () => {
    const values = await form.validateFields();
    setSaving(true);
    try {
      const body = { ...values, code: values.code.trim().toUpperCase() };
      if (editing?.id) await realtimeService.updateTelehealthCondition(editing.id, body);
      else await realtimeService.createTelehealthCondition(body);
      message.success('Đã lưu danh mục');
      setEditing(null);
      load();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (row, isActive) => {
    try {
      await realtimeService.updateTelehealthCondition(row.id, { code: row.code, name: row.name, isActive });
      load();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được'));
    }
  };

  return (
    <Modal open={open} onCancel={onClose} footer={null} width={760} title="Danh mục bệnh được khám từ xa">
      <div className="dcp-muted" style={{ marginBottom: 10 }}>
        Người bệnh phải chọn 1 mục đang bật và đồng ý điều khoản trước khi gọi bác sĩ. Danh sách khởi tạo chỉ là gợi ý – rà soát theo quy định hiện hành.
      </div>
      {canEdit && (
        <Button type="primary" style={{ marginBottom: 10 }} onClick={() => startEdit(null)}>
          + Thêm bệnh
        </Button>
      )}
      <Table
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={rows}
        pagination={false}
        scroll={{ y: 420 }}
        columns={[
          { title: 'Mã', dataIndex: 'code', width: 80 },
          { title: 'Tên bệnh / nhóm bệnh', dataIndex: 'name' },
          { title: 'Nhóm', dataIndex: 'groupName', width: 180, render: (v) => v || '—' },
          {
            title: 'Đang bật',
            dataIndex: 'isActive',
            width: 90,
            render: (v, r) => <Switch size="small" checked={v} disabled={!canEdit} onChange={(next) => toggle(r, next)} />,
          },
          ...(canEdit ? [{ title: '', width: 60, render: (_, r) => <Button size="small" type="link" onClick={() => startEdit(r)}>Sửa</Button> }] : []),
        ]}
      />
      <Modal
        open={!!editing}
        title={editing?.id ? `Sửa ${editing.code}` : 'Thêm bệnh vào danh mục'}
        onCancel={() => setEditing(null)}
        onOk={save}
        confirmLoading={saving}
        okText="Lưu"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="Mã (ICD-10 hoặc mã nội bộ)" rules={[{ required: true, pattern: /^[A-Za-z0-9.]{1,20}$/, message: 'Chữ, số, dấu chấm; tối đa 20 ký tự' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="name" label="Tên bệnh / nhóm bệnh" rules={[{ required: true, max: 255 }]}>
            <Input />
          </Form.Item>
          <Form.Item name="groupName" label="Nhóm hiển thị" rules={[{ max: 100 }]}>
            <Input placeholder="VD: Tim mạch – chuyển hóa" />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú cho bác sĩ">
            <Input.TextArea rows={2} maxLength={1000} />
          </Form.Item>
          <Form.Item name="sortOrder" label="Thứ tự">
            <InputNumber min={0} />
          </Form.Item>
          <Form.Item name="isActive" label="Đang bật" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </Modal>
  );
}
