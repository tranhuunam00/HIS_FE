import { Link } from 'react-router-dom';
import { ArticleBody, Modal } from './ui';
import { findLibraryItem } from '../data/libraryLookup';
import { WEB_ROUTES } from '../data/site';

/** Hộp thoại đọc bài viết / cẩm nang / infographic. */
export default function LibraryReader({ kind, id, onClose }) {
  const item = findLibraryItem(kind, id);
  if (!item) return null;
  return (
    <Modal title={item.title} onClose={onClose}>
      <div className="w-article__meta">{item.meta}</div>
      {item.steps ? (
        <div className="w-info" style={{ padding: 0 }}>
          <ol>
            {item.steps.map((s, i) => (
              <li key={s}>
                <span>{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <ArticleBody body={item.body} />
      )}
      <div style={{ marginTop: 20, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Link to={WEB_ROUTES.BOOKING} className="w-btn w-btn--primary" onClick={onClose}>
          Đặt lịch với bác sĩ gia đình
        </Link>
        <button type="button" className="w-btn w-btn--outline" onClick={onClose}>
          Đóng
        </button>
      </div>
    </Modal>
  );
}
