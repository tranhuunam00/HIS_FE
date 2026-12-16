import { useCallback, useEffect, useState } from 'react';
import { Button, Flex, Form, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Tag, Tooltip, message } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, StarFilled } from '@ant-design/icons';
import { SectionCard } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { formatCurrency } from '../../../utils/format';
import { apiError } from '../constants';
import FormRow from './FormRow';

const PACKAGE_DEFAULTS = { baseMembers: 1, maxMembers: 1, sortOrder: 0, isActive: true, isFeatured: false, perks: [] };
const BENEFIT_DEFAULTS = { sortOrder: 0, isActive: true };

/** Gói thành viên (bảng giá) và ma trận quyền lợi theo gói. */
export default function PackagesTab({ canWrite }) {
  const [catalog, setCatalog] = useState({ packages: [], benefits: [] });
  const [loading, setLoading] = useState(false);
  const [pkgEdit, setPkgEdit] = useState(null);
  const [benefitEdit, setBenefitEdit] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCatalog(await websiteAdminService.getCatalog());
    } catch (err) {
      message.error(apiError(err, 'Không tải được gói thành viên'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load()); }, [load]);

  const removeBenefit = async (id) => {
    try {
      await websiteAdminService.deleteBenefit(id);
      message.success('Đã xóa quyền lợi');
      load();
    } catch (err) {
      message.error(apiError(err, 'Không xóa được quyền lợi'));
    }
  };

  const pkgColumns = [
    { title: 'Mã', dataIndex: 'code', width: 90 },
    {
      title: 'Tên gói', dataIndex: 'name', width: 200,
      render: (v, r) => (
        <Space size={4}>
          {r.isFeatured && <Tooltip title="Gói nổi bật"><StarFilled style={{ color: 'var(--ant-color-warning)' }} /></Tooltip>}
          <span>{v}</span>
          {r.badge && <Tag color="blue">{r.badge}</Tag>}
        </Space>
      ),
    },
    { title: 'Mô tả ngắn', dataIndex: 'subtitle', ellipsis: true },
    { title: 'Giá / năm', dataIndex: 'priceAmount', width: 120, align: 'right', render: (v) => (v == null ? 'Liên hệ' : formatCurrency(v)) },
    { title: 'Thêm thành viên', dataIndex: 'extraMemberPrice', width: 120, align: 'right', render: (v) => (v == null ? '—' : formatCurrency(v)) },
    { title: 'Hồ sơ', width: 70, align: 'center', render: (_, r) => `${r.baseMembers}–${r.maxMembers}` },
    { title: 'Thứ tự', dataIndex: 'sortOrder', width: 60, align: 'center' },
    { title: 'Trạng thái', dataIndex: 'isActive', width: 90, render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Đang bán' : 'Ngừng'}</Tag> },
    canWrite && {
      title: '', width: 40, fixed: 'right',
      render: (_, r) => <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setPkgEdit(r)} />,
    },
  ].filter(Boolean);

  const benefitColumns = [
    { title: 'Quyền lợi', dataIndex: 'label', width: 240, fixed: 'left' },
    ...catalog.packages.map((p) => ({
      title: p.name, key: p.id, width: 140,
      render: (_, r) => r.values?.[p.id] || <span style={{ color: 'var(--ant-color-text-quaternary)' }}>—</span>,
    })),
    { title: 'Thứ tự', dataIndex: 'sortOrder', width: 60, align: 'center' },
    { title: 'Hiện', dataIndex: 'isActive', width: 60, render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Có' : 'Ẩn'}</Tag> },
    canWrite && {
      title: '', width: 70, fixed: 'right',
      render: (_, r) => (
        <Space size={0}>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setBenefitEdit(r)} />
          <Popconfirm title="Xóa quyền lợi này?" okText="Xóa" cancelText="Hủy" onConfirm={() => removeBenefit(r.id)}>
            <Button size="small" type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ].filter(Boolean);

  return (
    <Flex vertical gap={8}>
      <SectionCard
        title={`Gói thành viên (${catalog.packages.length})`}
        bodyPadding={false}
        extra={
          <Space size={4}>
            <Button size="small" icon={<ReloadOutlined />} onClick={load} />
            {canWrite && <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setPkgEdit({})}>Thêm gói</Button>}
          </Space>
        }
      >
        <Table size="small" rowKey="id" loading={loading} dataSource={catalog.packages} columns={pkgColumns} pagination={false} scroll={{ x: 1000 }} />
      </SectionCard>
      <SectionCard
        title={`Bảng quyền lợi (${catalog.benefits.length})`}
        bodyPadding={false}
        extra={canWrite && <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setBenefitEdit({})}>Thêm quyền lợi</Button>}
      >
        <Table size="small" rowKey="id" loading={loading} dataSource={catalog.benefits} columns={benefitColumns} pagination={false} scroll={{ x: 400 + catalog.packages.length * 140 }} />
      </SectionCard>
      {pkgEdit && <PackageModal value={pkgEdit} onClose={() => setPkgEdit(null)} onSaved={load} />}
      {benefitEdit && <BenefitModal value={benefitEdit} packages={catalog.packages} onClose={() => setBenefitEdit(null)} onSaved={load} />}
    </Flex>
  );
}

