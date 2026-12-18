/**
 * Bộ tạo âm thanh chuông cuộc gọi đến (Web Audio API — không cần file âm thanh rời).
 */
let ctx = null;
let ringTimer = null;

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playBeep(freq, durationMs, delayMs = 0, volume = 0.14) {
  const c = ensureCtx();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime + delayMs / 1000;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

/** Đổ chuông báo cuộc gọi khám từ xa đến (lặp lại mỗi 2.4 giây cho đến khi dừng). */
export function startIncomingRingtone() {
  stopIncomingRingtone();
  const chime = () => {
    playBeep(784, 220, 0, 0.15);
    playBeep(988, 320, 240, 0.15);
  };
  chime();
  ringTimer = setInterval(chime, 2400);
}

export function stopIncomingRingtone() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
}

export function unlockCallAudio() {
  ensureCtx();
}

// --- Nhạc chờ "tút... tút..." khi bác sĩ gọi và đang chờ người bệnh nghe máy ---
let ringbackTimer = null;

export function startRingbackTone() {
  stopRingbackTone();
  const tut = () => {
    playBeep(440, 900, 0, 0.09);
    playBeep(480, 900, 0, 0.09);
  };
  tut();
  ringbackTimer = setInterval(tut, 3000);
}

export function stopRingbackTone() {
  if (ringbackTimer) {
    clearInterval(ringbackTimer);
    ringbackTimer = null;
  }
}
