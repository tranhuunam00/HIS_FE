import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Minus, Plus, Users } from 'lucide-react';
import { Eyebrow, Modal, Pill, SectionHead } from '../components/ui';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useAsync } from '../hooks';
import { useWebSession } from '../utils';
import { primaryAssignment } from '../doctorUtils';

const money = (n) => `${Number(n).toLocaleString('vi-VN')}đ`;

/** Báo giá như backend: giá gói + phụ phí mỗi thành viên vượt số người cơ bản. */
const quoteOf = (p, members) => {
  if (!p || p.priceAmount == null) return null;
  return p.priceAmount + Math.max(0, members - Math.max(1, p.baseMembers)) * (p.extraMemberPrice ?? 0);
};

/** Nhu cầu ở trang đặt lịch tương ứng với dòng dịch vụ. */
const bookingNeed = (s) => (/mạn tính/i.test(`${s.tag} ${s.title}`) ? 'Bệnh mạn tính' : 'Khám bệnh');

const isCheck = (v) => v === '✓' || v === 'true';

const PAYMENT_METHODS = [
  { key: 'VNPAY', label: 'VNPay' },
  { key: 'MOMO', label: 'MoMo' },
  { key: 'CARD', label: 'Thẻ quốc tế' },
];
const paymentLabel = (k) => PAYMENT_METHODS.find((m) => m.key === k)?.label || k;

