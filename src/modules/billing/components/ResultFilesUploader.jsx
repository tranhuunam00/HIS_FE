import { useEffect, useState } from 'react';
import { Button, List, Popconfirm, Typography, Upload, message } from 'antd';
import { DeleteOutlined, FileImageOutlined, FilePdfOutlined, UploadOutlined } from '@ant-design/icons';
import { billingService } from '../../../services/billingService';

const { Text } = Typography;

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp';
const MAX_FILES = 10;
const MAX_MB = 20;

const apiError = (err, fallback) => {
  const msg = err?.response?.data?.message;
  return Array.isArray(msg) ? msg.join('; ') : msg || fallback;
};

/** Đính kèm tệp kết quả (PDF/ảnh) cho 1 dòng dịch vụ; tệp ở kho riêng tư, mở bằng link tạm. */
export default function ResultFilesUploader({ orderId, itemId }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Component được tạo lại theo từng dòng dịch vụ (key ở nơi dùng), nên chỉ tải 1 lần
  useEffect(() => {
    let alive = true;
    billingService
      .listResultFiles(orderId, itemId)
      .then((list) => alive && setFiles(list))
      .catch((err) => alive && message.error(apiError(err, 'Không tải được danh sách tệp kết quả')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [orderId, itemId]);

  const beforeUpload = async (file) => {
    if (file.size > MAX_MB * 1024 * 1024) {
      message.error(`Tệp vượt quá ${MAX_MB}MB`);
      return Upload.LIST_IGNORE;
    }
    setUploading(true);
    try {
      const saved = await billingService.uploadResultFile(orderId, itemId, file);
      setFiles((prev) => [...prev, saved]);
      message.success(`Đã đính kèm ${saved.fileName}`);
    } catch (err) {
      message.error(apiError(err, 'Không tải lên được tệp'));
    } finally {
      setUploading(false);
    }
    return Upload.LIST_IGNORE;
  };

  const open = async (f) => {
    try {
      const link = await billingService.getResultFileLink(orderId, itemId, f.id);
      window.open(link.url, '_blank', 'noopener');
    } catch (err) {
      message.error(apiError(err, 'Không mở được tệp'));
    }
  };

  const remove = async (f) => {
    try {
      await billingService.deleteResultFile(orderId, itemId, f.id);
      setFiles((prev) => prev.filter((x) => x.id !== f.id));
    } catch (err) {
      message.error(apiError(err, 'Không gỡ được tệp'));
    }
  };

  return (
    <div style={{ marginTop: 12 }}>
      <Upload accept={ACCEPT} multiple showUploadList={false} beforeUpload={beforeUpload} disabled={files.length >= MAX_FILES}>
        <Button icon={<UploadOutlined />} loading={uploading} disabled={files.length >= MAX_FILES}>
          Đính kèm tệp kết quả (PDF/ảnh)
        </Button>
      </Upload>
      <Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: 4 }}>
        Tối đa {MAX_FILES} tệp, mỗi tệp ≤ {MAX_MB}MB. Người bệnh xem được trên app khi kết quả đã lưu.
      </Text>
      <List
        size="small"
        loading={loading}
        dataSource={files}
        locale={{ emptyText: 'Chưa có tệp đính kèm' }}
        renderItem={(f) => (
          <List.Item
            actions={[
              <Button key="open" type="link" size="small" onClick={() => open(f)}>
                Xem
              </Button>,
              <Popconfirm key="del" title="Gỡ tệp này?" okText="Gỡ" cancelText="Không" onConfirm={() => remove(f)}>
                <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Gỡ tệp" />
              </Popconfirm>,
            ]}
          >
            <span>
              {f.contentType === 'application/pdf' ? <FilePdfOutlined /> : <FileImageOutlined />} {f.fileName}
            </span>
          </List.Item>
        )}
      />
    </div>
  );
}
