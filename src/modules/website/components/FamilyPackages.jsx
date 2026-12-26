import { Fragment, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Modal } from './ui';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { useWebSession } from '../utils';
import { doctorName, primaryAssignment } from '../doctorUtils';
import { A, Icon } from '../design/kit';

const money = (n) => `${Number(n).toLocaleString('vi-VN')}đ`;

/** Báo giá như backend: giá gói + phụ phí mỗi thành viên vượt số người cơ bản. */
const quoteOf = (p, members) => {
  if (!p || p.priceAmount == null) return null;
  return p.priceAmount + Math.max(0, members - Math.max(1, p.baseMembers)) * (p.extraMemberPrice ?? 0);
};

const isCheck = (v) => v === '✓' || v === 'true';

const PAYMENT_METHODS = [
  { key: 'VNPAY', label: 'VNPay' },
  { key: 'MOMO', label: 'MoMo' },
  { key: 'CARD', label: 'Thẻ quốc tế' },
];
const paymentLabel = (k) => PAYMENT_METHODS.find((m) => m.key === k)?.label || k;
const USERS = 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8';
const TH = { textAlign: 'center', padding: '20px', borderBottom: '1px solid var(--line)', fontSize: '15px', fontWeight: '700' };
const TD = { padding: '16px 20px', borderBottom: '1px solid var(--line)', textAlign: 'center' };
const STEP_BTN = { width: '36px', height: '36px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.2)', background: 'transparent', color: 'var(--feature-text)', font: 'inherit', fontSize: '18px', cursor: 'pointer' };

function BenefitCell({ value }) {
  if (!value) return <span aria-label="Không" style={{ color: 'var(--muted)' }}>—</span>;
  if (isCheck(value))
    return (
      <span role="img" aria-label="Có" style={{ color: 'var(--accent)', display: 'inline-flex' }}>
        <Check size={18} />
      </span>
    );
  return <span>{value}</span>;
}

