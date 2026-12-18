import { io } from 'socket.io-client';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

/**
 * Lọc cấu hình ICE từ máy chủ: URL sai định dạng hoặc TURN thiếu username/credential làm
 * `new RTCPeerConnection` ném lỗi → không gửi được offer/answer → hai bên không thấy/nghe nhau.
 */
export function sanitizeIceServers(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((s) => {
    const urls = (Array.isArray(s?.urls) ? s.urls : [s?.urls]).filter(
      (u) => typeof u === 'string' && /^(stun|stuns|turn|turns):\S+$/i.test(u.trim()),
    );
    const stun = urls.filter((u) => /^stuns?:/i.test(u));
    const turn = urls.filter((u) => /^turns?:/i.test(u));
    if (turn.length && s.username && s.credential) {
      out.push({ urls: turn, username: String(s.username), credential: String(s.credential) });
    } else if (turn.length) {
      console.warn('[webrtc] Bỏ qua TURN thiếu username/credential:', turn);
    }
    if (stun.length) out.push({ urls: stun });
  });
  return out.length ? out : ICE_SERVERS;
}

/** Tạo RTCPeerConnection; cấu hình máy chủ lỗi thì quay về STUN mặc định thay vì hỏng cả cuộc gọi. */
export function createPeerConnection(iceServers) {
  try {
    return new RTCPeerConnection({ iceServers: sanitizeIceServers(iceServers) });
  } catch (err) {
    console.warn('[webrtc] Cấu hình ICE không hợp lệ, dùng STUN mặc định:', err);
    return new RTCPeerConnection({ iceServers: ICE_SERVERS });
  }
}

let staffSocket = null;
let staffToken = null;

export function connectStaffRealtimeSocket() {
  const token = localStorage.getItem('accessToken');
  if (!token) return null;
  if (staffSocket && staffToken === token) {
    if (!staffSocket.connected) staffSocket.connect();
    return staffSocket;
  }
  if (staffSocket) staffSocket.disconnect();
  staffToken = token;
  staffSocket = io(API_ORIGIN || window.location.origin, {
    path: '/api/v1/socket.io',
    transports: ['websocket', 'polling'],
    auth: { token },
    autoConnect: true,
  });
  return staffSocket;
}
