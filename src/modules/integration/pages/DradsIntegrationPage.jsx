import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Flex, Popconfirm, Select, Space, Switch, Table, Tag, Tooltip, Typography, message } from 'antd';
import { ApiOutlined, CheckCircleOutlined, CloseCircleOutlined, DeleteOutlined, ReloadOutlined, SaveOutlined } from '@ant-design/icons';
import { PageContainer, PageHeader, SectionCard } from '../../../components/Page/Page';
import { integrationService } from '../../../services/integrationService';
import { orgService } from '../../../services/orgService';

const { Text } = Typography;
const PAGE_SIZE = 50;

const apiError = (err, fallback) => {
  const msg = err?.response?.data?.message;
  return (Array.isArray(msg) ? msg.join('; ') : msg) || fallback;
};

const ConfigFlag = ({ ok, label }) => (
  <Tag icon={ok ? <CheckCircleOutlined /> : <CloseCircleOutlined />} color={ok ? 'green' : 'red'}>
    {label}
  </Tag>
);

/**
 * Cấu hình kết nối D-RADS (phần mềm đọc kết quả CĐHA riêng biệt):
 * bật/tắt theo chi nhánh và ánh xạ dịch vụ CĐHA của D-CARE sang MÃ loại dịch vụ + vùng chụp bên D-RADS.
 * Danh mục mã lấy qua API của D-RADS, không đọc DB của họ.
 */
