import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eyebrow, Pill } from './ui';
import { REGIONS, branchRegion, provinceInfo, serviceAreaOf } from '../data/regions';
import { WEB_ROUTES } from '../data/site';

const hhmm = (t) => String(t || '').slice(0, 5);

/** Nhãn tình trạng tiếp nhận do backend tính theo giờ mở cửa và số người đang chờ. */
export function LiveStatus({ branch }) {
  // Dữ liệu dự phòng (máy chủ bận): không biết tình trạng hiện tại thì không hiện
  if (branch.liveStatus === 'UNKNOWN') return null;
  if (branch.liveStatus === 'BUSY') return <Pill tone="amber">Đông · chờ ~{branch.estimatedWaitMinutes} phút</Pill>;
  if (branch.liveStatus === 'CLOSED') return <Pill tone="grey">Ngoài giờ · mở {hhmm(branch.openTime)}</Pill>;
  return <Pill tone="green">Đang tiếp nhận</Pill>;
}

/**
 * Bảng chi nhánh theo miền: giờ làm việc, số khung giờ còn trống hôm nay, tình trạng tiếp nhận.
 * branches: kết quả GET /website/branches (null = đang tải).
 */
export default function BranchLiveTable({ branches, error }) {
  const navigate = useNavigate();
  const [region, setRegion] = useState('ALL');
  const list = useMemo(() => branches || [], [branches]);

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

  return (
    <section className="w-section" id="chi-nhanh">
      <div className="w-section-head w-section-head--wrap">
        <div>
          <Eyebrow>
            Mạng lưới {branches ? list.length : '…'} chi nhánh · {branches ? provinces : '…'} tỉnh thành
          </Eyebrow>
          <h2>Tình trạng tiếp nhận theo thời gian thực</h2>
        </div>
        <div className="w-tabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={region === t.key}
              className={`w-tab${region === t.key ? ' is-active' : ''}`}
              onClick={() => setRegion(t.key)}
            >
              {t.label} <span>{counts[t.key] || 0}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="w-card w-table-wrap">
        <table className="w-table">
          <thead>
            <tr>
              <th>Mã</th>
              <th>Chi nhánh</th>
              <th>Địa bàn phục vụ (sau sắp xếp 2025)</th>
              <th>Địa chỉ</th>
              <th>Giờ làm việc</th>
              <th>Lịch trống hôm nay</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {!branches && !error && (
              <tr>
                <td colSpan={7} className="w-empty">
                  Đang tải danh sách chi nhánh…
                </td>
              </tr>
            )}
            {error && (
              <tr>
                <td colSpan={7} className="w-error">
                  {error}
                </td>
              </tr>
            )}
            {branches && rows.length === 0 && (
              <tr>
                <td colSpan={7} className="w-empty">
                  Chưa có chi nhánh nào ở khu vực này.
                </td>
              </tr>
            )}
            {rows.map((b, i) => (
              <tr key={b.id} className="is-link" onClick={() => navigate(`${WEB_ROUTES.BOOKING}?branchId=${b.id}&step=2`)} title="Đặt lịch tại chi nhánh này">
                <td className="w-table__muted">{String(i + 1).padStart(2, '0')}</td>
                <td>
                  <b>{b.name}</b>
                </td>
                <td className="w-table__muted">{serviceAreaOf(b) || '—'}</td>
                <td className="w-table__muted">{[b.addressDetail, b.district, b.province].filter(Boolean).join(' · ') || 'Đang cập nhật'}</td>
                <td className="w-nowrap">
                  {hhmm(b.openTime)} – {hhmm(b.closeTime)}
                </td>
                <td className="w-nowrap">
                  {b.freeSlotsToday != null ? <b>{b.freeSlotsToday} khung giờ</b> : <span className="w-table__muted">—</span>}
                </td>
                <td>
                  <LiveStatus branch={b} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="w-table-note">Số khung giờ trống tính theo lịch hẹn đã đặt hôm nay; trạng thái tính theo số người đang chờ tại chi nhánh. Bấm vào một chi nhánh để đặt lịch.</p>
    </section>
  );
}
