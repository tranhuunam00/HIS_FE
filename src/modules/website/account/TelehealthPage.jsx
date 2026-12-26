import { useCallback, useEffect, useMemo, useState } from 'react';
import { A, PhotoImg } from '../design/kit';
import { useSoon } from '../design/hooks';
import { webApi } from '../services/webApi';
import { DOCTOR_ART } from '../data/site';
import { AccountHead } from './AccountShell';
import { EmptyNote } from './AccountUi';
import { CARD, H2, LINK, apptAt, dateTime, dayMonth, doctorOf, hhmm, nextAppointment, pillStyle, useAccount, visitSort, vitalSeries, weekday } from './accountData';

const dot = (tone) => ({ width: '10px', height: '10px', borderRadius: '50%', background: tone === 'ok' ? 'var(--ok)' : tone === 'warn' ? 'var(--warn)' : tone === 'danger' ? 'var(--danger)' : 'var(--line)', flex: '0 0 auto' });

/** Kiểm tra thiết bị thật của trình duyệt: quyền camera/micro và tốc độ mạng. */
function useDeviceCheck() {
  const [state, setState] = useState({ camera: null, mic: null, net: null });

  const inspect = useCallback(async () => {
    const md = navigator.mediaDevices;
    const conn = navigator.connection;
    const net = !navigator.onLine
      ? { tone: 'danger', text: 'Mất kết nối mạng' }
      : conn?.downlink
        ? { tone: conn.downlink >= 2 ? 'ok' : 'warn', text: `${conn.downlink} Mbps · ${conn.downlink >= 2 ? 'ổn định' : 'hơi chậm'}` }
        : { tone: 'ok', text: 'Đang trực tuyến' };
    if (!md?.enumerateDevices) {
      setState({ camera: { tone: 'danger', text: 'Trình duyệt không hỗ trợ' }, mic: { tone: 'danger', text: 'Trình duyệt không hỗ trợ' }, net });
      return;
    }
    const list = await md.enumerateDevices().catch(() => []);
    const perm = async (name) => {
      try {
        return (await navigator.permissions.query({ name })).state;
      } catch {
        return 'prompt';
      }
    };
    const describe = async (kind, name, label) => {
      const devices = list.filter((d) => d.kind === kind);
      if (!devices.length) return { tone: 'danger', text: `Không tìm thấy ${label}` };
      const p = await perm(name);
      if (p === 'granted') return { tone: 'ok', text: `${devices[0].label || label} · đã cấp quyền` };
      if (p === 'denied') return { tone: 'danger', text: 'Đã chặn quyền – mở cài đặt trình duyệt' };
      return { tone: 'warn', text: 'Chưa cấp quyền' };
    };
    setState({ camera: await describe('videoinput', 'camera', 'camera'), mic: await describe('audioinput', 'microphone', 'micro'), net });
  }, []);

  /** Xin quyền camera + micro rồi tắt ngay (chỉ để kiểm tra). */
  const request = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      /* người dùng từ chối: inspect() sẽ báo "Đã chặn quyền" */
    }
    inspect();
  }, [inspect]);

  useEffect(() => {
    Promise.resolve().then(inspect);
  }, [inspect]);
  return [state, request];
}

/** Cuộc gọi khám từ xa đã diễn ra (từ lịch sử hoạt động của hồ sơ). */
function useCalls(patients) {
  const [calls, setCalls] = useState(null);
  const ids = patients.map((p) => p.id).join(',');
  useEffect(() => {
    if (!ids) return undefined;
    let alive = true;
    Promise.all(
      ids.split(',').map((id) =>
        webApi
          .getActivity(id)
          .then((l) => (Array.isArray(l) ? l : []).filter((i) => i.kind === 'CALL').map((i) => ({ ...i, patientId: id })))
          .catch(() => []),
      ),
    ).then((all) => alive && setCalls(all.flat().sort((a, b) => new Date(b.at) - new Date(a.at))));
    return () => {
      alive = false;
    };
  }, [ids]);
  return calls;
}

