import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Drawer, Flex, Form, Input, InputNumber, Popconfirm, Select, Space, Switch, Table, Tag, Tooltip, message } from 'antd';
import { DeleteOutlined, EditOutlined, EyeInvisibleOutlined, HomeOutlined, PlusOutlined, ReloadOutlined, SearchOutlined, StarFilled } from '@ant-design/icons';
import { SectionCard, FilterBar, FilterField } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { formatDateTime } from '../../../utils/format';
import { CONTENT_KIND_LABELS, apiError, labelOf, toOptions } from '../constants';
import { jsonRule, parseJsonText, toJsonText } from './jsonField';
import FormRow from './FormRow';

const { TextArea } = Input;
const KIND_OPTIONS = toOptions(CONTENT_KIND_LABELS);
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }));
const CONTENT_DEFAULTS = { kind: 'ARTICLE', isPublished: true, isFeatured: false, showOnHome: false, sortOrder: 0, bullets: [], monthNumbers: [] };
const JSON_ROWS = { min: 4, max: 14 };
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Gợi ý ý nghĩa các trường theo loại nội dung (khớp cách website hiển thị). */
const KIND_HINTS = {
  ARTICLE: 'Chủ đề = nhóm hiển thị, Lọc chủ đề = tab lọc, Thân bài = mảng đoạn văn / { "heading" } / { "list": [] }.',
  SEASON: 'Tháng hiển thị (chữ) + Tháng áp dụng (số) để website gợi ý đúng mùa. Gạch đầu dòng = lời khuyên.',
  INFOGRAPHIC: 'Các bước = [{ "title", "text" }].',
  FAQ: 'Chủ đề = nhóm câu hỏi, Tóm tắt = câu trả lời.',
  GUIDE: 'Slug được dùng ở /huong-dan/:slug. Các bước = [{ "title", "text", "owner", "duration", "commitment" }]. Meta: code, version, kpis, notice…',
  POLICY: 'Nhãn (tag) xác định mục: bao-mat, thanh-toan, hoan-tien, kiem-soat-chat-luong. Meta: cards / methods / rows / standards…',
  QUALITY_PROCESS: 'Slug được dùng ở /chinh-sach/kiem-soat-chat-luong/:slug. Chủ đề = nhóm, Nhãn = tên ngắn, Gạch đầu dòng = an toàn.',
  SERVICE_LINE: 'Nhóm dịch vụ ở trang Gói dịch vụ. Gạch đầu dòng = danh sách dịch vụ.',
};

