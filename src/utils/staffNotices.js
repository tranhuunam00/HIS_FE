/**
 * Nhật ký thông báo quan trọng của nhân viên (cuộc gọi đến/nhỡ, tin nhắn người bệnh)
 * + thông báo hệ điều hành khi tab đang ẩn, để bác sĩ không bỏ lỡ cuộc gọi.
 */
const KEY = 'staffNotices';
const EVENT = 'staffNotices:changed';
const MAX = 50;

export function readStaffNotices() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function save(list) {
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  window.dispatchEvent(new Event(EVENT));
}

export function pushStaffNotice(notice) {
  const item = {
    id: notice.id || `${notice.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    read: false,
    ...notice,
  };
  const list = readStaffNotices().filter(
    (n) =>
      n.id !== item.id &&
      !(item.kind === 'CHAT' && n.kind === 'CHAT' && !n.read && n.conversationId === item.conversationId),
  );
  save([item, ...list]);
}

export function updateStaffNotice(id, patch) {
  save(readStaffNotices().map((n) => (n.id === id ? { ...n, ...patch } : n)));
}

export function markStaffNoticesRead() {
  save(readStaffNotices().map((n) => ({ ...n, read: true })));
}

export function subscribeStaffNotices(cb) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

export function requestDesktopNotifyPermission() {
  try {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  } catch {
    /* trình duyệt không hỗ trợ */
  }
}

/** Hiện thông báo hệ điều hành khi tab không được xem (đang ở tab/ứng dụng khác) */
export function desktopNotify(title, body, { tag, onClick } = {}) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (document.visibilityState === 'visible' && document.hasFocus()) return;
    const n = new Notification(title, { body, tag, renotify: !!tag, requireInteraction: !!tag });
    n.onclick = () => {
      window.focus();
      onClick?.();
      n.close();
    };
  } catch {
    /* bỏ qua */
  }
}

let titleTimer = null;
let originalTitle = null;
/** Nháy tiêu đề tab "📞 ĐANG GỌI…" để thấy ngay cả khi đang ở tab khác */
export function flashTitle(text) {
  stopFlashTitle();
  originalTitle = document.title;
  let on = false;
  titleTimer = setInterval(() => {
    on = !on;
    document.title = on ? text : originalTitle;
  }, 900);
}

export function stopFlashTitle() {
  if (titleTimer) clearInterval(titleTimer);
  titleTimer = null;
  if (originalTitle) document.title = originalTitle;
  originalTitle = null;
}
