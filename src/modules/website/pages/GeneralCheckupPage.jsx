import { useState } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '../components/ui';
import { WEB_ROUTES } from '../data/site';
import { webApi } from '../services/webApi';
import { useWebSession } from '../utils';
import { A, Icon } from '../design/kit';

const I = {
  doc: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  cal: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  screen: 'M2 4h20v13H2zM8 21h8M12 17v4',
  check: 'M20 6L9 17l-5-5',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  pulse: 'M22 12h-4l-3 9L9 3l-3 9H2',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
};

/** Gói khám sức khỏe theo mẫu (W3.3); `item` khớp nhóm "Khám tổng quát" ở trang đặt lịch. */
const CHECKUPS = [
  { title: 'Khám sức khỏe xin việc, học tập', icon: I.doc, item: 'KSK xin việc, học tập', who: 'Người từ đủ 18 tuổi cần giấy khám sức khỏe để xin việc, nhập học, làm hồ sơ.', form: 'Mẫu Phụ lục XXIV · TT 32/2023/TT-BYT', perks: ['Khám thể lực, nội, ngoại, mắt, tai mũi họng, răng hàm mặt, da liễu', 'Xét nghiệm máu, nước tiểu, X-quang ngực theo mẫu', 'Bác sĩ kết luận phân loại sức khỏe'], valid: 'Giấy có giá trị 12 tháng' },
  { title: 'Khám sức khỏe cho người dưới 18 tuổi', icon: I.users, item: 'KSK người dưới 18 tuổi', who: 'Học sinh, người chưa thành niên cần giấy khám sức khỏe để nhập học, tham gia hoạt động.', form: 'Mẫu dành cho người dưới 18 tuổi · TT 32/2023/TT-BYT', perks: ['Khám theo nội dung mẫu dành cho người dưới 18 tuổi', 'Kết quả và lời dặn gửi cho phụ huynh trên app', 'Tư vấn phát triển thể chất theo tuổi'], valid: 'Giấy có giá trị 12 tháng' },
  { title: 'Khám sức khỏe lái xe', icon: I.shield, item: 'KSK lái xe', who: 'Người cấp mới, đổi, cấp lại giấy phép lái xe các hạng; người điều khiển xe máy chuyên dùng.', form: 'Mẫu Phụ lục II · TT 36/2024/TT-BYT', perks: ['Khám theo tiêu chuẩn sức khỏe của nhóm hạng giấy phép', 'Xét nghiệm ma túy bắt buộc', 'Giấy khám sức khỏe điện tử để nộp hồ sơ giấy phép lái xe'], valid: 'Giấy có giá trị 12 tháng' },
  { title: 'Khám sức khỏe định kỳ người lao động', icon: I.pulse, item: 'KSK định kỳ người lao động', who: 'Doanh nghiệp tổ chức khám định kỳ hằng năm cho người lao động.', form: 'Sổ khám sức khỏe định kỳ · TT 32/2023/TT-BYT', perks: ['Khám lâm sàng, cận lâm sàng theo mẫu sổ khám định kỳ', 'Lao động nữ được khám chuyên khoa phụ sản theo Phụ lục XXV', 'Báo cáo tổng hợp sức khỏe cho doanh nghiệp'], valid: 'Theo kỳ khám của doanh nghiệp' },
  { title: 'Khám định kỳ người hành nghề lái xe ô tô', icon: I.cal, item: 'KSK định kỳ lái xe ô tô', who: 'Tài xế hành nghề lái xe ô tô (vận tải hành khách, hàng hóa).', form: 'TT 36/2024/TT-BYT · mẫu TT 32/2023/TT-BYT', perks: ['Khám định kỳ 1 lần mỗi năm', 'Ghi hạng giấy phép lái xe vào mục nghề nghiệp', 'Khám tâm thần theo tiêu chuẩn người lái xe'], valid: 'Định kỳ 12 tháng' },
];
const STEPS = [
  ['Đặt lịch và khai thông tin trước', 'Chọn loại giấy khám sức khỏe, chi nhánh và giờ khám; khai tiền sử bệnh trên app để rút ngắn thời gian tại quầy.'],
  ['Tiếp đón, đối chiếu giấy tờ', 'Xuất trình căn cước hoặc VNeID; với khám lái xe, khai đúng hạng giấy phép lái xe cần cấp, đổi.'],
  ['Khám lâm sàng theo mẫu', 'Khám đủ các chuyên khoa ghi trong mẫu giấy khám sức khỏe; không bỏ bớt nội dung.'],
  ['Cận lâm sàng', 'Xét nghiệm và chẩn đoán hình ảnh theo mẫu; xét nghiệm ma túy với khám lái xe.'],
  ['Kết luận và trả giấy', 'Bác sĩ kết luận phân loại sức khỏe; trả giấy khám sức khỏe bản giấy và bản điện tử, thường trong 24 giờ sau khi khám xong.'],
];
const LAWS = [
  ['Luật Khám bệnh, chữa bệnh số 15/2023/QH15', 'Các hình thức khám sức khỏe'],
  ['Thông tư 32/2023/TT-BYT, sửa đổi bởi Thông tư 25/2026/TT-BYT', 'Mẫu giấy, sổ khám sức khỏe; nội dung khám; cấp và lưu giấy'],
  ['Thông tư 36/2024/TT-BYT', 'Tiêu chuẩn sức khỏe và khám sức khỏe người lái xe'],
];