/** Thư viện, FAQ, hướng dẫn, chính sách, quy trình chất lượng (bảng health_contents). */
export default function ContentsTab({ canWrite, doctors }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [kind, setKind] = useState();
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState(null);

  const load = useCallback(async (params) => {
    setLoading(true);
    try {
      setItems(await websiteAdminService.getContents(params));
    } catch (err) {
      message.error(apiError(err, 'Không tải được nội dung'));
    } finally {
      setLoading(false);
    }
  }, []);

  const search = () => load({ kind, q: q.trim() || undefined });
  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load({})); }, [load]);

  const remove = async (id) => {
    try {
      await websiteAdminService.deleteContent(id);
      message.success('Đã xóa nội dung');
      search();
    } catch (err) {
      message.error(apiError(err, 'Không xóa được nội dung'));
    }
  };

  const columns = [
    { title: 'Loại', dataIndex: 'kind', width: 140, render: (v) => <Tag>{labelOf(CONTENT_KIND_LABELS, v)}</Tag> },
    {
      title: 'Tiêu đề', dataIndex: 'title', width: 320,
      render: (v, r) => (
        <Space size={4}>
          {r.isFeatured && <Tooltip title="Nổi bật"><StarFilled style={{ color: 'var(--ant-color-warning)' }} /></Tooltip>}
          {r.showOnHome && <Tooltip title="Hiện ở trang chủ"><HomeOutlined /></Tooltip>}
          {!r.isPublished && <Tooltip title="Chưa xuất bản"><EyeInvisibleOutlined /></Tooltip>}
          <span>{v}</span>
        </Space>
      ),
    },
    { title: 'Slug', dataIndex: 'slug', width: 220, ellipsis: true },
    { title: 'Chủ đề', dataIndex: 'topic', width: 150, ellipsis: true },
    { title: 'Nhãn', dataIndex: 'tag', width: 130, ellipsis: true },
    { title: 'Người duyệt', dataIndex: ['reviewer', 'fullName'], width: 160, ellipsis: true },
    { title: 'Thứ tự', dataIndex: 'sortOrder', width: 60, align: 'center' },
    { title: 'Cập nhật', dataIndex: 'updatedAt', width: 120, render: formatDateTime },
    canWrite && {
      title: '', width: 70, fixed: 'right',
      render: (_, r) => (
        <Space size={0}>
          <Button size="small" type="text" icon={<EditOutlined />} onClick={() => setEditing(r)} />
          <Popconfirm title="Xóa nội dung này khỏi website?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(r.id)}>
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
            {canWrite && <Button size="small" icon={<PlusOutlined />} onClick={() => setEditing({ kind: kind || CONTENT_DEFAULTS.kind })}>Thêm nội dung</Button>}
          </Space>
        }
      >
        <FilterField label="Loại">
          <Select size="small" allowClear placeholder="Tất cả" value={kind} onChange={setKind} options={KIND_OPTIONS} style={{ width: 180 }} />
        </FilterField>
        <FilterField label="Tìm kiếm">
          <Input size="small" allowClear prefix={<SearchOutlined />} placeholder="Tiêu đề, tóm tắt" value={q} onChange={(e) => setQ(e.target.value)} onPressEnter={search} style={{ width: 220 }} />
        </FilterField>
      </FilterBar>
      <SectionCard title={`${items.length} nội dung`} bodyPadding={false}>
        <Table size="small" rowKey="id" loading={loading} dataSource={items} columns={columns} scroll={{ x: 1400 }} pagination={{ pageSize: 20, size: 'small', showTotal: (n) => `${n} nội dung` }} />
      </SectionCard>
      {editing && <ContentDrawer value={editing} doctors={doctors} onClose={() => setEditing(null)} onSaved={search} />}
    </Flex>
  );
}

