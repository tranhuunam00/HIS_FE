/* Bản đồ chi nhánh theo thiết kế W1.1: đường biên + quần đảo của bản thiết kế, ghim từ toạ độ chi nhánh thật. */
import { branchCoords } from '../data/regions';
import { VN_MAP_PATH, VN_MAP_PATH_PROPS } from './vnMapData';

/** Kinh/vĩ độ → % trong khung 400×500 (khớp bình phương tối thiểu với 34 ghim tỉnh của thiết kế). */
const toMapPercent = (lat, lng) => ({ x: 6.4309 * lng - 648.836, y: -5.5193 * lat + 137.727 });

const inFrame = (p) => p.x > -2 && p.x < 102 && p.y > -2 && p.y < 102;

function Pin({ p, title, onClick }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      title={title}
      onClick={onClick}
      style={{ position: 'absolute', left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%`, width: '20px', height: '20px', margin: '-20px 0 0 -10px', display: 'flex', filter: 'drop-shadow(0 1px 2px rgba(4,16,30,0.5))', padding: 0, border: 0, background: 'none', cursor: onClick ? 'pointer' : 'default' }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 22s-7.5-6.4-7.5-12a7.5 7.5 0 0 1 15 0c0 5.6-7.5 12-7.5 12z" fill="var(--feature-accent)" stroke="#11588B" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="12" cy="10" r="2.8" fill="#11588B" />
      </svg>
    </Tag>
  );
}

export default function VnMap({ branches = [], user = null, onSelect }) {
  const pins = [];
  branches.forEach((b) => {
    const c = branchCoords(b);
    if (!c) return;
    const p = toMapPercent(c.lat, c.lng);
    if (!inFrame(p)) return;
    const near = pins.find((q) => Math.hypot(q.p.x - p.x, q.p.y - p.y) < 1.2);
    if (near) near.list.push(b);
    else pins.push({ p, list: [b] });
  });
  const me = user ? toMapPercent(user.lat, user.lng) : null;
  return (
    <div role="img" aria-label={`Bản đồ ${branches.length} chi nhánh D-CARE tại Việt Nam, có quần đảo Hoàng Sa và Trường Sa`} style={{ position: 'relative', width: '100%', aspectRatio: '400 / 500' }}>
      <svg aria-hidden="true" viewBox="0 0 400 500" preserveAspectRatio="none" style={{ position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible' }}>
        <path d={VN_MAP_PATH} {...VN_MAP_PATH_PROPS} />
      </svg>
      {pins.map(({ p, list }) => (
        <Pin key={list[0].id} p={p} title={list.map((b) => b.name).join(', ')} onClick={onSelect ? () => onSelect(list[0]) : undefined} />
      ))}
      <VnIslands />
      {me && inFrame(me) && (
        <span title="Vị trí của bạn" style={{ position: 'absolute', left: `${me.x.toFixed(2)}%`, top: `${me.y.toFixed(2)}%`, width: '14px', height: '14px', margin: '-7px 0 0 -7px', borderRadius: '50%', background: '#4FB3E8', border: '3px solid #FFFFFF', boxShadow: '0 0 0 6px rgba(79,179,232,0.3)' }} />
      )}
    </div>
  );
}

function VnIslands() {
  return (
    <>
        <span style={{ position: "absolute", left: "calc(72.67% + 0px)", top: "calc(46.67% + 0px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(72.67% + 8px)", top: "calc(46.67% + 5px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(72.67% + -6px)", top: "calc(46.67% + 6px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(72.67% + 4px)", top: "calc(46.67% + -7px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "72.67%", top: "calc(46.67% + 14px)", transform: "translateX(-50%)", fontSize: "11px", color: "var(--feature-muted)", whiteSpace: "nowrap" }}>QĐ. Hoàng Sa</span>
        <span style={{ position: "absolute", left: "calc(86.00% + 0px)", top: "calc(82.73% + 0px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(86.00% + 8px)", top: "calc(82.73% + 5px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(86.00% + -6px)", top: "calc(82.73% + 6px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "calc(86.00% + 4px)", top: "calc(82.73% + -7px)", width: "4px", height: "4px", borderRadius: "50%", background: "var(--feature-muted)" }}></span>
        <span style={{ position: "absolute", left: "86.00%", top: "calc(82.73% + 14px)", transform: "translateX(-50%)", fontSize: "11px", color: "var(--feature-muted)", whiteSpace: "nowrap" }}>QĐ. Trường Sa</span>
    </>
  );
}