/** W2.4 Khám trực tuyến: phòng chờ, kiểm tra thiết bị, lịch tư vấn. */
export default function TelehealthPage() {
  const soon = useSoon();
  const { loading, patients, household, byPatient, member } = useAccount();
  const [devices, requestDevices] = useDeviceCheck();
  const [share, setShare] = useState({ visit: true, bp: true, rx: true, other: false });
  const [consent, setConsent] = useState(true);
  const calls = useCalls(patients);
  const [openedAt] = useState(() => Date.now());

  const d = member ? byPatient[member.id] : null;
  const visits = useMemo(() => [...(d?.visits || [])].sort(visitSort), [d]);
  const doctor = doctorOf(household, visits);
  const next = nextAppointment(patients, byPatient);
  const lastVisit = visits.find((v) => v.status === 'COMPLETED');
  const bpCount = vitalSeries('BLOOD_PRESSURE', d?.vitals, []).filter((p) => openedAt - new Date(p.at) < 30 * 86400000).length;
  const rxCount = lastVisit?.prescriptions?.length || 0;
  const shares = [
    ['visit', lastVisit ? `Kết quả khám ${dayMonth(lastVisit.createdAt)}` : 'Kết quả khám gần nhất', lastVisit ? lastVisit.diagnosis || lastVisit.reason || 'Lượt khám' : 'Chưa có'],
    ['bp', 'Biểu đồ huyết áp 30 ngày', bpCount ? `${bpCount} số đo tại nhà` : 'Chưa có số đo'],
    ['rx', 'Đơn thuốc đang dùng', rxCount ? `${rxCount} thuốc` : 'Chưa có'],
    ['other', 'Ảnh, tài liệu khác', 'Tải lên từ máy'],
  ];
  const nameOf = (id) => patients.find((p) => p.id === id)?.fullName || '';
  const art = doctor?.gender === 'MALE' ? DOCTOR_ART.MALE[0] : DOCTOR_ART.FEMALE[0];
  const checks = [
    ['Camera', devices.camera],
    ['Micro', devices.mic],
    ['Kết nối', devices.net],
  ];
  const needPermission = checks.some(([, c]) => c && c.tone !== 'ok');

  return (
    <>
      <AccountHead title="Khám trực tuyến" sub="Phòng chờ, kiểm tra thiết bị và phòng khám video với bác sĩ" />
      <div className="w-acc-grid2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)', gap: '16px', alignItems: 'start' }}>
        <section style={{ ...CARD, gap: '16px' }}>
          <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <PhotoImg src={doctor?.avatarUrl} fallback={art} width="64" height="64" style={{ width: '64px', height: '64px', borderRadius: '18px', objectFit: 'cover', display: 'block' }} />
            <span style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '0' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1px', color: 'var(--accent-ink)' }}>
                {next ? `LỊCH HẸN · ${weekday(apptAt(next))} ${dayMonth(apptAt(next))} ${hhmm(next.startTime)}` : 'PHIÊN TƯ VẤN · BÁC SĨ GIA ĐÌNH'}
              </span>
              <strong style={{ fontSize: '20px' }}>{next ? `${next.service?.name || 'Khám bệnh'} · ${next.patient?.fullName || ''}` : `Tư vấn từ xa · ${member?.fullName || 'cả nhà'}`}</strong>
              <span style={{ fontSize: '14px', color: 'var(--muted)' }}>
                {doctor ? (
                  <>
                    <A href={`/bac-si/${doctor.id}`} style={LINK}>
                      {doctor.fullName}
                    </A>
                    {doctor.specialty?.name ? ` · ${doctor.specialty.name}` : ''}
                  </>
                ) : (
                  'Bác sĩ trực của D-CARE sẽ nhận cuộc gọi'
                )}
              </span>
            </span>
          </div>

          <div style={{ background: 'var(--surface-2)', borderRadius: '16px', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="w-acc-grid3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px' }}>
              {checks.map(([label, c]) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '0' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: '600' }}>
                    <span style={dot(c?.tone)} />
                    {label}
                  </span>
                  <span style={{ fontSize: '12px', color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c ? c.text : 'Đang kiểm tra…'}</span>
                </div>
              ))}
            </div>
            {needPermission && (
              <button type="button" onClick={requestDevices} style={{ alignSelf: 'flex-start', height: '34px', padding: '0 12px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--accent-ink)', font: 'inherit', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                Cho phép camera & micro để kiểm tra
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <strong style={{ fontSize: '15px' }}>Chia sẻ với bác sĩ trước khi vào phòng</strong>
            {shares.map(([k, t, s]) => (
              <label key={k} style={{ display: 'flex', gap: '10px', alignItems: 'center', fontSize: '14px', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: '12px' }}>
                <input type="checkbox" checked={share[k]} onChange={() => setShare((x) => ({ ...x, [k]: !x[k] }))} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)' }} />
                <span style={{ flex: '1 1 140px', minWidth: '0' }}>{t}</span>
                <span style={{ fontSize: '12px', color: 'var(--muted)', textAlign: 'right', flex: '0 1 auto', minWidth: '0', maxWidth: '50%' }}>{s}</span>
              </label>
            ))}
          </div>
          <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)' }}>
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ width: '18px', height: '18px', accentColor: 'var(--accent)', marginTop: '1px', flex: '0 0 auto' }} />
            Tôi đồng ý khám bệnh từ xa và cho phép ghi nhận nội dung tư vấn vào hồ sơ. Trường hợp cấp cứu, vui lòng gọi 115.
          </label>
          <button
            type="button"
            onClick={soon}
            disabled={!consent}
            style={{ height: '54px', borderRadius: '14px', border: '0', background: 'var(--accent)', color: 'var(--on-accent)', font: 'inherit', fontSize: '16px', fontWeight: '700', cursor: consent ? 'pointer' : 'not-allowed', opacity: consent ? 1 : 0.5, boxShadow: '0 8px 20px rgba(0,133,123,0.25)' }}
          >
            Vào phòng khám
          </button>
        </section>

        <section style={CARD}>
          <h2 style={H2}>Lịch khám trực tuyến</h2>
          {calls === null || loading ? (
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Đang tải…</span>
          ) : calls.length ? (
            calls.slice(0, 6).map((c) => {
              const missed = c.status === 'MISSED';
              return (
                <div key={c.id} style={{ border: '1px solid var(--line)', borderRadius: '14px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <strong style={{ fontSize: '14px' }}>{c.title}</strong>
                    <span style={pillStyle(missed ? 'danger' : 'muted')}>{missed ? 'Cuộc gọi nhỡ' : 'Hoàn tất'}</span>
                  </span>
                  <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{[dateTime(c.at), nameOf(c.patientId)].filter(Boolean).join(' · ')}</span>
                </div>
              );
            })
          ) : (
            <EmptyNote>Chưa có phiên tư vấn trực tuyến nào.</EmptyNote>
          )}
          <A href="/kham-tu-xa" style={{ height: '44px', borderRadius: '12px', border: '1px solid var(--line)', color: 'var(--accent-ink)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            + Đặt phiên tư vấn mới
          </A>
        </section>
      </div>
    </>
  );
}
