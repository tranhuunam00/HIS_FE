import { Button, Popover, Space, Typography } from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
import { StatusTag } from '../../../components/Page/Page';
import { DRADS_STATUS_META } from '../../../constants/status';
import { formatDateTime } from '../../../utils/format';

const { Text, Paragraph } = Typography;
const POPOVER_WIDTH = 460;

const readerName = (reader) =>
  reader ? [reader.academicTitle, reader.degree, reader.fullName].filter(Boolean).join(' ') : null;

/** Nhãn trạng thái ca trên D-RADS + xem kết quả đã duyệt (mô tả, kết luận, đề nghị, người đọc). */
export default function DradsResultInfo({ state }) {
  if (!state?.externalStatus) return null;
  const r = state.result;
  const content = r && (
    <div style={{ width: POPOVER_WIDTH, maxHeight: 420, overflow: 'auto' }}>
      {r.findingsText && (
        <>
          <Text type="secondary" style={{ fontSize: 12 }}>MÔ TẢ</Text>
          <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{r.findingsText}</Paragraph>
        </>
      )}
      <Text type="secondary" style={{ fontSize: 12 }}>KẾT LUẬN</Text>
      <Paragraph strong style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{r.conclusion || '—'}</Paragraph>
      {r.recommendation && (
        <>
          <Text type="secondary" style={{ fontSize: 12 }}>ĐỀ NGHỊ</Text>
          <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 8 }}>{r.recommendation}</Paragraph>
        </>
      )}
      <Text type="secondary" style={{ fontSize: 12 }}>
        {[readerName(r.reader), r.approvedAt && `duyệt ${formatDateTime(r.approvedAt)}`, `bản ${r.version}`]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </div>
  );

  return (
    <Space size={4} wrap style={{ marginTop: 2 }}>
      <StatusTag status={state.externalStatus} meta={DRADS_STATUS_META} />
      <Text type="secondary" style={{ fontSize: 11 }}>{state.accessionNo}</Text>
      {r && (
        <Popover title="Kết quả từ D-RADS" content={content} trigger="click" placement="rightTop">
          <Button size="small" type="link" icon={<FileSearchOutlined />} style={{ padding: 0, height: 'auto' }}>
            Xem kết quả
          </Button>
        </Popover>
      )}
      {state.lastError && (
        <Text type="danger" style={{ fontSize: 11 }}>
          Lỗi đồng bộ: {state.lastError}
        </Text>
      )}
    </Space>
  );
}
