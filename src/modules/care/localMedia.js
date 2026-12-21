// Lấy camera/micro cho bác sĩ khi vào phòng khám từ xa.
// Laptop có Windows Hello (vd. Acer: "ACER QHD User Facing" + "ACER IR User Facing") đôi khi để Chrome
// chọn nhầm camera hồng ngoại làm mặc định → khung hình bác sĩ chỉ quay vòng/đen, người bệnh không thấy gì.

const INFRARED_CAMERA = /(^|[^a-z])(ir|infrared)([^a-z]|$)|hồng ngoại/i;

export const isInfraredCamera = (label) => INFRARED_CAMERA.test(String(label || ''));

/** Webcam thường đầu tiên (không phải camera IR) trong danh sách enumerateDevices(). */
export const pickVisibleCamera = (devices) =>
  (Array.isArray(devices) ? devices : []).find(
    (d) => d?.kind === 'videoinput' && d.deviceId && !isInfraredCamera(d.label),
  ) || null;

/** Thông báo dễ hiểu cho bác sĩ theo loại lỗi getUserMedia. */
export const describeCameraError = (err) => {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Trình duyệt đang chặn quyền camera. Bấm biểu tượng ổ khóa trên thanh địa chỉ → cho phép Camera, rồi vào lại phòng.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'Camera đang bị ứng dụng khác dùng (Zoom, Zalo, Teams, Camera, trình duyệt khác) hoặc bị tắt bằng phím/công tắc camera. Tắt ứng dụng đó rồi vào lại phòng.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Không tìm thấy webcam trên máy này — đã bật micro gọi thoại 2 chiều.';
    default:
      return 'Không bật được camera — đã bật micro gọi thoại 2 chiều.';
  }
};

/**
 * Bật camera + micro. Nếu trình duyệt chọn camera IR thì đổi sang webcam thường.
 * Trả về { stream, cameraError }: stream có thể chỉ có micro (cameraError cho biết vì sao), hoặc null.
 */
export async function acquireLocalMedia(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (!mediaDevices?.getUserMedia) return { stream: null, cameraError: null };

  let stream;
  let cameraError = null;
  try {
    stream = await mediaDevices.getUserMedia({ video: true, audio: true });
  } catch (err) {
    cameraError = err;
    // Fallback chỉ bật micro nếu không mở được camera
    stream = await mediaDevices.getUserMedia({ audio: true }).catch(() => null);
  }

  const videoTrack = stream?.getVideoTracks()[0];
  if (videoTrack && isInfraredCamera(videoTrack.label)) {
    const devices = await mediaDevices.enumerateDevices?.().catch(() => []);
    const camera = pickVisibleCamera(devices);
    if (camera) {
      const replacement = await mediaDevices
        .getUserMedia({ video: { deviceId: { exact: camera.deviceId } } })
        .catch(() => null);
      const newTrack = replacement?.getVideoTracks()[0];
      if (newTrack) {
        stream.removeTrack(videoTrack);
        videoTrack.stop();
        stream.addTrack(newTrack);
      }
    }
  }

  return { stream, cameraError };
}
