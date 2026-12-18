import { useCallback, useEffect, useState } from 'react';
import { Button, Descriptions, Flex, Form, Input, Modal, Select, Space, Table, Tag, Tooltip, message } from 'antd';
import { EditOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { SectionCard, FilterBar, FilterField, StatusTag } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { REGISTRATION_STATUS_META, SUPPORT_STATUS_META } from '../../../constants/status';
import { formatCurrency, formatDateTime } from '../../../utils/format';
import { SUPPORT_TOPIC_LABELS, apiError, labelOf, toOptions } from '../constants';
import FormRow from './FormRow';

const { TextArea } = Input;
const statusOptions = (meta) => Object.entries(meta).map(([value, m]) => ({ value, label: m.label }));
const REGISTRATION_STATUS_OPTIONS = statusOptions(REGISTRATION_STATUS_META);
const SUPPORT_STATUS_OPTIONS = statusOptions(SUPPORT_STATUS_META);
const TOPIC_OPTIONS = toOptions(SUPPORT_TOPIC_LABELS);
const PAGE_SIZE = 20;

/** Danh sách có bộ lọc dùng chung cho hai bảng yêu cầu. */
function useFilteredList(fetcher, errorText) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState({ q: '' });

  const load = useCallback(async (f) => {
    setLoading(true);
    try {
      const { q, ...rest } = f;
      setItems(await fetcher({ ...rest, q: q?.trim() || undefined }));
    } catch (err) {
      message.error(apiError(err, errorText));
    } finally {
      setLoading(false);
    }
  }, [fetcher, errorText]);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load({ q: '' })); }, [load]);
  return { items, loading, filter, setFilter, search: () => load(filter) };
}

/** Đăng ký gói thành viên gửi từ website: liên hệ, gán bác sĩ/chi nhánh, kích hoạt. */
export function RegistrationsTab({ canWrite, doctors, branches }) {
  const { items, loading, filter, setFilter, search } = useFilteredList(websiteAdminService.getRegistrations, 'Không tải được đăng ký gói');
  const [editing, setEditing] = useState(null);

  const columns = [
    { title: 'Mã', dataIndex: 'code', width: 120, fixed: 'left' },
    { title: 'Ngày gửi', dataIndex: 'createdAt', width: 120, render: formatDateTime },
    { title: 'Người đăng ký', dataIndex: 'fullName', width: 170 },
    { title: 'Điện thoại', dataIndex: 'phone', width: 110 },
    { title: 'Gói', dataIndex: 'packageName', width: 150 },
    { title: 'Thành viên', dataIndex: 'memberCount', width: 80, align: 'center' },
    { title: 'Báo giá', dataIndex: 'quotedAmount', width: 110, align: 'right', render: (v) => (v == null ? 'Liên hệ' : formatCurrency(v)) },
    { title: 'Thanh toán', dataIndex: 'paymentMethod', width: 120, render: (v) => v || '—' },
    { title: 'Bác sĩ', dataIndex: 'doctorName', width: 160, render: (v) => v || '—' },
    { title: 'Chi nhánh', dataIndex: 'branchName', width: 160, render: (v) => v || '—' },
    { title: 'Ghi chú khách', dataIndex: 'note', width: 180, ellipsis: { showTitle: false }, render: (v) => (v ? <Tooltip title={v}>{v}</Tooltip> : '—') },
    { title: 'Trạng thái', dataIndex: 'status', width: 120, render: (v) => <StatusTag status={v} meta={REGISTRATION_STATUS_META} /> },
    canWrite && { title: '', width: 40, fixed: 'right', render: (_, r) => <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setEditing(r)} /> },
  ].filter(Boolean);

  return (
    <Flex vertical gap={8}>
      <FilterBar
        extra={
          <Space size={4}>
            <Button size="small" type="primary" onClick={search}>Lọc</Button>
            <Button size="small" icon={<ReloadOutlined />} onClick={search} />
          </Space>
        }
      >
        <FilterField label="Trạng thái">
          <Select size="small" allowClear placeholder="Tất cả" value={filter.status} onChange={(status) => setFilter((f) => ({ ...f, status }))} options={REGISTRATION_STATUS_OPTIONS} style={{ width: 150 }} />
        </FilterField>
        <FilterField label="Tìm kiếm">
          <Input size="small" allowClear prefix={<SearchOutlined />} placeholder="Mã, tên, điện thoại" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} onPressEnter={search} style={{ width: 200 }} />
        </FilterField>
      </FilterBar>
      <SectionCard title={`${items.length} đăng ký`} bodyPadding={false}>
        <Table size="small" rowKey="id" loading={loading} dataSource={items} columns={columns} scroll={{ x: 1600 }} pagination={{ pageSize: PAGE_SIZE, size: 'small' }} />
      </SectionCard>
      {editing && <RegistrationModal value={editing} doctors={doctors} branches={branches} onClose={() => setEditing(null)} onSaved={search} />}
    </Flex>
  );
}

