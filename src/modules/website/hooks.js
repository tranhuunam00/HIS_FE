import { useEffect, useState } from 'react';
import { webApi } from './services/webApi';

/**
 * Tải dữ liệu bất đồng bộ cho trang website.
 * data = null khi đang tải; error là thông báo lỗi (nếu có).
 */
export function useAsync(load, deps = []) {
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(load)
      .then((data) => alive && setState({ data, error: null }))
      .catch((err) => alive && setState({ data: null, error: err?.message || 'Không tải được dữ liệu.' }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** Thông tin liên hệ, giới thiệu, pháp lý… do quản trị nhập. */
export const useSiteSettings = () => useAsync(() => webApi.getSettings()).data;

/** Tổng đài, email, giờ làm việc (cấu hình "contact"); các trường rỗng khi đang tải. */
export function useContact() {
  const c = useSiteSettings()?.contact || {};
  return { ...c, hotlineTel: c.hotline ? c.hotline.replace(/\s/g, '') : '' };
}
