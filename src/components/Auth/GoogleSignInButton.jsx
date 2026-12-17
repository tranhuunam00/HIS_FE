import { useEffect, useRef, useState } from 'react';

const GOOGLE_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';
/** Client ID OAuth dạng Web (công khai), dùng chung với app D-CARE. Origin của website phải nằm trong "Authorized JavaScript origins". */
const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || '506643667310-r9u7425ui324en7kh17sskspj5e55kte.apps.googleusercontent.com';
const MIN_WIDTH = 220;
const MAX_WIDTH = 400;

/** Nút "Tiếp tục với Google" của Google Identity Services; trả ID token qua onCredential. */
export default function GoogleSignInButton({ onCredential }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !ref.current) return;
      window.google.accounts.id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onCredential, ux_mode: 'popup' });
      ref.current.innerHTML = '';
      const width = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(ref.current.clientWidth || MAX_WIDTH)));
      window.google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'pill', text: 'continue_with', width, locale: 'vi' });
      setReady(true);
    };
    let script = document.querySelector(`script[src="${GOOGLE_SCRIPT_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = GOOGLE_SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', render);
    render();
    return () => {
      cancelled = true;
      script.removeEventListener('load', render);
    };
  }, [onCredential]);

  return (
    <div style={{ minHeight: 44, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div ref={ref} style={{ width: '100%', display: 'flex', justifyContent: 'center' }} />
      {!ready && <span style={{ fontSize: 13, opacity: 0.7 }}>Đang tải Google…</span>}
    </div>
  );
}