export default function DradsIntegrationPage() {
  const [config, setConfig] = useState(null);
  const [branches, setBranches] = useState([]);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState(null);
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingRow, setSavingRow] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, br, maps] = await Promise.all([
        integrationService.getDradsConfig(),
        orgService.getBranches(),
        integrationService.getDradsServiceMappings(),
      ]);
      setConfig(cfg);
      setBranches(br);
      setRows(maps);
      setDrafts({});
    } catch (err) {
      message.error(apiError(err, 'Không tải được cấu hình D-RADS'));
    } finally {
      setLoading(false);
    }
    try {
      setCatalog(await integrationService.getDradsCatalog());
      setCatalogError(null);
    } catch (err) {
      setCatalog(null);
      setCatalogError(apiError(err, 'Không lấy được danh mục mã từ D-RADS'));
    }
  }, []);

  // Tải lần đầu sau render (không setState đồng bộ trong effect)
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const serviceOptions = useMemo(
    () => (catalog?.templateServices || []).map((t) => ({ value: t.code, label: `${t.code} · ${t.name}` })),
    [catalog],
  );
  const partsOf = useCallback(
    (code) =>
      (catalog?.templateServices || [])
        .find((t) => t.code === code)
        ?.examParts.map((p) => ({ value: p.code, label: `${p.code} · ${p.name}` })) || [],
    [catalog],
  );

  const saveConfig = async (patch) => {
    setSavingConfig(true);
    try {
      setConfig(await integrationService.updateDradsConfig(patch));
      message.success('Đã lưu cấu hình kết nối');
    } catch (err) {
      message.error(apiError(err, 'Không lưu được cấu hình'));
    } finally {
      setSavingConfig(false);
    }
  };

  const valueOf = (r) => ({
    templateServiceCode: drafts[r.serviceId]?.templateServiceCode ?? r.templateServiceCode,
    examPartCode: drafts[r.serviceId]?.examPartCode ?? r.examPartCode,
  });
  const setDraft = (serviceId, patch) => setDrafts((d) => ({ ...d, [serviceId]: { ...d[serviceId], ...patch } }));

  const saveRow = async (r) => {
    const v = valueOf(r);
    if (!v.templateServiceCode || !v.examPartCode) {
      message.warning('Chọn đủ loại dịch vụ và vùng chụp');
      return;
    }
    setSavingRow(r.serviceId);
    try {
      await integrationService.saveDradsServiceMapping(r.serviceId, v);
      message.success(`Đã lưu ánh xạ ${r.serviceName}`);
      setRows((list) => list.map((x) => (x.serviceId === r.serviceId ? { ...x, ...v } : x)));
      setDrafts((d) => {
        const next = { ...d };
        delete next[r.serviceId];
        return next;
      });
    } catch (err) {
      message.error(apiError(err, 'Không lưu được ánh xạ'));
    } finally {
      setSavingRow(null);
    }
  };

  const removeRow = async (r) => {
    try {
      await integrationService.deleteDradsServiceMapping(r.serviceId);
      setRows((list) => list.map((x) => (x.serviceId === r.serviceId ? { ...x, templateServiceCode: null, examPartCode: null } : x)));
      message.success('Đã bỏ ánh xạ');
    } catch (err) {
      message.error(apiError(err, 'Không bỏ được ánh xạ'));
    }
  };

  const mappedCount = rows.filter((r) => r.templateServiceCode && r.examPartCode).length;

  const columns = [
    {
      title: 'Dịch vụ D-CARE',
      dataIndex: 'serviceName',
      render: (v, r) => (
        <div>
          <Text strong={r.isActive}>{v}</Text>
          <div style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)' }}>
            {r.serviceCode}
            {!r.isActive && ' · ngừng dùng'}
          </div>
        </div>
      ),
    },
    {
      title: 'Loại dịch vụ D-RADS',
      width: 280,
      render: (_, r) => (
        <Select
          size="small"
          style={{ width: '100%' }}
          placeholder={catalog ? 'Chọn loại' : 'Chưa có danh mục D-RADS'}
          options={serviceOptions}
          value={valueOf(r).templateServiceCode || undefined}
          onChange={(code) => setDraft(r.serviceId, { templateServiceCode: code, examPartCode: null })}
          showSearch
          optionFilterProp="label"
          disabled={!catalog}
        />
      ),
    },
    {
      title: 'Vùng chụp D-RADS',
      width: 260,
      render: (_, r) => (
        <Select
          size="small"
          style={{ width: '100%' }}
          placeholder="Chọn vùng"
          options={partsOf(valueOf(r).templateServiceCode)}
          value={valueOf(r).examPartCode || undefined}
          onChange={(code) => setDraft(r.serviceId, { examPartCode: code })}
          showSearch
          optionFilterProp="label"
          disabled={!catalog || !valueOf(r).templateServiceCode}
        />
      ),
    },
    {
      title: '',
      width: 80,
      render: (_, r) => (
        <Space size={0}>
          <Tooltip title="Lưu ánh xạ">
            <Button
              size="small"
              type="text"
              icon={<SaveOutlined />}
              disabled={!drafts[r.serviceId]}
              loading={savingRow === r.serviceId}
              onClick={() => saveRow(r)}
            />
          </Tooltip>
          {r.templateServiceCode && (
            <Popconfirm title="Bỏ ánh xạ dịch vụ này? Bác sĩ sẽ không bấm [Đọc] được." okText="Bỏ" cancelText="Hủy" onConfirm={() => removeRow(r)}>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={<ApiOutlined />}
        title="Kết nối D-RADS"
        description="Bác sĩ bấm [Đọc] trên Worklist để đọc ca chẩn đoán hình ảnh trên D-RADS; kết quả đã duyệt tự gửi về D-CARE"
        extra={<Button size="small" icon={<ReloadOutlined />} onClick={load} loading={loading}>Tải lại</Button>}
      />
      <Flex vertical gap={8}>
        <SectionCard title="Trạng thái kết nối">
          {config && (
            <Flex vertical gap={8}>
              <Space size={4} wrap>
                <ConfigFlag ok={config.apiConfigured} label="Khoá gọi D-RADS (.env)" />
                <ConfigFlag ok={config.webhookConfigured} label="Khoá nhận kết quả (.env)" />
                <ConfigFlag ok={!!catalog} label="Kết nối tới D-RADS" />
              </Space>
              {catalogError && <Alert type="warning" showIcon message={catalogError} style={{ padding: '4px 8px' }} />}
              <Space size={8} wrap>
                <Text>Bật kết nối</Text>
                <Switch size="small" checked={config.isEnabled} loading={savingConfig} onChange={(isEnabled) => saveConfig({ isEnabled })} />
                <Text type="secondary">Chi nhánh áp dụng</Text>
                <Select
                  size="small"
                  mode="multiple"
                  allowClear
                  style={{ minWidth: 360 }}
                  placeholder="Để trống = mọi chi nhánh"
                  value={config.enabledBranchIds}
                  options={branches.map((b) => ({ value: b.id, label: b.name }))}
                  onChange={(enabledBranchIds) => saveConfig({ enabledBranchIds })}
                  maxTagCount="responsive"
                />
              </Space>
            </Flex>
          )}
        </SectionCard>
        <SectionCard title={`Ánh xạ dịch vụ chẩn đoán hình ảnh (${mappedCount}/${rows.length})`} bodyPadding={false}>
          <Table size="small" rowKey="serviceId" loading={loading} dataSource={rows} columns={columns} pagination={{ pageSize: PAGE_SIZE, size: 'small' }} />
        </SectionCard>
      </Flex>
    </PageContainer>
  );
}
