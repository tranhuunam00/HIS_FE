import { useCallback, useEffect, useState } from 'react';
import { Button, Checkbox, Flex, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, message } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { SectionCard, FilterBar, FilterField } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { PROVINCE_NAMES } from '../../website/data/regions';
import { PARTNER_FLAGS, PARTNER_TYPE_LABELS, apiError, labelOf, toOptions } from '../constants';
import FormRow from './FormRow';

const TYPE_OPTIONS = toOptions(PARTNER_TYPE_LABELS);
const PROVINCE_OPTIONS = PROVINCE_NAMES.map((name) => ({ value: name, label: name }));
const PARTNER_DEFAULTS = { type: 'HOSPITAL', isActive: true };
const COORD_PRECISION = 6;

/** Danh bạ cơ sở liên kết (bác sĩ chuyên khoa, bệnh viện, phòng khám, quầy thuốc). */
export default function PartnersTab({ canWrite }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState({ type: undefined, province: undefined, q: '' });
  const [editing, setEditing] = useState(null);

  const load = useCallback(async (f) => {
    setLoading(true);
    try {
      setItems(await websiteAdminService.getPartners({ type: f.type, province: f.province, q: f.q.trim() || undefined }));
    } catch (err) {
      message.error(apiError(err, 'Không tải được cơ sở liên kết'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load({ q: '' })); }, [load]);
  const search = () => load(filter);

  const remove = async (id) => {
    try {
      await websiteAdminService.deletePartner(id);
      message.success('Đã xóa cơ sở liên kết');
      search();
    } catch (err) {
      message.error(apiError(err, 'Không xóa được cơ sở liên kết'));
    }
  };

  const columns = [
    { title: 'Loại', dataIndex: 'type', width: 140, render: (v) => <Tag>{labelOf(PARTNER_TYPE_LABELS, v)}</Tag> },
    { title: 'Tên', dataIndex: 'name', width: 220 },
    { title: 'Đơn vị / chuyên khoa', width: 200, ellipsis: true, render: (_, r) => [r.organization, r.specialty].filter(Boolean).join(' · ') || '—' },
    { title: 'Địa chỉ', width: 260, ellipsis: true, render: (_, r) => [r.address, r.district, r.province].filter(Boolean).join(', ') || '—' },
    { title: 'Điện thoại', dataIndex: 'phone', width: 110 },
    { title: 'Giờ làm việc', dataIndex: 'workingHours', width: 130, ellipsis: true },
    {
      title: 'Tiện ích', width: 220,
      render: (_, r) => <Space size={2} wrap>{PARTNER_FLAGS.filter((f) => r[f.key]).map((f) => <Tag key={f.key} color="blue">{f.label}</Tag>)}</Space>,
    },
    { title: 'Hiện', dataIndex: 'isActive', width: 60, render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Có' : 'Ẩn'}</Tag> },
    canWrite && {
      title: '', width: 70, fixed: 'right',
      render: (_, r) => (
        <Space size={0}>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setEditing(r)} />
          <Popconfirm title="Xóa cơ sở liên kết này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(r.id)}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ].filter(Boolean);

  return (
    <Flex vertical gap={8}>
      <FilterBar
        extra={
          <Space size={4}>
            <Button size="small" type="primary" onClick={search}>Lọc</Button>
            <Button size="small" icon={<ReloadOutlined />} onClick={search} />
            {canWrite && <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({})}>Thêm cơ sở</Button>}
          </Space>
        }
      >
        <FilterField label="Loại">
          <Select size="small" allowClear placeholder="Tất cả" value={filter.type} onChange={(type) => setFilter((f) => ({ ...f, type }))} options={TYPE_OPTIONS} style={{ width: 170 }} />
        </FilterField>
        <FilterField label="Tỉnh/thành">
          <Select size="small" allowClear showSearch placeholder="Tất cả" value={filter.province} onChange={(province) => setFilter((f) => ({ ...f, province }))} options={PROVINCE_OPTIONS} style={{ width: 170 }} />
        </FilterField>
        <FilterField label="Tìm kiếm">
          <Input size="small" allowClear prefix={<SearchOutlined />} placeholder="Tên, địa chỉ" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} onPressEnter={search} style={{ width: 200 }} />
        </FilterField>
      </FilterBar>
      <SectionCard title={`${items.length} cơ sở liên kết`} bodyPadding={false}>
        <Table size="small" rowKey="id" loading={loading} dataSource={items} columns={columns} scroll={{ x: 1450 }} pagination={{ pageSize: 20, size: 'small' }} />
      </SectionCard>
      {editing && <PartnerModal value={editing} onClose={() => setEditing(null)} onSaved={search} />}
    </Flex>
  );
}

function PartnerModal({ value, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const isNew = !value.id;

  const submit = async () => {
    const v = await form.validateFields();
    const payload = { ...v };
    ['organization', 'specialty', 'province', 'district', 'address', 'phone', 'workingHours'].forEach((k) => { payload[k] = payload[k] || null; });
    payload.latitude = v.latitude ?? null;
    payload.longitude = v.longitude ?? null;
    PARTNER_FLAGS.forEach((f) => { payload[f.key] = !!v[f.key]; });
    setSaving(true);
    try {
      if (isNew) await websiteAdminService.createPartner(payload);
      else await websiteAdminService.updatePartner(value.id, payload);
      message.success('Đã lưu cơ sở liên kết');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được cơ sở liên kết'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={isNew ? 'Thêm cơ sở liên kết' : `Sửa: ${value.name}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={680} destroyOnHidden>
      <Form form={form} size="small" layout="vertical" initialValues={{ ...PARTNER_DEFAULTS, ...value }}>
        <FormRow cols="180px 1fr">
          <Form.Item name="type" label="Loại" rules={[{ required: true }]}><Select options={TYPE_OPTIONS} /></Form.Item>
          <Form.Item name="name" label="Tên" rules={[{ required: true, message: 'Nhập tên' }]}><Input /></Form.Item>
        </FormRow>
        <FormRow>
          <Form.Item name="organization" label="Đơn vị công tác"><Input /></Form.Item>
          <Form.Item name="specialty" label="Chuyên khoa"><Input /></Form.Item>
        </FormRow>
        <FormRow>
          <Form.Item name="province" label="Tỉnh/thành"><Select allowClear showSearch options={PROVINCE_OPTIONS} /></Form.Item>
          <Form.Item name="district" label="Phường/xã"><Input /></Form.Item>
        </FormRow>
        <Form.Item name="address" label="Địa chỉ"><Input /></Form.Item>
        <FormRow cols={4}>
          <Form.Item name="phone" label="Điện thoại"><Input /></Form.Item>
          <Form.Item name="workingHours" label="Giờ làm việc"><Input /></Form.Item>
          <Form.Item name="latitude" label="Vĩ độ"><InputNumber min={-90} max={90} precision={COORD_PRECISION} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="longitude" label="Kinh độ"><InputNumber min={-180} max={180} precision={COORD_PRECISION} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
        <Space size={12} wrap>
          {PARTNER_FLAGS.map((f) => (
            <Form.Item key={f.key} name={f.key} valuePropName="checked" style={{ marginBottom: 4 }}><Checkbox>{f.label}</Checkbox></Form.Item>
          ))}
          <Form.Item name="isActive" label="Hiển thị" valuePropName="checked" layout="horizontal" style={{ marginBottom: 4 }}><Switch /></Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}
