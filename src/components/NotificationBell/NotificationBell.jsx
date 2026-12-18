import { useCallback, useEffect, useState } from 'react';
import { Badge, Button, Empty, Popover, Tag } from 'antd';
import {
  BellOutlined,
  MessageOutlined,
  PhoneOutlined,
  VideoCameraOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { realtimeService } from '../../services/expansionService';
import { connectStaffRealtimeSocket } from '../../services/realtimeSocket';
import { CARE_ROUTES } from '../../modules/care/careUtils';
import { markStaffNoticesRead, readStaffNotices, subscribeStaffNotices } from '../../utils/staffNotices';

const hhmm = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const today = new Date().toDateString() === d.toDateString();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}${today ? '' : ` ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`}`;
};

const ICONS = {
  CALL_WAITING: <PhoneOutlined style={{ color: '#057f71' }} />,
  CALL_MISSED: <CloseCircleOutlined style={{ color: '#d4380d' }} />,
  CALL_ENDED: <VideoCameraOutlined style={{ color: '#8c8c8c' }} />,
  CHAT: <MessageOutlined style={{ color: '#1677ff' }} />,
};

/**
 * Chuông thông báo trên header Portal: người bệnh đang gọi chờ nghe máy, tin nhắn chưa đọc,
 * cuộc gọi nhỡ — các việc quan trọng cần bác sĩ / điều dưỡng xử lý ngay.
 */
export default function NotificationBell({ staffId }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notices, setNotices] = useState(readStaffNotices);
  const [waiting, setWaiting] = useState([]);
  const [unreadConvs, setUnreadConvs] = useState([]);

  const refresh = useCallback(() => {
    const branchId = localStorage.getItem('activeBranchId') || undefined;
    realtimeService
      .listSessions()
      .then((list) => setWaiting((list || []).filter((s) => s.status === 'WAITING' || s.status === 'ACTIVE')))
      .catch(() => {});
    realtimeService
      .listConversations(branchId)
      .then((list) =>
        setUnreadConvs(
          (list || []).filter((c) => c.unreadStaff > 0 && (!c.assignedStaffId || c.assignedStaffId === staffId)),
        ),
      )
      .catch(() => {});
  }, [staffId]);

  useEffect(() => {
    refresh();
    const unsub = subscribeStaffNotices(() => setNotices(readStaffNotices()));
    const sock = connectStaffRealtimeSocket();
    const onAny = () => refresh();
    sock?.on('notification:new', onAny);
    sock?.on('telehealth:answered', onAny);
    sock?.on('telehealth:ended', onAny);
    window.addEventListener('focus', onAny);
    const t = setInterval(refresh, 60_000);
    return () => {
      unsub();
      sock?.off('notification:new', onAny);
      sock?.off('telehealth:answered', onAny);
      sock?.off('telehealth:ended', onAny);
      window.removeEventListener('focus', onAny);
      clearInterval(t);
    };
  }, [refresh]);

  const unreadNotices = notices.filter((n) => !n.read && n.kind !== 'CHAT').length;
  const unreadChat = unreadConvs.reduce((s, c) => s + (c.unreadStaff || 0), 0);
  const count = waiting.length + unreadNotices + unreadChat;

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  const content = (
    <div className="notif-bell">
      {waiting.length > 0 && (
        <section>
          <div className="notif-bell__head">Đang gọi / chờ khám từ xa</div>
          {waiting.map((s) => (
            <div key={s.id} className="notif-bell__row is-urgent">
              <PhoneOutlined style={{ color: '#057f71', marginTop: 3 }} />
              <div className="notif-bell__main">
                <b>{s.patientName || 'Người bệnh'}</b>
                <small>
                  {s.patientPhone ? `${s.patientPhone} · ` : ''}Phòng {s.roomCode} · {hhmm(s.createdAt)}
                </small>
              </div>
              <Button
                size="small"
                type="primary"
                onClick={() => go(`${CARE_ROUTES.TELEHEALTH}?room=${encodeURIComponent(s.roomCode)}`)}
              >
                Nghe máy
              </Button>
            </div>
          ))}
        </section>
      )}
      {unreadConvs.length > 0 && (
        <section>
          <div className="notif-bell__head">Tin nhắn chưa đọc</div>
          {unreadConvs.map((c) => (
            <button
              key={c.id}
              type="button"
              className="notif-bell__row"
              onClick={() => go(`${CARE_ROUTES.TELEHEALTH}?conv=${encodeURIComponent(c.id)}`)}
            >
              <MessageOutlined style={{ color: '#1677ff', marginTop: 3 }} />
              <div className="notif-bell__main">
                <b>{c.patientName || c.title}</b>
                <small>{c.lastMessagePreview || ''}</small>
              </div>
              <Badge count={c.unreadStaff} />
            </button>
          ))}
        </section>
      )}
      <section>
        <div className="notif-bell__head">Gần đây</div>
        {notices.filter((n) => n.kind !== 'CHAT').length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Chưa có thông báo" />
        ) : (
          notices
            .filter((n) => n.kind !== 'CHAT')
            .slice(0, 12)
            .map((n) => (
              <div key={n.id} className={`notif-bell__row${n.read ? '' : ' is-unread'}`}>
                <span style={{ marginTop: 3 }}>{ICONS[n.kind] || <BellOutlined />}</span>
                <div className="notif-bell__main">
                  <b>{n.title}</b>
                  {n.body && <small>{n.body}</small>}
                </div>
                <small className="notif-bell__time">{hhmm(n.at)}</small>
                {n.kind === 'CALL_MISSED' && <Tag color="red">Nhỡ</Tag>}
              </div>
            ))
        )}
      </section>
    </div>
  );

  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) {
          refresh();
          markStaffNoticesRead();
        }
      }}
      title="Thông báo"
      content={content}
    >
      <Badge count={count} size="small" offset={[-4, 4]}>
        <Button
          type="text"
          aria-label={count ? `Thông báo (${count} mới)` : 'Thông báo'}
          icon={<BellOutlined className={waiting.length ? 'notif-bell__ringing' : ''} style={{ fontSize: 18 }} />}
        />
      </Badge>
    </Popover>
  );
}
