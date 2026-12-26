import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { SOON_MESSAGE } from './tokens';

/** Nút/thao tác chưa có chức năng thật: bấm vào báo "đang phát triển". */
export function useSoon() {
  const ctx = useOutletContext();
  return (e) => {
    e?.preventDefault?.();
    ctx?.toast?.(SOON_MESSAGE);
  };
}

/** Toast của website (từ WebLayout). */
export function useToast() {
  const ctx = useOutletContext();
  return ctx?.toast || (() => {});
}

/** Vị trí người dùng (chỉ hỏi khi bấm "Tìm chi nhánh gần bạn"). */
export function useUserLocation() {
  const [state, setState] = useState({ loc: null, status: 'idle' });
  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setState({ loc: null, status: 'unsupported' });
      return;
    }
    setState((s) => ({ ...s, status: 'loading' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => setState({ loc: { lat: pos.coords.latitude, lng: pos.coords.longitude }, status: 'ok' }),
      () => setState({ loc: null, status: 'denied' }),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }, []);
  return { ...state, locate };
}
