import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { REGIONS, branchRegion, provinceInfo, serviceAreaOf } from '../data/regions';
import { WEB_ROUTES } from '../data/site';

const hhmm = (t) => String(t || '').slice(0, 5);
const BADGE = { fontSize: '12px', fontWeight: '600', padding: '4px 10px', borderRadius: '999px', whiteSpace: 'nowrap' };
const TH = { textAlign: 'left', padding: '14px 20px', borderBottom: '1px solid var(--line)', fontSize: '12px', fontWeight: '600', color: 'var(--muted)', background: 'var(--surface-2)' };
const TD = { padding: '14px 20px', borderBottom: '1px solid var(--line)', verticalAlign: 'top' };
const chip = (on) => ({
  height: '40px', padding: '0 14px', borderRadius: '999px', font: 'inherit', fontSize: '13px', cursor: 'pointer',
  ...(on ? { background: 'var(--accent)', color: 'var(--on-accent)', border: '0', fontWeight: '600' } : { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--line)', fontWeight: '500' }),
});

/** Nhãn tình trạng tiếp nhận do backend tính theo giờ mở cửa và số người đang chờ. */
export function LiveStatus({ branch }) {
  // Dữ liệu dự phòng (máy chủ bận): không biết tình trạng hiện tại thì không hiện
  if (branch.liveStatus === 'UNKNOWN') return null;
  if (branch.liveStatus === 'BUSY') return <span style={{ ...BADGE, color: 'var(--warn)', background: 'var(--warn-soft)' }}>Đông · chờ ~{branch.estimatedWaitMinutes} phút</span>;
  if (branch.liveStatus === 'CLOSED') return <span style={{ ...BADGE, color: 'var(--muted)', background: 'var(--surface-2)' }}>Ngoài giờ · mở {hhmm(branch.openTime)}</span>;
  return <span style={{ ...BADGE, color: 'var(--ok)', background: 'var(--ok-soft)' }}>Đang tiếp nhận</span>;
}

/**
 * Bảng chi nhánh theo miền (W4.1 #chi-nhanh): giờ làm việc, khung giờ còn trống hôm nay, tình trạng tiếp nhận.
 * branches: kết quả GET /website/branches (null = đang tải). sortBy: hàm so sánh (vd theo khoảng cách).
 */
export default function BranchLiveTable({ branches, error, title = 'Chi nhánh gần bạn nhất', sortBy, distanceOf }) {
  const navigate = useNavigate();
  const [region, setRegion] = useState('ALL');
  const list = useMemo(() => (sortBy ? [...(branches || [])].sort(sortBy) : branches || []), [branches, sortBy]);

  const counts = useMemo(() => {
    const c = { ALL: list.length };
    list.forEach((b) => {
      const r = branchRegion(b) || 'OTHER';
      c[r] = (c[r] || 0) + 1;
    });
    return c;
  }, [list]);

  const provinces = useMemo(() => new Set(list.map((b) => provinceInfo(b.province)?.name || b.province).filter(Boolean)).size, [list]);
  const rows = region === 'ALL' ? list : list.filter((b) => (branchRegion(b) || 'OTHER') === region);
  const tabs = [{ key: 'ALL', label: 'Tất cả' }, ...REGIONS, ...(counts.OTHER ? [{ key: 'OTHER', label: 'Chưa xác định tỉnh' }] : [])];
  const message = (text, color = 'var(--muted)') => (
    <tr>
      <td colSpan={7} style={{ ...TD, borderBottom: '0', textAlign: 'center', color, padding: '28px 20px' }}>
        {text}
      </td>
    </tr>
  );

  return (
    <section id="chi-nhanh" style={{ gridColumn: 'span 12', display: 'flex', flexDirection: 'column', gap: '20px', paddingTop: '48px', scrollMarginTop: '120px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <span style={{ fontSize: '12px', fontWeight: '600', letterSpacing: '1.4px', textTransform: 'uppercase', color: 'var(--accent-ink)' }}>
            Mạng lưới {branches ? list.length : '…'} chi nhánh · {branches ? provinces : '…'} tỉnh thành
          </span>
          <h2 style={{ margin: '0', fontSize: '36px', letterSpacing: '-1px', fontWeight: '700' }}>{title}</h2>
        </div>
        <div role="group" aria-label="Lọc theo miền" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {tabs.map((t) => (
            <button key={t.key} type="button" aria-pressed={region === t.key} onClick={() => setRegion(t.key)} style={chip(region === t.key)}>
              {t.label}{' '}
              <span className="num" style={{ opacity: '0.7' }}>
                {counts[t.key] || 0}
              </span>
            </button>
          ))}
        </div>
      </div>
      <div style={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: '24px', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table className="tb w-rtable" style={{ width: '100%', minWidth: '1040px', fontSize: '14px', color: 'var(--text)', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th scope="col" style={{ ...TH, width: '6%' }}>Mã</th>
                <th scope="col" style={{ ...TH, width: '17%' }}>Chi nhánh</th>
                <th scope="col" style={{ ...TH, width: '25%' }}>Địa bàn phục vụ (sau sắp xếp 2025)</th>
                <th scope="col" style={{ ...TH, width: '16%' }}>Địa chỉ</th>
                <th scope="col" style={{ ...TH, width: '11%' }}>Giờ làm việc</th>
                <th scope="col" style={{ ...TH, width: '11%' }}>Lịch trống hôm nay</th>
                <th scope="col" style={{ ...TH, width: '14%' }}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {!branches && !error && message('Đang tải danh sách chi nhánh…')}
              {error && message(error, 'var(--danger)')}
              {branches && rows.length === 0 && message('Chưa có chi nhánh nào ở khu vực này.')}
              {rows.map((b, i) => {
                const last = i === rows.length - 1 ? { borderBottom: '0' } : null;
                const km = distanceOf?.(b);
                return (
                  <tr key={b.id} className="is-link" onClick={() => navigate(`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`)} title="Đặt lịch tại chi nhánh này" style={{ cursor: 'pointer' }}>
                    <td className="num" data-label="Mã" style={{ ...TD, ...last, color: 'var(--muted)' }}>
                      {b.code || String(i + 1).padStart(2, '0')}
                    </td>
                    <th scope="row" style={{ ...TD, ...last, textAlign: 'left', fontWeight: '600' }}>
                      {b.name}
                      {km && <span style={{ display: 'block', fontSize: '12px', fontWeight: '500', color: 'var(--accent-ink)', marginTop: '2px' }}>{km}</span>}
                    </th>
                    <td data-label="Địa bàn" style={{ ...TD, ...last, color: 'var(--muted)', fontSize: '13px' }}>{serviceAreaOf(b) || '—'}</td>
                    <td data-label="Địa chỉ" style={{ ...TD, ...last, color: 'var(--muted)', fontSize: '13px' }}>{[b.addressDetail, b.district, b.province].filter(Boolean).join(' · ') || 'Đang cập nhật'}</td>
                    <td data-label="Giờ làm việc" style={{ ...TD, ...last, whiteSpace: 'nowrap' }}>
                      {hhmm(b.openTime)} – {hhmm(b.closeTime)}
                    </td>
                    <td className="num" data-label="Lịch trống hôm nay" style={{ ...TD, ...last, fontWeight: '600', whiteSpace: 'nowrap' }}>
                      {b.freeSlotsToday != null ? `${b.freeSlotsToday} khung giờ` : <span style={{ color: 'var(--muted)', fontWeight: '400' }}>—</span>}
                    </td>
                    <td data-label="Trạng thái" style={{ ...TD, ...last }}>
                      <LiveStatus branch={b} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Tên tỉnh, thành phố theo Nghị quyết 202/2025/QH15. Bấm vào một chi nhánh để đặt lịch tại đó; trạng thái tiếp nhận cập nhật theo thời gian thực.</span>
    </section>
  );
}
