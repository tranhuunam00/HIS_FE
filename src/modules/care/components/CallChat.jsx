import { useEffect, useRef, useState } from 'react';
import { Button, Empty, Input, Space } from 'antd';
import { FileOutlined, PaperClipOutlined, SendOutlined } from '@ant-design/icons';
import { toDisplayUrl, MAX_UPLOAD_MB, isWithinUploadLimit } from '../../../utils/fileUrl';
import { hhmm } from '../careUtils';

const IMAGE_RE = /\.(png|jpe?g|gif|webp|bmp|heic)(\?|$)/i;
const isImageUrl = (url) => IMAGE_RE.test(String(url || ''));

/** Tên tệp hiển thị: lấy từ nội dung "📎 ten-tep.pdf", nếu không thì từ đường dẫn */
const fileLabel = (m, url) => {
  const fromContent = /^📎\s*(.+)$/.exec(String(m?.content || '').split('\n')[0]);
  if (fromContent) return fromContent[1];
  return decodeURIComponent(String(url || '').split('/').pop() || 'Tệp đính kèm');
};

/** Nội dung một tin: chữ + ảnh xem trước / liên kết tệp */
export function ChatMessageBody({ m, dark }) {
  const atts = Array.isArray(m.attachments) ? m.attachments : [];
  const isFileOnly = atts.length > 0 && /^📎/.test(String(m.content || ''));
  return (
    <>
      {!isFileOnly && <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.content}</div>}
      {atts.map((url) => {
        const href = toDisplayUrl(url);
        return isImageUrl(url) ? (
          <a key={url} href={href} target="_blank" rel="noreferrer" style={{ display: 'block', marginTop: 4 }}>
            <img src={href} alt={fileLabel(m, url)} style={{ maxWidth: 220, maxHeight: 160, borderRadius: 8, display: 'block' }} />
          </a>
        ) : (
          <a
            key={url}
            href={href}
            target="_blank"
            rel="noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, color: dark ? '#fff' : '#057f71', textDecoration: 'underline' }}
          >
            <FileOutlined /> {fileLabel(m, url)}
          </a>
        );
      })}
    </>
  );
}

/** Danh sách tin nhắn (bên phải là tin của nhân viên) */
export function ChatThread({ messages, height = 320, compact = false, emptyText = 'Chưa có tin nhắn nào trong hội thoại này' }) {
  const endRef = useRef(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);
  return (
    <div
      style={{
        height,
        overflowY: 'auto',
        background: compact ? '#0f2236' : '#f8fafc',
        border: `1px solid ${compact ? '#1e3a5f' : '#e2e8f0'}`,
        borderRadius: 12,
        padding: compact ? 8 : 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      {messages.length === 0 ? (
        compact ? (
          <div style={{ color: '#94a3b8', fontSize: 12.5, textAlign: 'center', margin: 'auto' }}>{emptyText}</div>
        ) : (
          <Empty description={emptyText} />
        )
      ) : (
        messages.map((m) => {
          const isStaff = m.senderRole === 'STAFF';
          return (
            <div
              key={m.id}
              style={{
                alignSelf: isStaff ? 'flex-end' : 'flex-start',
                maxWidth: '82%',
                background: isStaff ? '#057f71' : '#fff',
                color: isStaff ? '#fff' : '#0f172a',
                border: isStaff ? 'none' : '1px solid #e2e8f0',
                borderRadius: 12,
                padding: compact ? '6px 10px' : '8px 12px',
                fontSize: compact ? 13 : undefined,
              }}
            >
              <div style={{ fontSize: 11, opacity: 0.78, marginBottom: 2 }}>
                {m.senderName} · {m.createdAt ? hhmm(new Date(m.createdAt)) : ''}
              </div>
              <ChatMessageBody m={m} dark={isStaff} />
            </div>
          );
        })
      )}
      <div ref={endRef} />
    </div>
  );
}

/**
 * Ô nhập tin + đính kèm tệp (ảnh, PDF, kết quả...). onSend({ content, kind, attachments }).
 * uploadFile(file) → URL đã lưu trên máy chủ.
 */
export function ChatComposer({ onSend, uploadFile, disabled, placeholder, onError }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const sendText = async () => {
    const content = text.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      await onSend({ content });
      setText('');
    } catch (err) {
      onError?.(err);
    } finally {
      setBusy(false);
    }
  };

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isWithinUploadLimit(file)) {
      onError?.(new Error(`Tệp lớn hơn ${MAX_UPLOAD_MB}MB`));
      return;
    }
    setBusy(true);
    try {
      const url = await uploadFile(file);
      await onSend({ content: `📎 ${file.name}`, kind: file.type.startsWith('image/') ? 'IMAGE' : 'FILE', attachments: [url] });
    } catch (err) {
      onError?.(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Space.Compact style={{ width: '100%' }}>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
        style={{ display: 'none' }}
        onChange={pickFile}
      />
      <Button icon={<PaperClipOutlined />} disabled={disabled || busy} onClick={() => fileRef.current?.click()} title="Gửi ảnh / tệp" />
      <Input
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onPressEnter={sendText}
        placeholder={placeholder}
        maxLength={2000}
      />
      <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={disabled} onClick={sendText}>
        Gửi
      </Button>
    </Space.Compact>
  );
}
