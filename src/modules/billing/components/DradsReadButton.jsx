import { useState } from 'react';
import { Button, Tooltip, message } from 'antd';
import { ExportOutlined } from '@ant-design/icons';
import { integrationService } from '../../../services/integrationService';

/**
 * [Đọc]: mở D-RADS ở tab mới, vào thẳng ca cần đọc (không đăng nhập lại).
 * Mở tab trống NGAY khi bấm rồi mới gán link, để trình duyệt không chặn popup sau lời gọi API.
 */
export default function DradsReadButton({ orderItemId, label = 'Đọc', onOpened }) {
  const [loading, setLoading] = useState(false);

  const open = async () => {
    const tab = window.open('about:blank', '_blank');
    setLoading(true);
    try {
      const res = await integrationService.openDradsReadSession(orderItemId);
      if (tab) tab.location.href = res.launchUrl;
      else window.location.href = res.launchUrl;
      onOpened?.(res);
    } catch (err) {
      tab?.close();
      message.error(err?.response?.data?.message || 'Không mở được D-RADS, vui lòng thử lại hoặc nhập kết quả tay');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Tooltip title="Mở D-RADS để đọc ca này. Kết quả đã duyệt tự gửi về đây.">
      <Button type="primary" ghost icon={<ExportOutlined />} loading={loading} onClick={open}>
        {label}
      </Button>
    </Tooltip>
  );
}