function RegistrationModal({ value, doctors, branches, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await websiteAdminService.updateRegistration(value.id, {
        status: v.status,
        doctorId: v.doctorId ?? null,
        branchId: v.branchId ?? null,
        staffNote: v.staffNote || null,
      });
      message.success('Đã cập nhật đăng ký');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được đăng ký'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Xử lý đăng ký ${value.code}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={620} destroyOnHidden>
      <Descriptions size="small" column={2} bordered style={{ marginBottom: 8 }}>
        <Descriptions.Item label="Khách hàng">{value.fullName}</Descriptions.Item>
        <Descriptions.Item label="Điện thoại">{value.phone}</Descriptions.Item>
        <Descriptions.Item label="Gói">{value.packageName || '—'}</Descriptions.Item>
        <Descriptions.Item label="Thành viên">{value.memberCount}</Descriptions.Item>
        <Descriptions.Item label="Hình thức thanh toán" span={2}>{value.paymentMethod || '—'}</Descriptions.Item>
        <Descriptions.Item label="Ghi chú khách" span={2}>{value.note || '—'}</Descriptions.Item>
        {value.activatedAt && <Descriptions.Item label="Kích hoạt lúc" span={2}>{formatDateTime(value.activatedAt)}</Descriptions.Item>}
      </Descriptions>
      <Form form={form} size="small" layout="vertical" initialValues={value}>
        <Form.Item name="status" label="Trạng thái" rules={[{ required: true }]}><Select options={REGISTRATION_STATUS_OPTIONS} /></Form.Item>
        <FormRow>
          <Form.Item name="doctorId" label="Bác sĩ phụ trách">
            <Select allowClear showSearch optionFilterProp="label" options={doctors.map((d) => ({ value: d.id, label: d.fullName }))} />
          </Form.Item>
          <Form.Item name="branchId" label="Chi nhánh">
            <Select allowClear showSearch optionFilterProp="label" options={branches.map((b) => ({ value: b.id, label: b.name }))} />
          </Form.Item>
        </FormRow>
        <Form.Item name="staffNote" label="Ghi chú nội bộ"><TextArea autoSize={{ minRows: 2, maxRows: 6 }} /></Form.Item>
      </Form>
    </Modal>
  );
}

