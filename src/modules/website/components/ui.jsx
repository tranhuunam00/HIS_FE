import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Brain,
  CalendarDays,
  FileText,
  Heart,
  House,
  Link2,
  Syringe,
  Users,
  X,
} from 'lucide-react';

const ICONS = {
  activity: Activity,
  book: BookOpen,
  brain: Brain,
  calendar: CalendarDays,
  file: FileText,
  heart: Heart,
  home: House,
  link: Link2,
  syringe: Syringe,
  users: Users,
};

/** Ô biểu tượng mint bo góc (dùng cho thẻ thư viện, chủ đề...). */
export function IconTile({ name, size = 'md' }) {
  const Icon = ICONS[name] || FileText;
  return (
    <span className={`w-icon-tile w-icon-tile--${size}`}>
      <Icon size={size === 'sm' ? 15 : 18} strokeWidth={1.8} />
    </span>
  );
}

export function BrandLockup({ to = '/', compact = false }) {
  return (
    <Link to={to} className={`w-brand${compact ? ' w-brand--compact' : ''}`} aria-label="D-CARE – Trang chủ">
      <img src="/brand/dcare-mark-clear.png" alt="" width={44} height={44} draggable={false} />
      <span>
        <b>D-CARE</b>
        <small>An tâm từng nhịp sống</small>
      </span>
    </Link>
  );
}

export function Eyebrow({ children, light = false }) {
  return <div className={`w-eyebrow${light ? ' w-eyebrow--light' : ''}`}>{children}</div>;
}

export function SectionHead({ eyebrow, title, sub, action }) {
  return (
    <div className="w-section-head">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Pill({ tone = 'mint', children }) {
  return <span className={`w-pill w-pill--${tone}`}>{children}</span>;
}

/** Hộp thoại nội dung (đọc bài viết, xem infographic...). */
export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="w-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`w-modal__panel${wide ? ' w-modal__panel--wide' : ''}`}>
        <div className="w-modal__head">
          <h3>{title}</h3>
          <button type="button" className="w-icon-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>
        <div className="w-modal__body">{children}</div>
      </div>
    </div>
  );
}

/** Nội dung bài viết dạng đoạn văn / danh sách. */
export function ArticleBody({ body }) {
  return (
    <div className="w-article">
      {body.map((block, i) =>
        typeof block === 'string' ? (
          <p key={i}>{block}</p>
        ) : (
          <ul key={i}>
            {block.list.map((li) => (
              <li key={li}>{li}</li>
            ))}
          </ul>
        ),
      )}
    </div>
  );
}

/** Thông báo nhỏ góc màn hình. */
export function Toast({ message, onDone }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onDone, 3500);
    return () => clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className="w-toast" role="status">
      {message}
    </div>
  );
}