function BenefitCell({ value }) {
  if (!value) return <span className="w-muted">—</span>;
  if (isCheck(value)) return <Check size={17} className="w-ok" aria-label="Có" />;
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
                <b>{doctor.fullName}</b>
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

/** PDF trang 6: gói bác sĩ gia đình theo năm. */
export default function PackagesPage() {
  const [params] = useSearchParams();
  const catalog = useAsync(() => webApi.getCatalog());
  const doctors = useAsync(() => webApi.getPublicDoctors());
  const services = useAsync(() => webApi.getContents({ kind: 'SERVICE_LINE' }));
  const packages = useMemo(() => catalog.data?.packages || [], [catalog.data]);
  const benefits = catalog.data?.benefits || [];

  const [pickedId, setPickedId] = useState(params.get('package'));
  const [doctorId, setDoctorId] = useState(params.get('doctorId') || '');
  const [members, setMembers] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('VNPAY');
  const [modal, setModal] = useState(null);

  const pkg = packages.find((p) => p.id === pickedId) || packages.find((p) => p.isFeatured) || packages[0] || null;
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

  return (
    <div className="w-container">
      <div className="w-pkg-hero">
        <section className="w-page-head">
          <Eyebrow>Gói bác sĩ gia đình theo năm</Eyebrow>
          <h1>
            Chọn gói, có ngay bác
            <br />
            sĩ riêng cho cả nhà
          </h1>
          <p>So sánh {packages.length || 'các'} gói. Thanh toán trực tuyến, kích hoạt hồ sơ cả hộ ngay trên ứng dụng.</p>
        </section>
        <div className="w-pkg-hero__art">
          <img src="/website/hero-family.webp" alt="Gia đình sử dụng dịch vụ D-CARE" />
        </div>
      </div>

      {catalog.error && <p className="w-error">{catalog.error}</p>}
      {!catalog.data && !catalog.error && <p className="w-empty">Đang tải các gói thành viên…</p>}
      {catalog.data && packages.length === 0 && <p className="w-empty">Hiện chưa mở đăng ký gói thành viên. Vui lòng liên hệ tổng đài.</p>}

      {pkg && (
        <div className="w-pkg-layout">
          <div className="w-pkg-cards">
            {packages.map((p) => (
              <button key={p.id} type="button" className={`w-card w-pkg${pkg.id === p.id ? ' is-active' : ''}`} onClick={() => pick(p)} aria-pressed={pkg.id === p.id}>
                <span className="w-pkg__head">
                  <b>{p.name}</b>
                  <i className="w-radio" />
                </span>
                {p.subtitle && <small className="w-pkg__sub">{p.subtitle}</small>}
                <ul>
                  {p.perks.map((x) => (
                    <li key={x}>
                      <Check size={15} /> {x}
                    </li>
                  ))}
                </ul>
                <span className="w-pkg__price">{p.priceAmount != null ? <>{money(p.priceAmount)}<small>/năm</small></> : <span className="w-pkg__ask">Giá theo tư vấn</span>}</span>
                <span className="w-pkg__tags">
                  {p.badge && <Pill tone="mint-solid">{p.badge}</Pill>}
                  {p.tag && <Pill tone="grey">{p.tag}</Pill>}
                </span>
              </button>
            ))}
            <div className="w-pkg-note">
              <Users size={22} />
              <div>
                <b>Mỗi hộ có 1 bác sĩ chính + 1 điều dưỡng điều phối</b>
                <p>Luôn có người nắm rõ bệnh sử khi gia đình bạn liên hệ – tại bất kỳ chi nhánh nào.</p>
              </div>
            </div>
          </div>

          <aside className="w-pkg-cart">
            <Eyebrow light>Gói của bạn</Eyebrow>
            <h2>{pkg.name}</h2>
            <label className="w-pkg-cart__doctor">
              <span>Bác sĩ</span>
              <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                <option value="">Điều dưỡng tư vấn chọn giúp</option>
                {accepting.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.fullName}
                    {primaryAssignment(d)?.branchName ? ` · ${primaryAssignment(d).branchName}` : ''}
                  </option>
                ))}
              </select>
            </label>
            <div className="w-pkg-cart__row">
              <span>Số thành viên</span>
              <div className="w-stepper-mini">
                <button type="button" onClick={() => setMembers(count - 1)} disabled={count <= 1} aria-label="Bớt thành viên">
                  <Minus size={14} />
                </button>
                <b>{count}</b>
                <button type="button" onClick={() => setMembers(count + 1)} disabled={count >= pkg.maxMembers} aria-label="Thêm thành viên">
                  <Plus size={14} />
                </button>
              </div>
            </div>
            <div className="w-pkg-cart__pay">
              <span>Thanh toán qua</span>
              <div>
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    className={paymentMethod === m.key ? 'is-active' : ''}
                    onClick={() => setPaymentMethod(m.key)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="w-pkg-cart__total">
              <span>Tổng / năm</span>
              <b>{quote != null ? money(quote) : 'Theo tư vấn'}</b>
            </div>
            <button type="button" className="w-btn w-btn--mint w-btn--block" onClick={() => setModal('register')}>
              Đăng ký &amp; thanh toán
            </button>
            <button type="button" className="w-pkg-cart__link" onClick={() => setModal('consult')}>
              Cần tư vấn? Điều dưỡng gọi lại cho bạn
            </button>
          </aside>
        </div>
      )}

      {benefits.length > 0 && (
        <div className="w-card w-table-wrap w-compare">
          <table className="w-table">
            <thead>
              <tr>
                <th>So sánh quyền lợi</th>
                {packages.map((p) => (
                  <th key={p.id} className={p.id === pkg?.id ? 'is-hl' : ''}>
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {benefits.map((b) => (
                <tr key={b.id}>
                  <td>{b.label}</td>
                  {packages.map((p) => (
                    <td key={p.id} className={p.id === pkg?.id ? 'is-hl' : ''}>
                      <BenefitCell value={b.values?.[p.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {services.data?.length > 0 && (
        <section className="w-section">
          <SectionHead eyebrow="Dịch vụ toàn diện" title="Một luồng đặt lịch cho mọi nhu cầu" />
          <div className="w-service-lines">
            {services.data.map((s) => (
              <Link key={s.id} to={`${WEB_ROUTES.BOOKING}?need=${encodeURIComponent(bookingNeed(s))}`} className="w-card w-service-line">
                {s.tag && <Pill tone="mint">{s.tag}</Pill>}
                <h3>{s.title}</h3>
                {s.summary && <p>{s.summary}</p>}
                {s.bullets?.length > 0 && <small>{s.bullets.join(' · ')}</small>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {modal && pkg && (
        <RegisterModal
          pkg={pkg}
          doctor={doctor}
          branchId={branchId}
          members={count}
          paymentMethod={paymentMethod}
          consultOnly={modal === 'consult'}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
