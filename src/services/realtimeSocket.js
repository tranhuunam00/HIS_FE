import { io } from 'socket.io-client';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '');

export const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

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