const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const H2 = { margin: '0', fontSize: '36px', lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '700' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' };

/** Yêu cầu báo giá khám đoàn: gửi thành yêu cầu hỗ trợ (chủ đề hợp tác) để điều phối viên gọi lại. */
function QuoteModal({ onClose }) {
  const session = useWebSession();
  const [form, setForm] = useState({ company: '', fullName: session?.user?.name || '', phone: '', headcount: '', note: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    const phone = form.phone.replace(/[\s.-]/g, '');
    if (!form.company.trim()) return setError('Vui lòng nhập tên doanh nghiệp.');
    if (!form.fullName.trim()) return setError('Vui lòng nhập người liên hệ.');
    if (!/^(\+?84|0)\d{9}$/.test(phone)) return setError('Số điện thoại chưa đúng (10 số, bắt đầu bằng 0).');
    setSending(true);
    setError('');
    try {
      const content = [`Báo giá khám sức khỏe đoàn – ${form.company.trim()}`, form.headcount ? `Số người dự kiến: ${form.headcount}` : '', form.note.trim()].filter(Boolean).join('\n');
      setReceipt(await webApi.createSupportRequest({ fullName: form.fullName.trim(), phone, topic: 'PARTNERSHIP', content }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };
  return (
    <Modal title="Nhận báo giá khám đoàn" onClose={onClose}>
      {receipt ? (
        <div className="w-success">
          <div className="w-success__icon">
            <Check size={26} />
          </div>
          <h3>Đã nhận yêu cầu</h3>
          <p>{receipt.code ? `Mã yêu cầu ${receipt.code}. ` : ''}Bộ phận khám sức khỏe doanh nghiệp sẽ gọi lại để khảo sát nhu cầu và gửi báo giá.</p>
          <div className="w-success__actions">
            <button type="button" className="w-btn w-btn--primary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      ) : (
        <form className="w-form" onSubmit={submit} noValidate>
          <label className="w-field">
            <span>Tên doanh nghiệp</span>
            <input className="w-input" value={form.company} onChange={set('company')} maxLength={200} autoComplete="organization" />
          </label>
          <label className="w-field">
            <span>Người liên hệ</span>
            <input className="w-input" value={form.fullName} onChange={set('fullName')} maxLength={255} autoComplete="name" />
          </label>
          <label className="w-field">
            <span>Số điện thoại</span>
            <input className="w-input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="09xx xxx xxx" autoComplete="tel" />
          </label>
          <label className="w-field">
            <span>Số người dự kiến (không bắt buộc)</span>
            <input className="w-input" value={form.headcount} onChange={set('headcount')} inputMode="numeric" maxLength={10} />
          </label>
          <label className="w-field">
            <span>Ghi chú (không bắt buộc)</span>
            <textarea className="w-textarea" rows={3} value={form.note} onChange={set('note')} maxLength={3000} placeholder="Khám tại chi nhánh hay tại nơi làm việc, thời gian dự kiến…" />
          </label>
          {error && <p className="w-error">{error}</p>}
          <button type="submit" className="w-btn w-btn--primary w-btn--block" disabled={sending}>
            {sending ? 'Đang gửi…' : 'Gửi yêu cầu báo giá'}
          </button>
        </form>
      )}
    </Modal>
  );
}

/** W3.3 Khám tổng quát · Khám sức khỏe theo mẫu. */
export default function GeneralCheckupPage() {
  const [quote, setQuote] = useState(false);
  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 8', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', padding: '8px 0 16px' }}>
          <span style={EYEBROW}>Khám tổng quát · Khám sức khỏe theo mẫu</span>
          <h1 className="w-hero-h1" style={{ margin: '0', fontSize: '56px', lineHeight: '1.04', letterSpacing: '-2px', fontWeight: '700' }}>
            Giấy khám sức khỏe đúng mẫu của Bộ Y tế
          </h1>
          <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '640px', textAlign: 'justify' }}>
            Khám sức khỏe xin việc, học tập, lái xe và khám định kỳ cho người lao động. Khám đủ nội dung theo mẫu giấy quy định hiện hành, nhận kết quả trên app.
          </p>
        </div>
        <div style={{ ...CARD, gridColumn: 'span 4', gap: '14px', justifyContent: 'center' }}>
          {[
            [I.doc, 'Đúng mẫu hiện hành', 'Mẫu đã cập nhật theo TT 25/2026/TT-BYT'],
            [I.cal, 'Trả giấy nhanh', 'Thường trong 24 giờ sau khi khám xong'],
            [I.screen, 'Bản điện tử', 'Lưu trên app, dùng cho hồ sơ trực tuyến'],
          ].map(([icon, t, d]) => (
            <div key={t} style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <span style={{ color: 'var(--accent-ink)', display: 'flex' }}>
                <Icon d={icon} size={22} />
              </span>
              <span style={{ fontSize: '14px', lineHeight: '1.5' }}>
                <strong>{t}</strong>
                <br />
                <span style={{ color: 'var(--muted)' }}>{d}</span>
              </span>
            </div>
          ))}
        </div>

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Gói khám sức khỏe</span>
          <h2 style={H2}>Chọn theo mục đích sử dụng giấy khám</h2>
        </div>
        {CHECKUPS.map((c) => (
          <div key={c.title} style={{ ...CARD, gridColumn: 'span 4' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
                <Icon d={c.icon} size={22} />
              </span>
              <h3 style={{ margin: '0', fontSize: '18px', lineHeight: '1.3', letterSpacing: '-0.2px' }}>{c.title}</h3>
            </div>
            <span style={{ fontSize: '14px', lineHeight: '1.5', color: 'var(--muted)' }}>{c.who}</span>
            <span style={{ alignSelf: 'flex-start', fontSize: '12px', fontWeight: '600', color: 'var(--accent-ink)', background: 'var(--accent-soft)', padding: '4px 10px', borderRadius: '999px' }}>{c.form}</span>
            <ul style={{ margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px', lineHeight: '1.5' }}>
              {c.perks.map((p) => (
                <li key={p} style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
                  <span style={{ color: 'var(--accent)', flex: '0 0 auto', paddingTop: '2px', display: 'flex' }}>
                    <Icon d={I.check} size={14} />
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>{c.valid}</span>
                <strong style={{ fontSize: '15px' }}>Giá niêm yết tại chi nhánh</strong>
              </span>
              <A href={`${WEB_ROUTES.BOOKING}?group=general&item=${encodeURIComponent(c.item)}`} style={{ height: '40px', padding: '0 14px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', flex: '0 0 auto' }}>
                Đặt lịch
              </A>
            </div>
          </div>
        ))}
        <div style={{ gridColumn: 'span 4', background: 'var(--feature)', color: 'var(--feature-text)', borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--feature-2)', color: 'var(--feature-accent)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={I.users} size={22} />
          </span>
          <h3 style={{ margin: '0', fontSize: '18px', lineHeight: '1.3' }}>Khám sức khỏe cho doanh nghiệp</h3>
          <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--feature-muted)' }}>Khám đoàn tại chi nhánh hoặc tại nơi làm việc; một đầu mối điều phối, kết quả từng người trên app và báo cáo tổng hợp cho doanh nghiệp.</span>
          <button type="button" onClick={() => setQuote(true)} style={{ marginTop: 'auto', height: '44px', borderRadius: '12px', border: '0', background: 'var(--feature-accent)', color: '#062033', font: 'inherit', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', cursor: 'pointer' }}>
            Nhận báo giá khám đoàn <Icon d={I.arrow} size={14} />
          </button>
        </div>
        <div role="note" style={{ gridColumn: 'span 12', display: 'flex', gap: '14px', alignItems: 'flex-start', padding: '20px 24px', borderRadius: '20px', background: 'var(--warn-soft)' }}>
          <span style={{ color: 'var(--warn)', flex: '0 0 auto', paddingTop: '2px', display: 'flex' }}>
            <Icon d={I.bell} size={22} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <strong style={{ fontSize: '15px', color: 'var(--warn)' }}>Điều kiện thực hiện</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.6' }}>Chỉ chi nhánh đủ điều kiện khám sức khỏe theo quy định mới nhận khám các gói trên; khám sức khỏe lái xe chỉ thực hiện tại chi nhánh có tên trong danh sách cơ sở khám sức khỏe lái xe do Sở Y tế công bố. Chi phí khám sức khỏe theo mẫu không thuộc phạm vi chi trả của bảo hiểm y tế.</span>
          </span>
        </div>

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Quy trình</span>
          <h2 style={H2}>{STEPS.length} bước nhận giấy khám sức khỏe</h2>
        </div>
        <ol style={{ gridColumn: 'span 8', margin: '0', padding: '0', listStyle: 'none', display: 'flex', flexDirection: 'column' }}>
          {STEPS.map(([t, d], i) => (
            <li key={t} style={{ display: 'grid', gridTemplateColumns: '56px minmax(0, 1fr)', gap: '16px', alignItems: 'start', padding: '16px 0', borderTop: '1px solid var(--line)' }}>
              <span className="num" style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-soft)', color: 'var(--accent-ink)', fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {i + 1}
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <strong style={{ fontSize: '16px' }}>{t}</strong>
                <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <div style={{ ...CARD, gridColumn: 'span 4', gap: '6px', alignSelf: 'start' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '16px' }}>Căn cứ pháp lý</h3>
          <ul style={{ margin: '0', padding: '0', listStyle: 'none' }}>
            {LAWS.map(([t, d]) => (
              <li key={t} style={{ display: 'flex', flexDirection: 'column', gap: '2px', padding: '10px 0', borderTop: '1px solid var(--line)' }}>
                <strong style={{ fontSize: '14px' }}>{t}</strong>
                <span style={{ fontSize: '13px', color: 'var(--muted)' }}>{d}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {quote && <QuoteModal onClose={() => setQuote(false)} />}
    </div>
  );
}
