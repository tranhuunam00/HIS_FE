import { useEffect, useState } from 'react';
import { getWebSession, onWebSessionChange } from './services/webApi';

export const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const pad = (n) => String(n).padStart(2, '0');

/** Ngày địa phương dạng YYYY-MM-DD. */
export const toDateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Đọc 'YYYY-MM-DD' theo giờ địa phương. */
export function parseDateKey(key) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(key || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(key);
}

export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/** 15/12 */
export const dayMonth = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

/** T3 15/12 */
export const shortDay = (d) => `${WEEKDAY_SHORT[d.getDay()]} ${dayMonth(d)}`;

/** dd/mm/yyyy */
export const fullDate = (value) => {
  if (!value) return '';
  const d = value instanceof Date ? value : parseDateKey(value);
  return Number.isNaN(d.getTime()) ? '' : `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export const toMinutes = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export const toHHMM = (mins) => `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`;

/** Địa chỉ ngắn của chi nhánh từ các trường rời ở backend. */
export const branchAddress = (b) => [b?.addressDetail, b?.district, b?.province].filter(Boolean).join(', ') || 'Đang cập nhật địa chỉ';

/** Phiên người bệnh trên website (cập nhật khi đăng nhập/đăng xuất ở tab khác). */
export function useWebSession() {
  const [session, setSession] = useState(getWebSession);
  useEffect(() => onWebSessionChange(() => setSession(getWebSession())), []);
  return session;
}

const THEME_KEY = 'dcare:web:theme';

export function useWebTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'light');
  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}
