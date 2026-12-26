/* Bộ công cụ dựng trang website theo bản thiết kế D-CARE (Website · 32 bảng W1.1–W7.10).
 * Markup trong các trang giữ nguyên style nội tuyến của thiết kế để khớp từng điểm ảnh;
 * màu lấy từ biến CSS (--bg, --accent…) khai báo ở website.css theo chế độ sáng/tối. */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toDisplayUrl } from '../../../utils/fileUrl';
import { ICON_PATHS } from './tokens';

/** Liên kết: đường dẫn nội bộ đi qua router, còn lại (tel:, mailto:, http…) là thẻ a thường. */
export function A({ href = '', children, ...rest }) {
  if (href.startsWith('/')) {
    return (
      <Link to={href} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
}

/* ---------- Mảnh dùng lại nhiều lần trong thiết kế ---------- */

const svgBase = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };

/** Biểu tượng nét theo tên (ICON_PATHS) hoặc đường d tuỳ ý. */
export function Icon({ name, d, size = 18, stroke, strokeWidth = 2, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" {...svgBase} stroke={stroke || 'currentColor'} strokeWidth={strokeWidth} style={style}>
      <path d={d || ICON_PATHS[name]} />
    </svg>
  );
}

/** Tiêu đề khu vực: nhãn nhỏ + h2 + mô tả, nút bên phải (giống mọi trang thiết kế). */
export function SectionHead({ eyebrow, title, sub, action, as: H = 'h2', size = 36 }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {eyebrow && <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>{eyebrow}</span>}
        <H style={{ margin: '0', fontSize: `${size}px`, lineHeight: '1.12', letterSpacing: '-1px', fontWeight: '700', maxWidth: '900px' }}>{title}</H>
        {sub && <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '620px', textAlign: 'justify' }}>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Nút viền nhỏ cạnh tiêu đề ("Tất cả bác sĩ →"). */
export function HeadLink({ href, children, onClick }) {
  return (
    <A href={href} onClick={onClick} style={{ height: '40px', padding: '0 14px', borderRadius: '10px', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: '600', color: 'var(--text)', background: 'var(--surface)' }}>
      {children} <Icon name="arrow" size={16} />
    </A>
  );
}

/** Nhãn tròn trạng thái (ok/warn/muted/accent/danger). */
export function Badge({ tone = 'ok', children, style }) {
  const tones = {
    ok: ['var(--ok)', 'var(--ok-soft)'],
    warn: ['var(--warn)', 'var(--warn-soft)'],
    danger: ['var(--danger)', 'var(--danger-soft)'],
    accent: ['var(--accent-ink)', 'var(--accent-soft)'],
    muted: ['var(--muted)', 'var(--surface-2)'],
  };
  const [c, bg] = tones[tone] || tones.ok;
  return <span style={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: '600', color: c, background: bg, padding: '4px 10px', borderRadius: '999px', whiteSpace: 'nowrap', ...style }}>{children}</span>;
}

/** Ô biểu tượng mint 40px. */
export function IconBox({ name, size = 40, icon = 20, radius = 12 }) {
  return (
    <span style={{ width: `${size}px`, height: `${size}px`, borderRadius: `${radius}px`, background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
      <Icon name={name} size={icon} />
    </span>
  );
}

/** Dòng gạch đầu có dấu tích. */
export function CheckItem({ children, color = 'var(--accent)', style }) {
  return (
    <li style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '14px', lineHeight: '1.5', ...style }}>
      <span style={{ color, marginTop: '2px', flex: '0 0 auto' }}>
        <Icon name="check" size={16} strokeWidth={2.5} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/**
 * Ảnh từ kho lưu trữ (ảnh bác sĩ, thành viên): trang chạy https thì link http của kho được đổi sang proxy /storage
 * (trình duyệt chặn ảnh http trong trang https); ảnh lỗi hoặc không có thì hiện ảnh dự phòng.
 */
export function PhotoImg({ src, fallback, alt = '', ...rest }) {
  const url = toDisplayUrl(src) || fallback;
  const [failed, setFailed] = useState('');
  const shown = failed === url && fallback ? fallback : url;
  return <img {...rest} alt={alt} src={shown} onError={() => url !== fallback && setFailed(url)} />;
}
