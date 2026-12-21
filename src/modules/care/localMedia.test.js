// Chạy: node --test src/modules/care/localMedia.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { acquireLocalMedia, describeCameraError, isInfraredCamera, pickVisibleCamera } from './localMedia.js';

const track = (kind, label) => ({ kind, label, stopped: false, stop() { this.stopped = true; } });
const stream = (tracks) => ({
  tracks: [...tracks],
  getVideoTracks() { return this.tracks.filter((t) => t.kind === 'video'); },
  removeTrack(t) { this.tracks = this.tracks.filter((x) => x !== t); },
  addTrack(t) { this.tracks.push(t); },
});
const err = (name) => Object.assign(new Error(name), { name });

test('isInfraredCamera: nhận diện camera IR, bỏ qua webcam thường và input lạ', () => {
  assert.equal(isInfraredCamera('ACER IR User Facing (04f2:b81a)'), true);
  assert.equal(isInfraredCamera('Integrated Infrared Camera'), true);
  assert.equal(isInfraredCamera('Camera hồng ngoại'), true);
  assert.equal(isInfraredCamera('ACER QHD User Facing (04f2:b81a)'), false);
  assert.equal(isInfraredCamera('HD Webcam IRIS'), false); // "IRIS" không phải IR
  assert.equal(isInfraredCamera(''), false);
  assert.equal(isInfraredCamera(undefined), false);
  assert.equal(isInfraredCamera(null), false);
});

test('pickVisibleCamera: chọn webcam thường đầu tiên, trả null khi không có', () => {
  const devices = [
    { kind: 'audioinput', deviceId: 'mic', label: 'Mic' },
    { kind: 'videoinput', deviceId: 'ir', label: 'ACER IR User Facing' },
    { kind: 'videoinput', deviceId: 'rgb', label: 'ACER QHD User Facing' },
  ];
  assert.equal(pickVisibleCamera(devices).deviceId, 'rgb');
  assert.equal(pickVisibleCamera([devices[1]]), null);
  assert.equal(pickVisibleCamera([{ kind: 'videoinput', deviceId: '', label: 'x' }]), null);
  assert.equal(pickVisibleCamera([]), null);
  assert.equal(pickVisibleCamera(null), null);
});

test('describeCameraError: thông báo theo từng loại lỗi', () => {
  assert.match(describeCameraError(err('NotAllowedError')), /chặn quyền camera/);
  assert.match(describeCameraError(err('SecurityError')), /chặn quyền camera/);
  assert.match(describeCameraError(err('NotReadableError')), /ứng dụng khác/);
  assert.match(describeCameraError(err('TrackStartError')), /ứng dụng khác/);
  assert.match(describeCameraError(err('AbortError')), /ứng dụng khác/);
  assert.match(describeCameraError(err('NotFoundError')), /Không tìm thấy webcam/);
  assert.match(describeCameraError(err('OverconstrainedError')), /Không tìm thấy webcam/);
  assert.match(describeCameraError(err('Weird')), /Không bật được camera/);
  assert.equal(typeof describeCameraError(null), 'string');
});

test('acquireLocalMedia: không có mediaDevices → stream null', async () => {
  assert.deepEqual(await acquireLocalMedia(undefined), { stream: null, cameraError: null });
  assert.deepEqual(await acquireLocalMedia({}), { stream: null, cameraError: null });
});

test('acquireLocalMedia: webcam thường → giữ nguyên, không gọi enumerateDevices', async () => {
  const s = stream([track('video', 'ACER QHD User Facing'), track('audio', 'Mic')]);
  let enumerated = false;
  const md = { getUserMedia: async () => s, enumerateDevices: async () => { enumerated = true; return []; } };
  const res = await acquireLocalMedia(md);
  assert.equal(res.stream, s);
  assert.equal(res.cameraError, null);
  assert.equal(enumerated, false);
});

test('acquireLocalMedia: camera IR → đổi sang webcam thường theo deviceId', async () => {
  const ir = track('video', 'ACER IR User Facing');
  const rgb = track('video', 'ACER QHD User Facing');
  const s = stream([ir, track('audio', 'Mic')]);
  const calls = [];
  const md = {
    getUserMedia: async (c) => { calls.push(c); return calls.length === 1 ? s : stream([rgb]); },
    enumerateDevices: async () => [
      { kind: 'videoinput', deviceId: 'ir', label: ir.label },
      { kind: 'videoinput', deviceId: 'rgb', label: rgb.label },
    ],
  };
  const res = await acquireLocalMedia(md);
  assert.deepEqual(calls[1], { video: { deviceId: { exact: 'rgb' } } });
  assert.equal(res.stream.getVideoTracks()[0], rgb);
  assert.equal(ir.stopped, true);
  assert.equal(res.stream.tracks.length, 2);
});

test('acquireLocalMedia: chỉ có camera IR / đổi camera lỗi → giữ stream gốc', async () => {
  const ir = track('video', 'ACER IR User Facing');
  const s = stream([ir]);
  const onlyIr = { getUserMedia: async () => s, enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'ir', label: ir.label }] };
  assert.equal((await acquireLocalMedia(onlyIr)).stream.getVideoTracks()[0], ir);

  let n = 0;
  const failing = {
    getUserMedia: async () => { n += 1; if (n > 1) throw err('NotReadableError'); return s; },
    enumerateDevices: async () => [{ kind: 'videoinput', deviceId: 'rgb', label: 'Webcam' }],
  };
  const res = await acquireLocalMedia(failing);
  assert.equal(res.stream.getVideoTracks()[0], ir);
  assert.equal(ir.stopped, false);
});

test('acquireLocalMedia: camera lỗi → fallback micro và trả cameraError', async () => {
  const audioOnly = stream([track('audio', 'Mic')]);
  const md = { getUserMedia: async (c) => { if (c.video) throw err('NotReadableError'); return audioOnly; } };
  const res = await acquireLocalMedia(md);
  assert.equal(res.stream, audioOnly);
  assert.equal(res.cameraError.name, 'NotReadableError');
});

test('acquireLocalMedia: cả camera và micro lỗi → stream null kèm lỗi', async () => {
  const md = { getUserMedia: async () => { throw err('NotAllowedError'); } };
  const res = await acquireLocalMedia(md);
  assert.equal(res.stream, null);
  assert.equal(res.cameraError.name, 'NotAllowedError');
});