function ContentDrawer({ value, doctors, onClose, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const isNew = !value.id;
  const kind = Form.useWatch('kind', form) ?? value.kind;

  const initialValues = {
    ...CONTENT_DEFAULTS,
    ...value,
    stepsText: value.steps?.length ? toJsonText(value.steps) : '',
    bodyText: value.body?.length ? toJsonText(value.body) : '',
    metaText: value.meta && Object.keys(value.meta).length ? toJsonText(value.meta) : '',
  };

  const submit = async () => {
    const { stepsText, bodyText, metaText, ...v } = await form.validateFields();
    const payload = {
      kind: v.kind,
      slug: v.slug.trim(),
      title: v.title.trim(),
      summary: v.summary || null,
      topic: v.topic || null,
      filterTopic: v.filterTopic || null,
      tag: v.tag || null,
      months: v.months || null,
      monthNumbers: v.monthNumbers || [],
      bullets: v.bullets || [],
      steps: parseJsonText(stepsText, []),
      body: parseJsonText(bodyText, []),
      meta: parseJsonText(metaText, {}),
      readingMinutes: v.readingMinutes ?? null,
      reviewerStaffId: v.reviewerStaffId || null,
      isFeatured: !!v.isFeatured,
      showOnHome: !!v.showOnHome,
      sortOrder: v.sortOrder ?? 0,
      isPublished: !!v.isPublished,
    };
    setSaving(true);
    try {
      if (isNew) await websiteAdminService.createContent(payload);
      else await websiteAdminService.updateContent(value.id, payload);
      message.success('Đã lưu nội dung');
      onSaved();
      onClose();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được nội dung'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      open
      size="large"
      title={isNew ? 'Thêm nội dung' : `Sửa: ${value.title}`}
      onClose={onClose}
      destroyOnHidden
      styles={{ body: { padding: 12 } }}
      extra={
        <Space size={4}>
          <Button size="small" onClick={onClose}>Hủy</Button>
          <Button size="small" type="primary" loading={saving} onClick={submit}>Lưu</Button>
        </Space>
      }
    >
      <Form form={form} size="small" layout="vertical" initialValues={initialValues}>
        {KIND_HINTS[kind] && <Alert type="info" showIcon style={{ marginBottom: 8, padding: '4px 8px' }} message={KIND_HINTS[kind]} />}
        <FormRow cols="200px 1fr">
          <Form.Item name="kind" label="Loại" rules={[{ required: true }]}><Select options={KIND_OPTIONS} /></Form.Item>
          <Form.Item
            name="slug"
            label="Slug (đường dẫn)"
            rules={[{ required: true, message: 'Nhập slug' }, { pattern: SLUG_PATTERN, message: 'Chỉ chữ thường không dấu, số và dấu gạch ngang' }]}
          >
            <Input placeholder="vd: huong-dan-dat-lich" />
          </Form.Item>
        </FormRow>
        <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, message: 'Nhập tiêu đề' }]}><Input /></Form.Item>
        <Form.Item name="summary" label="Tóm tắt"><TextArea autoSize={{ minRows: 2, maxRows: 6 }} /></Form.Item>
        <FormRow cols={3}>
          <Form.Item name="topic" label="Chủ đề"><Input /></Form.Item>
          <Form.Item name="filterTopic" label="Lọc chủ đề"><Input /></Form.Item>
          <Form.Item name="tag" label="Nhãn (tag)"><Input /></Form.Item>
        </FormRow>
        <FormRow cols={3}>
          <Form.Item name="months" label="Tháng hiển thị"><Input placeholder="vd: Tháng 5 – 9" /></Form.Item>
          <Form.Item name="monthNumbers" label="Tháng áp dụng"><Select mode="multiple" options={MONTH_OPTIONS} maxTagCount="responsive" /></Form.Item>
          <Form.Item name="readingMinutes" label="Phút đọc"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
        <Form.Item name="bullets" label="Gạch đầu dòng (Enter để thêm)">
          <Select mode="tags" open={false} />
        </Form.Item>
        <Form.Item name="stepsText" label="Các bước (JSON mảng)" rules={[jsonRule('array')]}>
          <TextArea autoSize={{ minRows: JSON_ROWS.min, maxRows: JSON_ROWS.max }} style={{ fontFamily: 'monospace', fontSize: 12 }} />
        </Form.Item>
        <Form.Item name="bodyText" label="Thân bài (JSON mảng)" rules={[jsonRule('array')]}>
          <TextArea autoSize={{ minRows: JSON_ROWS.min, maxRows: JSON_ROWS.max }} style={{ fontFamily: 'monospace', fontSize: 12 }} />
        </Form.Item>
        <Form.Item name="metaText" label="Meta (JSON đối tượng)" rules={[jsonRule('object')]}>
          <TextArea autoSize={{ minRows: JSON_ROWS.min, maxRows: JSON_ROWS.max }} style={{ fontFamily: 'monospace', fontSize: 12 }} />
        </Form.Item>
        <FormRow cols="1fr 100px">
          <Form.Item name="reviewerStaffId" label="Bác sĩ thẩm định">
            <Select allowClear showSearch optionFilterProp="label" options={doctors.map((d) => ({ value: d.id, label: d.fullName }))} />
          </Form.Item>
          <Form.Item name="sortOrder" label="Thứ tự"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
        </FormRow>
        <Space size={16}>
          <Form.Item name="isPublished" label="Xuất bản" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="isFeatured" label="Nổi bật" valuePropName="checked"><Switch /></Form.Item>
          <Form.Item name="showOnHome" label="Hiện ở trang chủ" valuePropName="checked"><Switch /></Form.Item>
        </Space>
      </Form>
    </Drawer>
  );
}