function PackageModal({ value, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const isNew = !value.id;

  const submit = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      if (isNew) await websiteAdminService.createPackage(v);
      else await websiteAdminService.updatePackage(value.id, v);
      message.success('Đã lưu gói thành viên');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được gói'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={isNew ? 'Thêm gói thành viên' : `Sửa gói ${value.name}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={640} destroyOnHidden>
      <Form form={form} size="small" layout="vertical" initialValues={{ ...PACKAGE_DEFAULTS, ...value }}>
        <FormRow cols="30% 1fr">
          <Form.Item name="code" label="Mã gói" rules={[{ required: true, message: 'Nhập mã gói' }]}><Input /></Form.Item>
          <Form.Item name="name" label="Tên gói" rules={[{ required: true, message: 'Nhập tên gói' }]}><Input /></Form.Item>
        </FormRow>
        <Form.Item name="subtitle" label="Mô tả ngắn"><Input /></Form.Item>
        <FormRow>
          <Form.Item name="tag" label="Nhãn nhóm"><Input placeholder="VD: Cá nhân" /></Form.Item>
          <Form.Item name="badge" label="Huy hiệu"><Input placeholder="VD: Phổ biến" /></Form.Item>
        </FormRow>
        <FormRow>
          <Form.Item name="priceAmount" label="Giá / năm (để trống = Liên hệ)">
            <InputNumber min={0} step={1000} style={{ width: '100%' }} formatter={(v) => (v ? Number(v).toLocaleString('vi-VN') : '')} parser={(v) => v.replace(/\D/g, '')} />
          </Form.Item>
          <Form.Item name="extraMemberPrice" label="Giá thêm 1 thành viên">
            <InputNumber min={0} step={1000} style={{ width: '100%' }} formatter={(v) => (v ? Number(v).toLocaleString('vi-VN') : '')} parser={(v) => v.replace(/\D/g, '')} />
          </Form.Item>
        </FormRow>
        <FormRow cols={3}>
          <Form.Item name="baseMembers" label="Số hồ sơ gốc"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="maxMembers" label="Số hồ sơ tối đa"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="sortOrder" label="Thứ tự"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
        <Form.Item name="perks" label="Điểm nổi bật (Enter để thêm)">
          <Select mode="tags" open={false} tokenSeparators={['\n']} />
        </Form.Item>
        <Space size={16}>
          <Form.Item name="isFeatured" label="Gói nổi bật" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="isActive" label="Đang bán" valuePropName="checked"><Switch /></Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

function BenefitModal({ value, packages, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const isNew = !value.id;

  const submit = async () => {
    const v = await form.validateFields();
    // Bỏ ô trống để bảng quyền lợi hiển thị "—" thay vì chuỗi rỗng
    const values = Object.fromEntries(Object.entries(v.values || {}).filter(([, x]) => x && x.trim()).map(([k, x]) => [k, x.trim()]));
    setSaving(true);
    try {
      const payload = { label: v.label, sortOrder: v.sortOrder, isActive: v.isActive, values };
      if (isNew) await websiteAdminService.createBenefit(payload);
      else await websiteAdminService.updateBenefit(value.id, payload);
      message.success('Đã lưu quyền lợi');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được quyền lợi'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={isNew ? 'Thêm quyền lợi' : 'Sửa quyền lợi'} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={560} destroyOnHidden>
      <Form form={form} size="small" layout="vertical" initialValues={{ ...BENEFIT_DEFAULTS, ...value }}>
        <Form.Item name="label" label="Tên quyền lợi" rules={[{ required: true, message: 'Nhập tên quyền lợi' }]}><Input /></Form.Item>
        {packages.map((p) => (
          <Form.Item key={p.id} name={['values', p.id]} label={`Giá trị cho gói ${p.name}`}>
            <Input placeholder="Để trống nếu gói không có" />
          </Form.Item>
        ))}
        <Space size={16}>
          <Form.Item name="sortOrder" label="Thứ tự"><InputNumber min={0} /></Form.Item>
          <Form.Item name="isActive" label="Hiển thị" valuePropName="checked"><Switch /></Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}
