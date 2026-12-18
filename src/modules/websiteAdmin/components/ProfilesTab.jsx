import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Flex, Form, Input, InputNumber, Modal, Select, Space, Switch, Table, Tag, message } from 'antd';
import { EditOutlined, ReloadOutlined } from '@ant-design/icons';
import { SectionCard } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { REGION_LABELS, apiError, labelOf, toOptions } from '../constants';
import FormRow from './FormRow';

const { TextArea } = Input;
const REGION_OPTIONS = toOptions(REGION_LABELS);
const COORD_PRECISION = 6;
const MIN_PRACTICE_YEAR = 1950;
const STAFF_DEFAULTS = { languages: [], expertise: [], isAcceptingFamilies: true, isListed: true };

/**
 * Hồ sơ công khai trên website: bác sĩ (tiểu sử, ngôn ngữ, sức chứa hộ gia đình)
 * và chi nhánh (miền, địa bàn phục vụ, tọa độ). Danh sách lấy từ nhân sự/chi nhánh thật,
 * hồ sơ công khai chưa có thì hiển thị "Chưa nhập".
 */
export default function ProfilesTab({ canWrite, doctors, branches, reloadRefs }) {
  const [staffProfiles, setStaffProfiles] = useState([]);
  const [branchProfiles, setBranchProfiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [staffEdit, setStaffEdit] = useState(null);
  const [branchEdit, setBranchEdit] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b] = await Promise.all([websiteAdminService.getStaffProfiles(), websiteAdminService.getBranchProfiles()]);
      setStaffProfiles(s);
      setBranchProfiles(b);
    } catch (err) {
      message.error(apiError(err, 'Không tải được hồ sơ công khai'));
    } finally {
      setLoading(false);
    }
  }, []);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load()); }, [load]);

  const doctorRows = useMemo(() => {
    const map = new Map(staffProfiles.map((p) => [p.staffId, p]));
    return doctors.map((d) => ({ ...d, profile: map.get(d.id) || null }));
  }, [doctors, staffProfiles]);

  const branchRows = useMemo(() => {
    const map = new Map(branchProfiles.map((p) => [p.branchId, p]));
    return branches.map((b) => ({ ...b, profile: map.get(b.id) || null }));
  }, [branches, branchProfiles]);

  const reload = () => { reloadRefs(); load(); };
  const missing = <Tag>Chưa nhập</Tag>;

  const doctorColumns = [
    { title: 'Bác sĩ', dataIndex: 'fullName', width: 200, fixed: 'left' },
    { title: 'Tiểu sử', width: 280, ellipsis: true, render: (_, r) => r.profile?.bio || missing },
    { title: 'Thế mạnh', width: 220, ellipsis: true, render: (_, r) => r.profile?.expertise?.join(', ') || '—' },
    { title: 'Ngôn ngữ', width: 140, ellipsis: true, render: (_, r) => r.profile?.languages?.join(', ') || '—' },
    { title: 'Hành nghề từ', width: 100, align: 'center', render: (_, r) => r.profile?.practiceSinceYear ?? '—' },
    { title: 'Sức chứa hộ', width: 90, align: 'center', render: (_, r) => r.profile?.familyCapacity ?? '—' },
    { title: 'Đánh giá 5 sao', width: 105, align: 'center', render: (_, r) => (r.profile?.fiveStarRate != null ? `${r.profile.fiveStarRate}%` : '—') },
    {
      title: 'Nhận hộ mới', width: 100,
      render: (_, r) => (r.profile ? <Tag color={r.profile.isAcceptingFamilies ? 'green' : 'orange'}>{r.profile.isAcceptingFamilies ? 'Đang nhận' : 'Đã đủ'}</Tag> : '—'),
    },
    {
      title: 'Website', width: 80,
      render: (_, r) => <Tag color={r.profile?.isListed === false ? 'default' : 'blue'}>{r.profile?.isListed === false ? 'Ẩn' : 'Hiện'}</Tag>,
    },
    canWrite && { title: '', width: 40, fixed: 'right', render: (_, r) => <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setStaffEdit(r)} /> },
  ].filter(Boolean);

  const branchColumns = [
    { title: 'Mã', dataIndex: 'code', width: 90 },
    { title: 'Chi nhánh', dataIndex: 'name', width: 220 },
    { title: 'Tỉnh/thành', dataIndex: 'province', width: 140, render: (v) => v || '—' },
    { title: 'Miền', width: 170, render: (_, r) => (r.profile?.region ? labelOf(REGION_LABELS, r.profile.region) : missing) },
    { title: 'Địa bàn phục vụ', width: 260, ellipsis: true, render: (_, r) => r.profile?.serviceArea || missing },
    {
      title: 'Tọa độ', width: 180,
      render: (_, r) => (r.profile?.latitude != null && r.profile?.longitude != null ? `${r.profile.latitude}, ${r.profile.longitude}` : missing),
    },
    canWrite && { title: '', width: 40, fixed: 'right', render: (_, r) => <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setBranchEdit(r)} /> },
  ].filter(Boolean);

  return (
    <Flex vertical gap={8}>
      <SectionCard title={`Bác sĩ (${doctorRows.length})`} bodyPadding={false} extra={<Button size="small" icon={<ReloadOutlined />} onClick={reload} />}>
        <Table size="small" rowKey="id" loading={loading} dataSource={doctorRows} columns={doctorColumns} scroll={{ x: 1300 }} pagination={{ pageSize: 15, size: 'small' }} />
      </SectionCard>
      <SectionCard title={`Chi nhánh (${branchRows.length})`} bodyPadding={false}>
        <Table size="small" rowKey="id" loading={loading} dataSource={branchRows} columns={branchColumns} scroll={{ x: 1100 }} pagination={{ pageSize: 15, size: 'small' }} />
      </SectionCard>
      {staffEdit && <StaffProfileModal doctor={staffEdit} onClose={() => setStaffEdit(null)} onSaved={load} />}
      {branchEdit && <BranchProfileModal branch={branchEdit} onClose={() => setBranchEdit(null)} onSaved={load} />}
    </Flex>
  );
}

