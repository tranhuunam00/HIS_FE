import { Empty, Tag } from 'antd';
import './Page.css';

/** Khung nội dung của một trang: nền xám-xanh nhạt, padding chuẩn. */
export function PageContainer({ children, fill = false }) {
  return <div className={`ui-page${fill ? ' ui-page--fill' : ''}`}>{children}</div>;
}

/** Tiêu đề trang thống nhất: tiêu đề 18px, mô tả 1 dòng, hành động bên phải. */
export function PageHeader({ title, description, icon, extra }) {
  return (
    <div className="ui-page-header">
      <div className="ui-page-header__main">
        {icon && <span className="ui-page-header__icon">{icon}</span>}
        <div style={{ minWidth: 0 }}>
          <h1 className="ui-page-header__title">{title}</h1>
          {description && <p className="ui-page-header__desc">{description}</p>}
        </div>
      </div>
      {extra && <div className="ui-page-header__extra">{extra}</div>}
    </div>
  );
}

/** Khối nội dung nền trắng, viền mảnh. */
export function SectionCard({ title, extra, children, bodyPadding = true, className = '', style }) {
  return (
    <section className={`ui-section ${className}`} style={style}>
      {(title || extra) && (
        <header className="ui-section__head">
          <span className="ui-section__title">{title}</span>
          {extra && <span className="ui-section__extra">{extra}</span>}
        </header>
      )}
      <div className={bodyPadding ? 'ui-section__body' : ''}>{children}</div>
    </section>
  );
}

/** Thanh bộ lọc nằm ngang, tự xuống dòng khi hẹp. */
export function FilterBar({ children, extra }) {
  return (
    <div className="ui-filter-bar">
      <div className="ui-filter-bar__fields">{children}</div>
      {extra && <div className="ui-filter-bar__extra">{extra}</div>}
    </div>
  );
}

/** Một ô trong FilterBar: nhãn nhỏ + control. */
export function FilterField({ label, children }) {
  return (
    <label className="ui-filter-field">
      {label && <span className="ui-filter-field__label">{label}</span>}
      {children}
    </label>
  );
}

/** Trạng thái rỗng gọn, có thể kèm hành động. */
export function EmptyState({ description = 'Chưa có dữ liệu', action }) {
  return (
    <div className="ui-empty">
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description} styles={{ image: { height: 40 } }} />
      {action}
    </div>
  );
}

/** Tag trạng thái lấy nhãn/màu từ constants/status.js. */
export function StatusTag({ status, meta, style }) {
  const item = meta?.[status];
  if (!item) return <Tag style={style}>{status ?? '—'}</Tag>;
  return (
    <Tag color={item.color} variant="filled" style={{ marginInlineEnd: 0, ...style }}>
      {item.label}
    </Tag>
  );
}
