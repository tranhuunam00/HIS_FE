import { JSON_INDENT } from '../constants';

/** Chuỗi JSON để hiển thị trong ô soạn (giá trị rỗng → chuỗi rỗng). */
export const toJsonText = (value) => (value == null ? '' : JSON.stringify(value, null, JSON_INDENT));

/** Đọc lại JSON từ ô soạn; ô trống trả về giá trị mặc định. */
export const parseJsonText = (text, fallback) => {
  const t = (text ?? '').trim();
  return t ? JSON.parse(t) : fallback;
};

/** Rule antd Form: ô phải là JSON hợp lệ, đúng kiểu mảng/đối tượng nếu yêu cầu. */
export const jsonRule = (shape) => ({
  validator: (_, text) => {
    const t = (text ?? '').trim();
    if (!t) return Promise.resolve();
    try {
      const v = JSON.parse(t);
      if (shape === 'array' && !Array.isArray(v)) return Promise.reject(new Error('Phải là mảng JSON [ ... ]'));
      if (shape === 'object' && (v === null || typeof v !== 'object' || Array.isArray(v))) {
        return Promise.reject(new Error('Phải là đối tượng JSON { ... }'));
      }
      return Promise.resolve();
    } catch (e) {
      return Promise.reject(new Error(`JSON không hợp lệ: ${e.message}`));
    }
  },
});
