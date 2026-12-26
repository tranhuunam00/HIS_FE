import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WEB_ROUTES } from '../data/site';
import { A, Icon } from '../design/kit';
import { useSoon } from '../design/hooks';

const ARROW = 'M5 12h14M13 6l6 6-6 6';
const EYEBROW = { fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' };
const H2 = { margin: '0', fontSize: '36px', lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '700' };
const CARD = { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)' };
const FIELD = { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: '600', color: 'var(--muted)' };
const INPUT = { font: 'inherit', height: '44px', borderRadius: '10px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--text)', padding: '0 12px', fontSize: '14px', width: '100%' };
const CHIP = { fontSize: '12px', fontWeight: '500', background: 'var(--surface-2)', padding: '4px 9px', borderRadius: '999px' };
const COORDINATOR = 'Để điều phối viên chọn giúp';

const SERVICES = [
  {
    title: 'Tư vấn chuyên khoa',
    icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
    desc: 'Hỏi ý kiến bác sĩ chuyên khoa về triệu chứng, chẩn đoán, phác đồ đang điều trị hoặc ý kiến thứ hai.',
    tags: ['12 nhóm chuyên khoa'],
    send: 'Lý do tư vấn, triệu chứng, tiền sử, thuốc đang dùng; hồ sơ khám trước đó nếu có.',
  },
  {
    title: 'Tư vấn kết quả xét nghiệm',
    icon: 'M12 2.7s-6.5 6.8-6.5 11.6a6.5 6.5 0 0 0 13 0C18.5 9.5 12 2.7 12 2.7zM9 14.5a3 3 0 0 0 3 3',
    desc: 'Bác sĩ giải thích chỉ số bất thường, mức độ cần quan tâm và việc nên làm tiếp theo.',
    tags: ['Huyết học', 'Hóa sinh', 'Vi sinh', 'Miễn dịch'],
    send: 'Phiếu kết quả xét nghiệm (ảnh chụp hoặc PDF) kèm thông tin lâm sàng.',
  },
  {
    title: 'Tư vấn kết quả chẩn đoán hình ảnh',
    icon: 'M2 4h20v13H2zM8 21h8M12 17v4',
    desc: 'Bác sĩ chẩn đoán hình ảnh xem lại phim và bản mô tả, trả lời bằng văn bản kèm đề xuất.',
    tags: ['X-quang', 'MSCT', 'MRI', 'Mammo', 'PET-CT'],
    send: 'Ảnh DICOM (.dcm, .zip) hoặc đường dẫn xem phim, kèm bản mô tả kết quả và thông tin lâm sàng.',
  },
  {
    title: 'Tư vấn kết quả nội soi',
    icon: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
    desc: 'Bác sĩ chuyên khoa giải thích hình ảnh, kết luận nội soi và hướng theo dõi hoặc điều trị.',
    tags: ['Tiêu hóa', 'Tai mũi họng', 'Cổ tử cung'],
    send: 'Phiếu kết quả nội soi, hình ảnh hoặc video nội soi, kết quả sinh thiết nếu có.',
  },
  {
    title: 'Tư vấn kết quả giải phẫu bệnh',
    icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
    desc: 'Người bệnh cung cấp thông tin lâm sàng và kết quả giải phẫu bệnh; hồ sơ được gửi cho bác sĩ chuyên khoa giải phẫu bệnh hoặc chuyên khoa điều trị.',
    tags: ['Mô bệnh học', 'Tế bào học', 'Hóa mô miễn dịch'],
    send: 'Phiếu kết quả giải phẫu bệnh, tóm tắt bệnh án, kết quả chẩn đoán hình ảnh liên quan.',
  },
  {
    title: 'Tư vấn trực tuyến (video call)',
    icon: 'M23 7l-7 5 7 5zM1 5h15v14H1z',
    desc: 'Gọi video với bác sĩ gia đình hoặc bác sĩ chuyên khoa ngay trên app: tái khám, điều chỉnh thuốc, xem kết quả cùng bác sĩ.',
    tags: ['Bác sĩ gia đình', 'Bác sĩ chuyên khoa'],
    send: 'Đặt giờ gọi; chuẩn bị đơn thuốc, chỉ số đo tại nhà nếu có.',
  },
];

const SPECIALTIES = [COORDINATOR, 'Nội khoa', 'Ngoại khoa', 'Sản khoa', 'Nhi khoa', 'Nhãn khoa', 'Tai mũi họng', 'Răng hàm mặt', 'Y học gia đình', 'Chẩn đoán hình ảnh', 'Giải phẫu bệnh', 'Xét nghiệm', 'Khác'];

const STEPS = [
  ['Chọn dịch vụ và chuyên khoa', 'Chọn loại tư vấn; với đọc kết quả, chọn đúng chuyên khoa hoặc để điều phối viên chọn giúp.'],
  ['Khai thông tin lâm sàng', 'Lý do tư vấn, triệu chứng, tiền sử bệnh, thuốc đang dùng. Thông tin càng đủ, bác sĩ trả lời càng chính xác.'],
  ['Gửi kết quả', 'Tải ảnh, PDF hoặc tệp DICOM lên app; hồ sơ được mã hóa và chỉ bác sĩ được phân công mới xem được.'],
  ['Nhận ý kiến bác sĩ', 'Bác sĩ chuyên khoa trả lời bằng văn bản trên app trong thời gian cam kết; hẹn gọi video khi cần trao đổi thêm.'],
];

/** Đường dẫn đặt lịch nhóm Khám từ xa, mang theo dịch vụ và ghi chú lâm sàng. */
function bookingHref(item, note = '') {
  const q = new URLSearchParams({ group: 'remote', item });
  if (note) q.set('note', note);
  return `${WEB_ROUTES.BOOKING}?${q}`;
}

/** W3.4 Khám từ xa · tư vấn trực tuyến. */
export default function TelehealthInfoPage() {
  const navigate = useNavigate();
  const soon = useSoon();
  const [service, setService] = useState(SERVICES[0].title);
  const [specialty, setSpecialty] = useState(COORDINATOR);
  const [clinical, setClinical] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const parts = [specialty !== COORDINATOR ? `Chuyên khoa: ${specialty}.` : '', clinical.trim()].filter(Boolean);
    navigate(bookingHref(service, parts.join(' ')));
  };

  return (
    <main style={{ maxWidth: '1280px', margin: '0 auto', padding: '40px 24px 96px' }}>
      <div className="bento" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '16px' }}>
        <div style={{ gridColumn: 'span 7', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', padding: '8px 0 16px' }}>
          <span style={EYEBROW}>Khám từ xa · Tư vấn trực tuyến</span>
          <h1 style={{ margin: '0', fontSize: '56px', lineHeight: '1.04', letterSpacing: '-2px', fontWeight: '700' }}>Hỏi ý kiến bác sĩ chuyên khoa từ xa</h1>
          <p style={{ margin: '0', fontSize: '17px', lineHeight: '1.6', color: 'var(--muted)', maxWidth: '620px', textAlign: 'justify' }}>
            Gửi thông tin lâm sàng và kết quả xét nghiệm, chẩn đoán hình ảnh, nội soi, giải phẫu bệnh để bác sĩ chuyên khoa đọc và tư vấn; hoặc gọi video với bác sĩ ngay trên app.
          </p>
          <A href={`${WEB_ROUTES.QUALITY}/kham-tu-xa`} style={{ alignSelf: 'flex-start', fontSize: '14px', fontWeight: '600', color: 'var(--accent-ink)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
            Xem quy trình chuẩn khám từ xa <Icon d={ARROW} size={14} />
          </A>
        </div>

        <form onSubmit={submit} aria-label="Gửi hồ sơ tư vấn từ xa" style={{ ...CARD, gridColumn: 'span 5', padding: '26px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <strong style={{ fontSize: '20px' }}>Gửi hồ sơ cho bác sĩ chuyên khoa</strong>
          <label style={FIELD}>
            Dịch vụ
            <select value={service} onChange={(e) => setService(e.target.value)} style={INPUT}>
              {SERVICES.map((s) => (
                <option key={s.title}>{s.title}</option>
              ))}
            </select>
          </label>
          <label style={FIELD}>
            Chuyên khoa
            <select value={specialty} onChange={(e) => setSpecialty(e.target.value)} style={INPUT}>
              {SPECIALTIES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label style={FIELD}>
            Thông tin lâm sàng
            <textarea
              rows={3}
              value={clinical}
              onChange={(e) => setClinical(e.target.value)}
              placeholder="Lý do tư vấn, triệu chứng, tiền sử, thuốc đang dùng…"
              style={{ ...INPUT, height: 'auto', padding: '10px 12px', resize: 'vertical', lineHeight: '1.5' }}
            />
          </label>
          <button type="button" onClick={soon} style={{ font: 'inherit', textAlign: 'left', color: 'var(--text)', background: 'transparent', cursor: 'pointer', border: '1.5px dashed var(--line)', borderRadius: '14px', padding: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ color: 'var(--accent-ink)', flex: '0 0 auto' }}>
              <Icon d="M12 5v14M5 12h14" size={20} />
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '13px', lineHeight: '1.45' }}>
              <strong style={{ fontSize: '14px' }}>Tải kết quả lên</strong>
              <span style={{ color: 'var(--muted)' }}>Ảnh, PDF, tệp DICOM (.dcm, .zip) hoặc đường dẫn xem phim</span>
            </span>
          </button>
          <button type="submit" style={{ font: 'inherit', height: '48px', borderRadius: '12px', border: '0', cursor: 'pointer', background: 'var(--accent)', color: 'var(--on-accent)', fontSize: '15px', fontWeight: '700', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
            Tiếp tục <Icon d={ARROW} size={16} />
          </button>
        </form>

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Dịch vụ khám từ xa</span>
          <h2 style={H2}>6 hình thức tư vấn trực tuyến</h2>
        </div>
        {SERVICES.map((s) => (
          <div key={s.title} style={{ ...CARD, gridColumn: 'span 4', padding: '24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'var(--accent-soft)', color: 'var(--accent-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
                <Icon d={s.icon} size={20} />
              </span>
              <h3 style={{ margin: '0', fontSize: '18px', lineHeight: '1.3', letterSpacing: '-0.2px' }}>{s.title}</h3>
            </div>
            <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{s.desc}</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {s.tags.map((t) => (
                <span key={t} style={CHIP}>
                  {t}
                </span>
              ))}
            </div>
            <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--muted)' }}>Bạn gửi</span>
              <span style={{ fontSize: '13px', lineHeight: '1.5' }}>{s.send}</span>
            </div>
            <A href={bookingHref(s.title)} style={{ height: '40px', borderRadius: '10px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontSize: '14px', fontWeight: '600', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              Đặt tư vấn
            </A>
          </div>
        ))}

        <div style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '10px', paddingTop: '40px' }}>
          <span style={EYEBROW}>Cách gửi hồ sơ</span>
          <h2 style={H2}>4 bước nhận ý kiến bác sĩ chuyên khoa</h2>
        </div>
        {STEPS.map(([t, d], i) => (
          <div key={t} style={{ ...CARD, gridColumn: 'span 3', padding: '22px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="num" style={{ fontSize: '13px', fontWeight: '700', color: 'var(--accent-ink)' }}>
              Bước {i + 1}
            </span>
            <strong style={{ fontSize: '16px' }}>{t}</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.55', color: 'var(--muted)' }}>{d}</span>
          </div>
        ))}

        <div role="note" style={{ gridColumn: 'span 12', display: 'flex', gap: '14px', alignItems: 'flex-start', padding: '20px 24px', borderRadius: '20px', background: 'var(--warn-soft)' }}>
          <span style={{ color: 'var(--warn)', flex: '0 0 auto', paddingTop: '2px' }}>
            <Icon d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" size={22} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <strong style={{ fontSize: '15px', color: 'var(--warn)' }}>Giới hạn của tư vấn từ xa</strong>
            <span style={{ fontSize: '14px', lineHeight: '1.6' }}>
              Ý kiến tư vấn dựa trên thông tin và kết quả bạn gửi, không thay thế việc khám trực tiếp khi bác sĩ thấy cần; bác sĩ có thể đề nghị khám tại phòng khám hoặc làm thêm xét nghiệm. Trường hợp cấp cứu, gọi ngay 115. Quỹ bảo hiểm y tế hiện chưa thanh toán dịch vụ khám từ xa.
            </span>
          </span>
        </div>
      </div>
    </main>
  );
}
