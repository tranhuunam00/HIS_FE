import { useMemo } from 'react';
import { inMapBounds, projectLatLng, VN_ISLANDS, VN_PATH, VN_VIEWBOX } from '../data/vietnamMap';
import { branchCoords } from '../data/regions';

/** Ghim gần nhau hơn ngưỡng này (đơn vị viewBox) gộp làm một, kèm số chi nhánh. */
const CLUSTER_PX = 9;
const ISLAND_DOTS = [
  [0, 0],
  [7, -5],
  [12, 3],
  [4, 8],
  [-6, 5],
];

/** Gom chi nhánh thành điểm trên bản đồ theo toạ độ thật (hoặc trung tâm tỉnh nếu chưa nhập). */
function toPoints(branches) {
  const pts = [];
  branches.forEach((b) => {
    const c = branchCoords(b);
    if (!c || !inMapBounds(c.lat, c.lng)) return;
    const { x, y } = projectLatLng(c.lat, c.lng);
    const near = pts.find((p) => Math.hypot(p.x - x, p.y - y) < CLUSTER_PX);
    if (near) near.branches.push(b);
    else pts.push({ x, y, branches: [b] });
  });
  return pts;
}

/**
 * Bản đồ Việt Nam có chi nhánh thật (thiết kế trang chủ):
 * - variant "hero": chấm sáng nhấp nháy trên banner chào mừng.
 * - variant "pins": ghim từng chi nhánh, chấm "Vị trí của bạn", quần đảo Hoàng Sa, Trường Sa.
 */
export default function VietnamMap({ branches = [], user = null, variant = 'pins', onSelect, className = '' }) {
  const points = useMemo(() => toPoints(branches), [branches]);
  const me = user && inMapBounds(user.lat, user.lng) ? projectLatLng(user.lat, user.lng) : null;
  const hero = variant === 'hero';

  return (
    <svg
      className={`w-vnmap w-vnmap--${variant} ${className}`}
      viewBox={`0 0 ${VN_VIEWBOX.width} ${VN_VIEWBOX.height}`}
      role="img"
      aria-label={`Bản đồ ${branches.length} chi nhánh D-CARE`}
    >
      <path className="w-vnmap__land" d={VN_PATH} />
      {VN_ISLANDS.map((i) => {
        const p = projectLatLng(i.lat, i.lng);
        return (
          <g key={i.label} className="w-vnmap__island">
            {ISLAND_DOTS.map(([dx, dy]) => (
              <circle key={`${dx}${dy}`} cx={p.x + dx} cy={p.y + dy} r={1.8} />
            ))}
            <text x={i.anchor === 'end' ? p.x + 14 : p.x + 3} y={p.y + 24} textAnchor={i.anchor}>
              {i.label}
            </text>
          </g>
        );
      })}

      {points.map((p) => {
        const names = p.branches.map((b) => b.name).join(', ');
        const count = p.branches.length;
        if (hero) {
          return (
            <g key={`${p.x}-${p.y}`} className="w-vnmap__glow">
              <circle cx={p.x} cy={p.y} r={14} className="w-vnmap__halo" />
              <circle cx={p.x} cy={p.y} r={5} className="w-vnmap__dot" />
              <title>{names}</title>
            </g>
          );
        }
        return (
          <g
            key={`${p.x}-${p.y}`}
            className="w-vnmap__pin"
            transform={`translate(${p.x} ${p.y})`}
            onClick={onSelect ? () => onSelect(p.branches[0]) : undefined}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            onKeyDown={onSelect ? (e) => e.key === 'Enter' && onSelect(p.branches[0]) : undefined}
          >
            <title>{names}</title>
            <path d="M0 0 C-2 -6 -9 -9 -9 -16 A9 9 0 1 1 9 -16 C9 -9 2 -6 0 0Z" />
            {count > 1 ? (
              <text x="0" y="-12.5" textAnchor="middle">
                {count}
              </text>
            ) : (
              <circle cx="0" cy="-16" r="3.2" />
            )}
          </g>
        );
      })}

      {me && (
        <g className="w-vnmap__me">
          <circle cx={me.x} cy={me.y} r={11} className="w-vnmap__me-halo" />
          <circle cx={me.x} cy={me.y} r={5.5} />
          <title>Vị trí của bạn</title>
        </g>
      )}
    </svg>
  );
}
