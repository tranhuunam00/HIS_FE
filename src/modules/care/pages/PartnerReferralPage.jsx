import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { App, Button, Input, Result, Spin } from 'antd';
import BrandLogo from '../../../components/Brand/BrandLogo';
import { partnerReferralService } from '../../../services/careService';
import { PRIORITY_LABEL, apiError, ddmm, genderLabel } from '../careUtils';
import '../care.css';

const KIND_LABEL = { PDF: 'PDF', DICOM: 'DICOM', CHART: 'Biểu đồ', EMR: 'Bệnh án', SCREENING: 'Sàng lọc' };
const OTP_LENGTH = 6;
const MAX_FILE_MB = 10;

const pad = (n) => String(n).padStart(2, '0');
function useCountdown(until) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!until) return null;
  const s = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Cổng chuyển tuyến đối tác: không cần tài khoản, mở bằng QR + OTP (thiết kế trang 59). */
export default function PartnerReferralPage() {
  const { token } = useParams();
  const { message } = App.useApp();
  const [peek, setPeek] = useState(null);
  const [error, setError] = useState(null);
  const [otp, setOtp] = useState('');
  const [data, setData] = useState(null);
  const [opening, setOpening] = useState(false);
  const [form, setForm] = useState({ diagnosis: '', treatment: '', recommendation: '' });
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const fileRef = useRef(null);
  const countdown = useCountdown(peek?.expiresAt);

  useEffect(() => {
    partnerReferralService
      .peek(token)
      .then(setPeek)
      .catch((err) => setError(apiError(err, 'Liên kết không hợp lệ')));
  }, [token]);

  const open = async () => {
    setOpening(true);
    try {
      const d = await partnerReferralService.open(token, otp);
      setData(d);
      if (d.counter) {
        setForm({ diagnosis: d.counter.diagnosis || '', treatment: d.counter.treatment || '', recommendation: d.counter.recommendation || '' });
      }
    } catch (err) {
      message.error(apiError(err, 'Mã OTP không đúng'));
    } finally {
      setOpening(false);
    }
  };

  const send = async () => {
    if (!form.diagnosis.trim()) {
      message.warning('Vui lòng nhập chẩn đoán chuyên khoa');
      return;
    }
    setSending(true);
    try {
      let attachmentUrl;
      if (file) attachmentUrl = (await partnerReferralService.upload(token, otp, file)).url;
      await partnerReferralService.counter(token, { otp, ...form, attachmentUrl });
      setDone(true);
    } catch (err) {
      message.error(apiError(err, 'Không gửi được hồi chuyển'));
    } finally {
      setSending(false);
    }
  };

  const pickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX_FILE_MB * 1024 * 1024) {
      message.error(`Tệp tối đa ${MAX_FILE_MB} MB`);
      return;
    }
    setFile(f);
  };

  const bar = (
    <div className="dcp-portal__bar">
      <div className="dcp-portal__wrap">
        <BrandLogo size={36} subtitle="Cổng chuyển tuyến đối tác" />
        {peek && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <span className="dcp-muted">
              Phiếu <b style={{ color: '#0d223a' }}>{peek.code}</b>
            </span>
            {countdown && <span className="dcp-pill dcp-pill--amber">Liên kết hết hạn sau {countdown}</span>}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="dcp dcp-portal" style={{ padding: 0, gap: 0 }}>
      {bar}
      <div className="dcp-portal__wrap">
        {error && <Result status="warning" title={error} subTitle="Vui lòng liên hệ bác sĩ gia đình của người bệnh để được cấp lại liên kết." />}
        {!error && !peek && (
          <div style={{ textAlign: 'center', padding: 80 }}>
            <Spin />
          </div>
        )}

        {peek && !data && (
          <div className="dcp-card dcp-otp">
            <div className="dcp-card__title" style={{ fontSize: 18 }}>
              Xác thực truy cập hồ sơ
            </div>
            <p className="dcp-muted" style={{ margin: '6px 0 14px' }}>
              Phiếu chuyển <b>{peek.specialty}</b> → {peek.partnerName}
              {peek.branchName ? ` · từ ${peek.branchName}` : ''}. Nhập mã OTP {OTP_LENGTH} số người bệnh nhận trên ứng dụng D-CARE.
            </p>
            <Input.OTP length={OTP_LENGTH} value={otp} onChange={setOtp} size="large" />
            <Button type="primary" block size="large" style={{ marginTop: 16 }} disabled={otp.length !== OTP_LENGTH} loading={opening} onClick={open}>
              Mở hồ sơ
            </Button>
          </div>
        )}

        {data && done && (
          <Result
            status="success"
            title="Đã gửi hồi chuyển về D-CARE"
            subTitle={`Bác sĩ gia đình ${data.fromDoctor?.fullName || ''} sẽ rà soát và cập nhật kế hoạch chăm sóc cho người bệnh.`}
          />
        )}

        {data && !done && (
          <>
            <div className="dcp-portal__hero">
              <div>
                <div className="dcp-portal__eyebrow">TÓM TẮT CHUYỂN TUYẾN · HL7 FHIR R4</div>
                <h1>
                  {data.patient?.fullName} · {genderLabel(data.patient?.gender)} · {data.patient?.age} tuổi
                </h1>
                <div style={{ color: '#c4d3e6' }}>
                  Chuyển: {data.specialty} · {PRIORITY_LABEL[data.priority]} · từ {data.fromDoctor?.fullName || 'bác sĩ gia đình'}
                  {data.branch ? `, ${data.branch.name}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {data.allergies.map((a) => (
                  <span key={a} className="dcp-pill dcp-pill--outline-red" style={{ background: 'transparent', color: '#fff' }}>
                    Dị ứng: {a}
                  </span>
                ))}
                {data.diagnosisCodes.length > 0 && <span className="dcp-pill" style={{ background: '#43d5a1', color: '#06261f' }}>{data.diagnosisCodes.join(' · ')}</span>}
              </div>
            </div>

            <div className="dcp-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}>
              <div className="dcp-card" style={{ alignSelf: 'start' }}>
                <div className="dcp-card__title" style={{ fontSize: 17 }}>
                  Hồ sơ từ bác sĩ gia đình
                </div>
                <div className="dcp-portal__label">Lý do chuyển tuyến</div>
                <div style={{ fontSize: 14, lineHeight: 1.6 }}>{data.reason}</div>
                <div className="dcp-portal__label">Thuốc đang dùng</div>
                <div>{data.currentMedications || '—'}</div>
                <div className="dcp-portal__label">Xét nghiệm đã làm (tránh chỉ định lặp lại)</div>
                {data.attachments.length === 0 && <div className="dcp-muted">Không có</div>}
                {data.attachments.map((a, i) => (
                  <div className="dcp-portal__file" key={`${a.label}-${i}`}>
                    <span>{a.label}</span>
                    <span className="dcp-muted">{[a.date && ddmm(a.date), KIND_LABEL[a.kind] || a.kind].filter(Boolean).join(' · ')}</span>
                  </div>
                ))}
                {data.homeBloodPressure.length > 0 && (
                  <div className="dcp-portal__file">
                    <span>Huyết áp tại nhà ({data.homeBloodPressure.length} lần đo)</span>
                    <span className="dcp-muted">
                      TB{' '}
                      {Math.round(data.homeBloodPressure.reduce((s, v) => s + v.systolic, 0) / data.homeBloodPressure.length)}/
                      {Math.round(data.homeBloodPressure.reduce((s, v) => s + v.diastolic, 0) / data.homeBloodPressure.length)} · cao nhất{' '}
                      {Math.max(...data.homeBloodPressure.map((v) => v.systolic))}
                    </span>
                  </div>
                )}
                <div className="dcp-muted" style={{ marginTop: 14 }}>
                  Liên hệ BSGĐ: {data.fromDoctor?.fullName || '—'} · {data.branch?.hotline || 'hotline chi nhánh'}
                </div>
              </div>

              <div className="dcp-card">
                <div className="dcp-card__title" style={{ fontSize: 17 }}>
                  Kết luận &amp; hồi chuyển về D-CARE
                </div>
                <div className="dcp-field-label">Chẩn đoán chuyên khoa</div>
                <Input size="large" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} maxLength={2000} />
                <div className="dcp-field-label">Phác đồ điều trị</div>
                <Input.TextArea rows={3} value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} maxLength={2000} />
                <div className="dcp-field-label">Khuyến nghị theo dõi cho bác sĩ gia đình</div>
                <Input.TextArea rows={3} value={form.recommendation} onChange={(e) => setForm({ ...form, recommendation: e.target.value })} maxLength={2000} />
                <input ref={fileRef} type="file" accept="application/pdf,image/*" hidden onChange={pickFile} />
                <button type="button" className="dcp-drop" style={{ marginTop: 14 }} onClick={() => fileRef.current?.click()}>
                  {file ? `Đã chọn: ${file.name}` : 'Tải lên kết quả khám / giấy ra viện (PDF, ảnh)'}
                </button>
                <Button type="primary" block size="large" style={{ marginTop: 14, height: 46 }} loading={sending} onClick={send}>
                  Gửi hồi chuyển về D-CARE
                </Button>
              </div>
            </div>
          </>
        )}
        <div className="dcp-foot">Truy cập được ghi nhật ký · Mã hoá TLS 1.3 · Liên kết tự hết hiệu lực sau 72 giờ</div>
      </div>
    </div>
  );
}