function RegisterModal({ pkg, doctor, branchId, members, paymentMethod, consultOnly, onClose }) {
  const session = useWebSession();
  const [form, setForm] = useState({ fullName: session?.user?.name || '', phone: '', note: consultOnly ? 'Cần tư vấn thêm về gói' : '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) return setError('Vui lòng nhập họ tên.');
    if (!/^(\+?84|0)\d{9}$/.test(form.phone.replace(/[\s.-]/g, ''))) return setError('Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).');
    setSending(true);
    setError('');
    try {
      const r = await webApi.createRegistration({
        packageId: pkg.id,
        doctorId: doctor?.id || undefined,
        branchId: branchId || undefined,
        memberCount: members,
        paymentMethod: consultOnly ? undefined : paymentMethod,
        fullName: form.fullName.trim(),
        phone: form.phone.replace(/[\s.-]/g, ''),
        note: form.note.trim() || undefined,
      });
      setReceipt(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal title={consultOnly ? 'Điều dưỡng gọi lại tư vấn' : `Đăng ký gói ${pkg.name}`} onClose={onClose}>
      {receipt ? (
        <div className="w-success">
          <div className="w-success__icon">
            <Check size={26} />
          </div>
          <h3>Đã nhận đăng ký</h3>
          <p>
            Mã đăng ký <b className="w-success__code">{receipt.code}</b> · {receipt.packageName} · {receipt.memberCount} thành viên
            {receipt.paymentMethod ? ` · ${paymentLabel(receipt.paymentMethod)}` : ''}
          </p>
          <p>
            {receipt.paymentMethod
              ? 'Hệ thống đang mở ghi nhận đăng ký trước khi kết nối cổng thanh toán trực tuyến; điều dưỡng điều phối sẽ gọi xác nhận và hướng dẫn kích hoạt hồ sơ cả hộ.'
              : 'Điều dưỡng điều phối sẽ gọi lại để xác nhận, hướng dẫn thanh toán và kích hoạt hồ sơ cả hộ.'}
          </p>
          <div className="w-success__actions">
            <button type="button" className="w-btn w-btn--primary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      ) : (
        <form className="w-form" onSubmit={submit} noValidate>
          <div className="w-summary">
            <div className="w-summary__row">
              <span>Gói</span>
              <b>{pkg.name}</b>
            </div>
            {doctor && (
              <div className="w-summary__row">
                <span>Bác sĩ</span>
                <b>{doctorName(doctor)}</b>
              </div>
            )}
            <div className="w-summary__row">
              <span>Số thành viên</span>
              <b>{members}</b>
            </div>
            {!consultOnly && (
              <div className="w-summary__row">
                <span>Phương thức</span>
                <b>{paymentLabel(paymentMethod)}</b>
              </div>
            )}
          </div>
          <label className="w-field">
            <span>Họ và tên người đăng ký</span>
            <input className="w-input" value={form.fullName} onChange={set('fullName')} maxLength={255} autoComplete="name" />
          </label>
          <label className="w-field">
            <span>Số điện thoại</span>
            <input className="w-input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="09xx xxx xxx" autoComplete="tel" />
          </label>
          <label className="w-field">
            <span>Ghi chú (không bắt buộc)</span>
            <textarea className="w-textarea" rows={3} value={form.note} onChange={set('note')} maxLength={5000} placeholder="Thành viên trong hộ, giờ thuận tiện để gọi lại…" />
          </label>
          {error && <p className="w-error">{error}</p>}
          <button type="submit" className="w-btn w-btn--primary w-btn--block" disabled={sending}>
            {sending ? 'Đang gửi…' : consultOnly ? 'Gửi yêu cầu gọi lại' : 'Gửi đăng ký'}
          </button>
          <p className="w-form-note">Chưa thu tiền trực tuyến: điều dưỡng gọi xác nhận rồi hướng dẫn thanh toán tại chi nhánh hoặc chuyển khoản.</p>
        </form>
      )}
    </Modal>
  );
}

/** Gói bác sĩ gia đình theo năm: thẻ gói, giỏ thanh toán và bảng so sánh (W3.1 #goi, #so-sanh). Dùng trong lưới 12 cột. */
export default function FamilyPackages() {
  const [params] = useSearchParams();
  const catalog = useAsync(() => webApi.getCatalog());
  const doctors = useAsync(() => webApi.getPublicDoctors());
  const packages = useMemo(() => catalog.data?.packages || [], [catalog.data]);
  const benefits = catalog.data?.benefits || [];

  const [pickedId, setPickedId] = useState(params.get('package'));
  const [doctorId, setDoctorId] = useState(params.get('doctorId') || '');
  const [members, setMembers] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [modal, setModal] = useState(null);

  const pkg = packages.find((p) => p.id === pickedId || p.code === pickedId) || packages.find((p) => p.isFeatured) || packages[0] || null;
  const count = Math.min(pkg?.maxMembers || 1, Math.max(1, members ?? pkg?.maxMembers ?? 1));
  const doctor = (doctors.data || []).find((d) => d.id === doctorId) || null;
  const branch = primaryAssignment(doctor);
  const branchId = params.get('branchId') || branch?.branchId || '';
  const quote = quoteOf(pkg, count);
  const accepting = (doctors.data || []).filter((d) => d.acceptingFamilies || d.id === doctorId);

  const pick = (p) => {
    setPickedId(p.id);
    setMembers(p.maxMembers);
  };

  const head = (
    <div id="goi" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px', scrollMarginTop: '110px' }}>
      <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>Gói bác sĩ gia đình theo năm</span>
      <h2 style={{ margin: '0', fontSize: '36px', lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '700' }}>Đăng ký gói cho cả hộ</h2>
    </div>
  );

  if (!pkg) {
    return (
      <>
        {head}
        <p style={{ gridColumn: 'span 12', margin: '0', fontSize: '15px', color: catalog.error ? 'var(--danger)' : 'var(--muted)' }}>
          {catalog.error || (catalog.data ? 'Hiện chưa mở đăng ký gói thành viên. Vui lòng liên hệ tổng đài.' : 'Đang tải các gói thành viên…')}
        </p>
      </>
    );
  }

  return (
    <>
      {head}
      <div role="radiogroup" aria-label="Chọn gói" className="bento" style={{ gridColumn: 'span 8', display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, packages.length)}, minmax(0, 1fr))`, gap: '16px' }}>
        {packages.map((p) => {
          const on = p.id === pkg.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(p)}
              style={{ minHeight: '220px', padding: '24px', borderRadius: '24px', font: 'inherit', color: 'var(--text)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '10px', textAlign: 'left', background: 'var(--surface)', ...(on ? { border: '2px solid var(--accent)', boxShadow: '0 0 0 4px var(--accent-soft)' } : { border: '1px solid var(--line)' }) }}
            >
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', width: '100%' }}>
                <strong style={{ fontSize: '18px', letterSpacing: '-0.3px' }}>{p.name}</strong>
                <span style={{ width: '20px', height: '20px', borderRadius: '50%', flex: '0 0 auto', boxSizing: 'border-box', border: on ? '6px solid var(--accent)' : '2px solid var(--line)' }} />
              </span>
              {p.subtitle && <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--muted)' }}>{p.subtitle}</span>}
              <span style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%', paddingTop: '12px', borderTop: '1px solid var(--line)' }}>
                {p.perks.map((f) => (
                  <span key={f} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', fontSize: '13px', lineHeight: '1.45' }}>
                    <span style={{ color: 'var(--accent-ink)', flex: '0 0 auto', display: 'flex', paddingTop: '2px' }}>
                      <Check size={14} />
                    </span>
                    {f}
                  </span>
                ))}
              </span>
              <strong className="num" style={{ fontSize: p.priceAmount != null ? '28px' : '20px', letterSpacing: '-0.8px', marginTop: 'auto' }}>
                {p.priceAmount != null ? money(p.priceAmount) : 'Giá theo tư vấn'}
                {p.priceAmount != null && <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--muted)', letterSpacing: '0' }}> /năm</span>}
              </strong>
              {(p.badge || p.tag) && <span style={{ fontSize: '12px', fontWeight: '600', padding: '4px 10px', borderRadius: '999px', ...(p.badge ? { background: 'var(--accent)', color: 'var(--on-accent)' } : { background: 'var(--surface-2)', color: 'var(--muted)' }) }}>{p.badge || p.tag}</span>}
            </button>
          );
        })}
      </div>

      <aside aria-label="Thanh toán" style={{ gridColumn: 'span 4', gridRow: 'span 2', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.2px', color: 'var(--feature-accent)' }}>GÓI CỦA BẠN</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <strong style={{ fontSize: '24px', letterSpacing: '-0.5px' }}>{pkg.name}</strong>
          <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>
            Bác sĩ:{' '}
            {doctor ? (
              <>
                <A href={`/bac-si/${doctor.id}`} style={{ color: 'inherit', textDecoration: 'underline', textDecorationColor: 'color-mix(in srgb, currentColor 35%, transparent)', textUnderlineOffset: '3px' }}>
                  {doctorName(doctor).toUpperCase()}
                </A>
                {branch?.branchName ? ` · ${branch.branchName}` : ''}
              </>
            ) : (
              'điều dưỡng tư vấn chọn giúp'
            )}
          </span>
          <select aria-label="Chọn bác sĩ" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} style={{ height: '40px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.2)', background: 'var(--feature-2)', color: 'var(--feature-text)', font: 'inherit', fontSize: '13px', padding: '0 10px' }}>
            <option value="">Điều dưỡng tư vấn chọn giúp</option>
            {accepting.map((d) => (
              <option key={d.id} value={d.id}>
                {doctorName(d)}
                {primaryAssignment(d)?.branchName ? ` · ${primaryAssignment(d).branchName}` : ''}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', background: 'var(--feature-2)', borderRadius: '14px', padding: '12px 14px' }}>
          <span style={{ fontSize: '14px' }}>Số thành viên</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button type="button" aria-label="Bớt thành viên" onClick={() => setMembers(count - 1)} disabled={count <= 1} style={{ ...STEP_BTN, opacity: count <= 1 ? '0.4' : '1' }}>
              −
            </button>
            <strong className="num" style={{ fontSize: '18px', minWidth: '16px', textAlign: 'center' }}>
              {count}
            </strong>
            <button type="button" aria-label="Thêm thành viên" onClick={() => setMembers(count + 1)} disabled={count >= pkg.maxMembers} style={{ ...STEP_BTN, opacity: count >= pkg.maxMembers ? '0.4' : '1' }}>
              +
            </button>
          </div>
        </div>
        <fieldset style={{ border: '0', margin: '0', padding: '0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <legend style={{ fontSize: '13px', color: 'var(--feature-muted)', padding: '0', marginBottom: '8px' }}>Thanh toán qua</legend>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
            {PAYMENT_METHODS.map((m) => {
              const on = paymentMethod === m.key;
              return (
                <button key={m.key} type="button" aria-pressed={on} onClick={() => setPaymentMethod(m.key)} style={{ height: '40px', borderRadius: '10px', font: 'inherit', fontSize: '13px', cursor: 'pointer', ...(on ? { background: 'var(--feature-accent)', color: '#062033', border: '0', fontWeight: '600' } : { background: 'transparent', color: 'var(--feature-text)', border: '1px solid rgba(255,255,255,0.2)', fontWeight: '500' }) }}>
                  {m.label}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
          <span style={{ fontSize: '14px', color: 'var(--feature-muted)' }}>Tổng / năm</span>
          <strong className="num" style={{ fontSize: quote != null ? '28px' : '20px', letterSpacing: '-0.8px' }}>
            {quote != null ? money(quote) : 'Theo tư vấn'}
          </strong>
        </div>
        <button type="button" onClick={() => setModal('register')} style={{ height: '52px', borderRadius: '12px', border: '0', background: 'var(--feature-accent)', color: '#062033', font: 'inherit', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
          Đăng ký & thanh toán
        </button>
        <button type="button" onClick={() => setModal('consult')} style={{ border: '0', background: 'transparent', textAlign: 'center', font: 'inherit', fontSize: '14px', fontWeight: '600', color: 'var(--feature-accent)', textDecoration: 'underline', cursor: 'pointer' }}>
          Cần tư vấn? Điều dưỡng gọi lại cho bạn
        </button>
      </aside>

      <div style={{ gridColumn: 'span 8', background: 'var(--accent-soft)', borderRadius: '24px', padding: '24px', display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'center' }}>
        <span style={{ color: 'var(--accent-ink)', display: 'flex' }}>
          <Icon d={USERS} size={28} />
        </span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 300px' }}>
          <strong style={{ fontSize: '16px', color: 'var(--accent-ink)' }}>Mỗi hộ có 1 bác sĩ chính + 1 điều dưỡng điều phối</strong>
          <span style={{ fontSize: '14px', lineHeight: '1.55', textAlign: 'justify' }}>Luôn có người nắm rõ bệnh sử khi gia đình bạn liên hệ – tại bất kỳ chi nhánh nào.</span>
        </div>
      </div>

      {benefits.length > 0 && (
        <div id="so-sanh" style={{ gridColumn: 'span 12', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', overflow: 'hidden', scrollMarginTop: '110px' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', minWidth: '760px', fontSize: '14px', color: 'var(--text)', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th scope="col" style={{ ...TH, width: '34%', textAlign: 'left', fontSize: '13px', fontWeight: '600', color: 'var(--muted)' }}>
                    So sánh quyền lợi
                  </th>
                  {packages.map((p) => (
                    <th key={p.id} scope="col" style={{ ...TH, ...(p.id === pkg.id ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)' } : {}) }}>
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {benefits.map((b, i) => (
                  <tr key={b.id}>
                    <th scope="row" style={{ ...TD, textAlign: 'left', fontWeight: '500', fontSize: '14px', ...(i === benefits.length - 1 ? { borderBottom: '0' } : {}) }}>
                      {b.label}
                    </th>
                    {packages.map((p) => (
                      <Fragment key={p.id}>
                        <td style={{ ...TD, ...(p.id === pkg.id ? { background: 'var(--accent-soft)' } : {}), ...(i === benefits.length - 1 ? { borderBottom: '0' } : {}) }}>
                          {p.id === pkg.id && b.values?.[p.id] && !isCheck(b.values[p.id]) ? <strong>{b.values[p.id]}</strong> : <BenefitCell value={b.values?.[p.id]} />}
                        </td>
                      </Fragment>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modal && (
        <RegisterModal pkg={pkg} doctor={doctor} branchId={branchId} members={count} paymentMethod={paymentMethod} consultOnly={modal === 'consult'} onClose={() => setModal(null)} />
      )}
    </>
  );
}