function StaffProfileModal({ doctor, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const maxYear = new Date().getFullYear();

  const submit = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await websiteAdminService.updateStaffProfile(doctor.id, {
        bio: v.bio || null,
        languages: v.languages || [],
        expertise: v.expertise || [],
        practiceSinceYear: v.practiceSinceYear ?? null,
        familyCapacity: v.familyCapacity ?? null,
        fiveStarRate: v.fiveStarRate ?? null,
        isAcceptingFamilies: !!v.isAcceptingFamilies,
        isListed: !!v.isListed,
      });
      message.success('Đã lưu hồ sơ bác sĩ');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được hồ sơ'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Hồ sơ công khai: ${doctor.fullName}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={620} destroyOnHidden>
      <Form form={form} size="small" layout="vertical" initialValues={{ ...STAFF_DEFAULTS, ...doctor.profile }}>
        <Form.Item name="bio" label="Tiểu sử"><TextArea autoSize={{ minRows: 3, maxRows: 8 }} /></Form.Item>
        <Form.Item name="expertise" label="Thế mạnh chuyên môn (Enter để thêm)"><Select mode="tags" open={false} /></Form.Item>
        <Form.Item name="languages" label="Ngôn ngữ (Enter để thêm)"><Select mode="tags" open={false} /></Form.Item>
        <FormRow>
          <Form.Item name="practiceSinceYear" label="Năm bắt đầu hành nghề"><InputNumber min={MIN_PRACTICE_YEAR} max={maxYear} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="familyCapacity" label="Sức chứa hộ gia đình"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="fiveStarRate" label="Đánh giá 5 sao (%)"><InputNumber min={0} max={100} precision={1} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
        <Space size={16}>
          <Form.Item name="isAcceptingFamilies" label="Đang nhận hộ mới" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="isListed" label="Hiện trên website" valuePropName="checked"><Switch /></Form.Item>
        </Space>
      </Form>
    </Modal>
  );
}

function BranchProfileModal({ branch, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const v = await form.validateFields();
    setSaving(true);
    try {
      await websiteAdminService.updateBranchProfile(branch.id, {
        region: v.region ?? null,
        serviceArea: v.serviceArea || null,
        latitude: v.latitude ?? null,
        longitude: v.longitude ?? null,
      });
      message.success('Đã lưu hồ sơ chi nhánh');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được hồ sơ chi nhánh'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title={`Hồ sơ công khai: ${branch.name}`} onCancel={onClose} onOk={submit} confirmLoading={saving} okText="Lưu" cancelText="Hủy" width={560} destroyOnHidden>
      <Form form={form} size="small" layout="vertical" initialValues={branch.profile || {}}>
        <Form.Item name="region" label="Miền (để trống = tự suy từ tỉnh/thành)"><Select allowClear options={REGION_OPTIONS} /></Form.Item>
        <Form.Item name="serviceArea" label="Địa bàn phục vụ (để trống = tự suy từ tỉnh/thành)"><Input /></Form.Item>
        <FormRow>
          <Form.Item name="latitude" label="Vĩ độ"><InputNumber min={-90} max={90} precision={COORD_PRECISION} style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="longitude" label="Kinh độ"><InputNumber min={-180} max={180} precision={COORD_PRECISION} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
      </Form>
    </Modal>
  );
}
