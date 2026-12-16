import { useCallback, useEffect, useState } from 'react';
import { Button, Col, Form, Input, Row, Spin, Typography, message } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { SectionCard } from '../../../components/Page/Page';
import { websiteAdminService } from '../../../services/websiteAdminService';
import { SETTING_KEYS, apiError } from '../constants';
import { jsonRule, parseJsonText, toJsonText } from './jsonField';

const { TextArea } = Input;
const JSON_ROWS = { min: 8, max: 24 };

/** Cấu hình website (site_settings): mỗi khóa là một khối JSON, lưu riêng từng khóa. */
export default function SettingsTab({ canWrite }) {
  const [settings, setSettings] = useState(null);

  const load = useCallback(async () => {
    try {
      setSettings(await websiteAdminService.getSettings());
    } catch (err) {
      message.error(apiError(err, 'Không tải được cấu hình website'));
      setSettings({});
    }
  }, []);

  // Tải lần đầu sau khi render (không setState đồng bộ trong effect)
  useEffect(() => { Promise.resolve().then(() => load()); }, [load]);

  if (!settings) return <Spin size="small" />;

  return (
    <Row gutter={[8, 8]}>
      {SETTING_KEYS.map((s) => (
        <Col key={s.key} xs={24} xl={12}>
          <SettingCard setting={s} value={settings[s.key]} canWrite={canWrite} onSaved={load} />
        </Col>
      ))}
    </Row>
  );
}

function SettingCard({ setting, value, canWrite, onSaved }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const { text } = await form.validateFields();
    setSaving(true);
    try {
      await websiteAdminService.updateSetting(setting.key, parseJsonText(text, null));
      message.success(`Đã lưu cấu hình "${setting.label}"`);
      onSaved();
    } catch (err) {
      message.error(apiError(err, 'Không lưu được cấu hình'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SectionCard
      title={`${setting.label} · ${setting.key}`}
      extra={canWrite && <Button size="small" type="primary" icon={<SaveOutlined />} loading={saving} onClick={save}>Lưu</Button>}
    >
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>{setting.hint}</Typography.Text>
      <Form form={form} size="small" initialValues={{ text: toJsonText(value) }} style={{ marginTop: 4 }}>
        <Form.Item name="text" rules={[jsonRule()]} style={{ marginBottom: 0 }}>
          <TextArea readOnly={!canWrite} autoSize={{ minRows: JSON_ROWS.min, maxRows: JSON_ROWS.max }} style={{ fontFamily: 'monospace', fontSize: 12 }} />
        </Form.Item>
      </Form>
    </SectionCard>
  );
}
