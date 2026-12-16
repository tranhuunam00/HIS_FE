/** Giới hạn dung lượng ảnh tải lên (khớp với backend: POST /upload). */
export const MAX_UPLOAD_MB = 5;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const isWithinUploadLimit = (file) => !!file && file.size <= MAX_UPLOAD_BYTES;

const STORAGE_BUCKET = import.meta.env.VITE_STORAGE_BUCKET || 'his-dao-care';

/**
 * Đường dẫn ảnh đã tải lên để hiển thị.
 * Backend lưu URL MinIO dạng http://<máy chủ>:<cổng>/<bucket>/<file>. Trên trang https trình duyệt chặn ảnh http
 * (mixed content), nên đổi sang /storage/<bucket>/<file> cùng tên miền: nginx chuyển tiếp tới MinIO
 * (xem deploy/nginx/his-fe.conf). Khi chạy http (dev) giữ nguyên URL gốc.
 */
export function toDisplayUrl(url) {
  if (!url || typeof window === 'undefined' || window.location.protocol !== 'https:') return url;
  const match = /^http:\/\/[^/]+\/(.+)$/i.exec(url);
  if (!match || !match[1].startsWith(`${STORAGE_BUCKET}/`)) return url;
  return `/storage/${match[1]}`;
}
