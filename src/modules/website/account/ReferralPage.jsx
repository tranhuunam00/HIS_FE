import { useState } from 'react';
import { QRCode } from 'antd';
import { A, Icon } from '../design/kit';
import { useSoon } from '../design/hooks';
import { fullDate } from '../utils';
import { AccountHead } from './AccountShell';
import { EmptyNote } from './AccountUi';
import { CARD, H2, REFERRAL_STATUS, dateTime, pillStyle, useAccount } from './accountData';

const selStyle = (on) => ({
  width: '100%', padding: '12px', borderRadius: '14px', font: 'inherit', color: 'var(--text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'left',
  ...(on ? { background: 'var(--accent-soft)', border: '1.5px solid var(--accent)' } : { background: 'var(--surface)', border: '1px solid var(--line)' }),
});
// Cổng bác sĩ tuyến trên: cùng đường dẫn mà app D-CARE mã hoá vào QR
const PORTAL_BASE = import.meta.env.VITE_WEB_URL || window.location.origin;

/** W2.5 Kết nối chuyên sâu: phiếu chuyển tuyến điện tử và hồi chuyển. */
export default function ReferralPage() {
  const soon = useSoon();
  const { loading, patients, byPatient } = useAccount();
  const [pick, setPick] = useState(null);
  const refs = patients
    .flatMap((p) => (byPatient[p.id]?.referrals || []).map((r) => ({ ...r, who: p })))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const cur = refs.find((r) => r.id === pick) || refs[0];

  const head = <AccountHead title="Kết nối chuyên sâu" sub="Phiếu chuyển tuyến điện tử, trạng thái và kết quả hồi chuyển từ bệnh viện tuyến trên" />;
  if (!cur) {
    return (
      <>
        {head}
        <EmptyNote>
          {loading ? 'Đang tải phiếu chuyển tuyến…' : 'Chưa có phiếu chuyển tuyến nào. Khi bác sĩ gia đình chuyển bạn tới bệnh viện tuyến trên, phiếu điện tử, mã QR và kết quả hồi chuyển sẽ hiện ở đây.'}
        </EmptyNote>
      </>
    );
  }

  const st = REFERRAL_STATUS[cur.status] || { label: cur.status, tone: 'muted', stage: 0 };
  const issued = fullDate(new Date(cur.createdAt));
  const by = cur.fromDoctor?.fullName || 'Bác sĩ gia đình';
  const steps = [
    ['Đã phát hành phiếu', `${issued} · ${by}`],
    ['Đã khám chuyên khoa', cur.status === 'VIEWED' ? `${cur.partnerName} đã mở phiếu` : `Quét mã QR tại ${cur.partnerName}`],
    ['Đã hồi chuyển kết quả', cur.counterAt ? `Gửi về D-CARE ${dateTime(cur.counterAt)}` : 'Kết quả và hướng điều trị gửi về D-CARE'],
    ['BSGĐ cập nhật phác đồ', cur.reviewedAt ? `${cur.reviewedByName || by} · ${dateTime(cur.reviewedAt)}` : 'Kế hoạch chăm sóc tiếp theo'],
  ];
  const back = [cur.counterDiagnosis, cur.counterTreatment, cur.counterRecommendation].filter(Boolean).join(' ');
  const qrValue = cur.accessToken ? `${PORTAL_BASE}/partner/referral/${cur.accessToken}` : cur.code;
  const attachments = cur.attachments || [];

  return (
    <>
      {head}
      <div className="w-acc-ref" style={{ display: 'grid', gridTemplateColumns: '320px minmax(0, 1fr)', gap: '16px', alignItems: 'start' }}>
        <section style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '20px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ fontSize: '15px', padding: '4px 6px' }}>Phiếu chuyển tuyến</strong>
          {refs.map((r) => {
            const s = REFERRAL_STATUS[r.status] || { label: r.status, tone: 'muted' };
            return (
              <button key={r.id} type="button" onClick={() => setPick(r.id)} aria-pressed={r.id === cur.id} style={selStyle(r.id === cur.id)}>
                <span style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', width: '100%' }}>
                  <strong style={{ fontSize: '14px' }}>{r.specialty}</strong>
                  <span style={pillStyle(s.tone)}>{s.label}</span>
                </span>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {r.code} · {r.who.fullName} · {fullDate(new Date(r.createdAt))}
                </span>
              </button>
            );
          })}
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', minWidth: '0' }}>
          <section className="w-acc-ticket" style={{ background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '20px', padding: '24px', display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: '24px', alignItems: 'center' }}>
            <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '8px', lineHeight: 0 }}>
              <QRCode value={qrValue} size={140} bordered={false} color="#062033" bgColor="#FFFFFF" style={{ padding: 0 }} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '0' }}>
              <span style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '1px', color: 'var(--feature-accent)' }}>PHIẾU CHUYỂN TUYẾN ĐIỆN TỬ · {cur.code}</span>
              <strong style={{ fontSize: '24px' }}>
                {cur.specialty} → {cur.partnerName}
              </strong>
              <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>
                Người bệnh {cur.who.fullName} · phát hành {issued} bởi {by}
              </span>
              <span style={{ fontSize: '13px', color: 'var(--feature-muted)' }}>
                {cur.otpCode ? (
                  <>
                    Bác sĩ tuyến trên quét mã QR và nhập OTP <strong className="num" style={{ color: 'var(--feature-text)', letterSpacing: '2px' }}>{cur.otpCode}</strong> để xem tóm tắt bệnh sử · hiệu lực đến {dateTime(cur.accessExpiresAt)}
                  </>
                ) : cur.isExpired ? (
                  'Liên kết cho bác sĩ tuyến trên đã hết hạn 72 giờ. Liên hệ bác sĩ gia đình nếu cần cấp lại.'
                ) : (
                  'Vòng chuyển tuyến đã khép, mã truy cập đã được thu hồi.'
                )}
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button type="button" onClick={soon} style={{ height: '42px', padding: '0 16px', borderRadius: '12px', border: '0', background: 'var(--feature-accent)', color: '#062033', font: 'inherit', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Tải phiếu PDF
              </button>
              <a
                href={`https://www.google.com/maps/search/${encodeURIComponent(cur.partnerName)}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ height: '42px', padding: '0 16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.24)', color: 'var(--feature-text)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center' }}
              >
                Chỉ đường
              </a>
            </div>
          </section>

          <div className="w-acc-grid2" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '16px', alignItems: 'start' }}>
            <section style={{ ...CARD, gap: '4px' }}>
              <h2 style={{ ...H2, marginBottom: '10px' }}>Vòng chuyển tuyến khép kín</h2>
              {cur.status === 'CANCELLED' && <span style={{ ...pillStyle('muted'), alignSelf: 'flex-start', marginBottom: '10px' }}>Phiếu đã hủy</span>}
              {steps.map(([t, s], i) => {
                const done = i < st.stage;
                const now = i === st.stage;
                return (
                  <div key={t} style={{ display: 'flex', gap: '14px' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span style={{ width: '20px', height: '20px', borderRadius: '50%', flex: '0 0 auto', ...(done ? { background: 'var(--ok)' } : now ? { background: 'var(--accent)', boxShadow: '0 0 0 5px var(--accent-soft)' } : { border: '2px solid var(--line)' }) }} />
                      {i < steps.length - 1 && <span style={{ width: '2px', flex: '1', minHeight: '18px', background: done ? 'var(--ok)' : 'var(--line)' }} />}
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingBottom: '14px' }}>
                      <strong style={{ fontSize: '14px' }}>{t}</strong>
                      <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{s}</span>
                    </span>
                  </div>
                );
              })}
            </section>
            <section style={{ ...CARD, gap: '10px' }}>
              <h2 style={H2}>Hồ sơ gửi kèm</h2>
              {[
                ['Lý do chuyển tuyến', cur.reason],
                ...(cur.diagnosisCodes?.length ? [['Chẩn đoán', cur.diagnosisCodes.join(', ')]] : []),
                ...(cur.currentMedications ? [['Đơn thuốc đang dùng', cur.currentMedications]] : []),
                ...attachments.map((a) => [a.label, [a.kind, a.date].filter(Boolean).join(' · ') || 'Tệp đính kèm', a.url]),
              ].map(([t, s, url]) => {
                const body = (
                  <>
                    <span style={{ color: 'var(--accent-ink)', display: 'flex' }}>
                      <Icon name="file" size={18} />
                    </span>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: '1px', flex: '1', minWidth: '0' }}>
                      <strong style={{ fontSize: '13px' }}>{t}</strong>
                      <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{s}</span>
                    </span>
                  </>
                );
                const box = { display: 'flex', gap: '12px', alignItems: 'center', padding: '10px 12px', border: '1px solid var(--line)', borderRadius: '12px', color: 'var(--text)', textDecoration: 'none' };
                return url ? (
                  <a key={t} href={url} target="_blank" rel="noopener noreferrer" style={box}>
                    {body}
                  </a>
                ) : (
                  <div key={t} style={box}>
                    {body}
                  </div>
                );
              })}
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>Bác sĩ tuyến trên không cần chỉ định lại các xét nghiệm đã có.</span>
            </section>
          </div>

          <section style={{ ...CARD, gap: '10px' }}>
            <h2 style={H2}>Kết quả hồi chuyển & ý kiến bác sĩ gia đình</h2>
            <div className="w-acc-grid2" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
              <div style={{ background: 'var(--surface-2)', borderRadius: '14px', padding: '14px', fontSize: '14px', lineHeight: '1.55' }}>
                <strong>{cur.partnerName}</strong>
                <br />
                {back || 'Chưa có kết quả hồi chuyển từ bệnh viện tuyến trên.'}
                {cur.counterAttachmentUrl && (
                  <>
                    <br />
                    <a href={cur.counterAttachmentUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>
                      Xem tệp kết quả
                    </a>
                  </>
                )}
              </div>
              <div style={{ background: 'var(--accent-soft)', borderRadius: '14px', padding: '14px', fontSize: '14px', lineHeight: '1.55' }}>
                <strong>{cur.reviewedByName || by}</strong>
                <br />
                {cur.reviewNote || (cur.status === 'COUNTER_REFERRED' ? 'Bác sĩ gia đình đang rà soát kết quả hồi chuyển.' : 'Bác sĩ gia đình sẽ cập nhật phác đồ khi có kết quả hồi chuyển.')}
              </div>
            </div>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Cần hỗ trợ? <A href="/ho-tro#danh-ba" style={{ color: 'var(--accent-ink)', fontWeight: '600' }}>Danh bạ chi nhánh</A>
            </span>
          </section>
        </div>
      </div>
    </>
  );
}