/** Yêu cầu hỗ trợ, đăng ký hợp tác, ứng tuyển gửi từ website. */
export function SupportTab({ canWrite }) {
  const { items, loading, filter, setFilter, search } = useFilteredList(websiteAdminService.getSupportRequests, 'Không tải được yêu cầu hỗ trợ');
  const [editing, setEditing] = useState(null);

  const columns = [
    { title: 'Mã', dataIndex: 'code', width: 120, fixed: 'left' },
    { title: 'Ngày gửi', dataIndex: 'createdAt', width: 120, render: formatDateTime },
    { title: 'Người gửi', dataIndex: 'fullName', width: 170 },
    { title: 'Điện thoại', dataIndex: 'phone', width: 110 },
    { title: 'Chủ đề', dataIndex: 'topic', width: 140, render: (v) => <Tag>{labelOf(SUPPORT_TOPIC_LABELS, v)}</Tag> },
    { title: 'Nội dung', dataIndex: 'content', width: 320, ellipsis: { showTitle: false }, render: (v) => <Tooltip title={v}>{v}</Tooltip> },
    { title: 'Ghi chú xử lý', dataIndex: 'staffNote', width: 200, ellipsis: true, render: (v) => v || '—' },
    { title: 'Trạng thái', dataIndex: 'status', width: 110, render: (v) => <StatusTag status={v} meta={SUPPORT_STATUS_META} /> },
    canWrite && { title: '', width: 40, fixed: 'right', render: (_, r) => <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setEditing(r)} /> },
  ].filter(Boolean);

  return (
    <Flex vertical gap={8}>
      <FilterBar
        extra={
          <Space size={4}>
            <Button size="small" type="primary" onClick={search}>Lọc</Button>
            <Button size="small" icon={<ReloadOutlined />} onClick={search} />
          </Space>
        }
      >
        <FilterField label="Trạng thái">
          <Select size="small" allowClear placeholder="Tất cả" value={filter.status} onChange={(status) => setFilter((f) => ({ ...f, status }))} options={SUPPORT_STATUS_OPTIONS} style={{ width: 140 }} />
        </FilterField>
        <FilterField label="Chủ đề">
          <Select size="small" allowClear placeholder="Tất cả" value={filter.topic} onChange={(topic) => setFilter((f) => ({ ...f, topic }))} options={TOPIC_OPTIONS} style={{ width: 160 }} />
        </FilterField>
        <FilterField label="Tìm kiếm">
          <Input size="small" allowClear prefix={<SearchOutlined />} placeholder="Mã, tên, điện thoại" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} onPressEnter={search} style={{ width: 200 }} />
        </FilterField>
      </FilterBar>
      <SectionCard title={`${items.length} yêu cầu`} bodyPadding={false}>
        <Table size="small" rowKey="id" loading={loading} dataSource={items} columns={columns} scroll={{ x: 1350 }} pagination={{ pageSize: PAGE_SIZE, size: 'small' }} />
      </SectionCard>
      {editing && <SupportModal value={editing} onClose={() => setEditing(null)} onSaved={search} />}
    </Flex>
  );
}

function SupportModal({ value, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await websiteAdminService.updateSupportRequest(value.id, { status: v.status, staffNote: v.staffNote || null });
      message.success('Đã cập nhật yêu cầu');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không cập nhật được yêu cầu'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Xử lý yêu cầu ${value.code}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={580} destroyOnHidden>
      <Descriptions size="small" column={2} bordered style={{ marginBottom: 8 }}>
        <Descriptions.Item label="Người gửi">{value.fullName}</Descriptions.Item>
        <Descriptions.Item label="Điện thoại">{value.phone}</Descriptions.Item>
        <Descriptions.Item label="Chủ đề" span={2}>{labelOf(SUPPORT_TOPIC_LABELS, value.topic)}</Descriptions.Item>
        <Descriptions.Item label="Nội dung" span={2}><div style={{ whiteSpace: 'pre-wrap' }}>{value.content}</div></Descriptions.Item>
        {value.resolvedAt && <Descriptions.Item label="Xử lý xong" span={2}>{formatDateTime(value.resolvedAt)}</Descriptions.Item>}
      </Descriptions>
      <Form form={form} size="small" layout="vertical" initialValues={value}>
        <Form.Item name="status" label="Trạng thái" rules={[{ required: true }]}><Select options={SUPPORT_STATUS_OPTIONS} /></Form.Item>
        <Form.Item name="staffNote" label="Ghi chú xử lý"><TextArea autoSize={{ minRows: 2, maxRows: 6 }} /></Form.Item>
      </Form>
    </Modal>
  );
}
