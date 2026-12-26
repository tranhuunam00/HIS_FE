import { tabStyle } from './accountData';

const TH = { textAlign: 'left', padding: '12px 14px', borderBottom: '1px solid var(--line)', fontSize: '12px', fontWeight: '600', color: 'var(--muted)', background: 'var(--surface-2)' };
const TD = { padding: '12px 14px', borderBottom: '1px solid var(--line)', verticalAlign: 'top', fontSize: '14px' };

/** Bảng dữ liệu tài khoản đúng style thiết kế (khung bo 14px, đầu bảng surface-2). */
export function DataTable({ cols, rows, empty = 'Chưa có dữ liệu.' }) {
  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: '14px', overflow: 'auto' }}>
      <table className="tb" style={{ width: '100%', color: 'var(--text)', borderCollapse: 'collapse', minWidth: '560px' }}>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.label} scope="col" style={{ ...TH, width: c.width }}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={r.key ?? i}>
                {r.cells.map((cell, j) => (
                  <td key={j} style={{ ...TD, ...(cols[j].num ? { fontVariantNumeric: 'tabular-nums' } : null), ...(i === rows.length - 1 ? { borderBottom: '0' } : null) }}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={cols.length} style={{ ...TD, borderBottom: '0', color: 'var(--muted)', textAlign: 'center', padding: '28px 14px' }}>
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Thanh tab dạng viên (surface-2) của thiết kế. */
export function PillTabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '4px', padding: '4px', borderRadius: '12px', background: 'var(--surface-2)', alignSelf: 'flex-start' }}>
      {tabs.map((t, i) => (
        <button key={t} type="button" role="tab" aria-selected={i === value} onClick={() => onChange(i)} style={tabStyle(i === value)}>
          {t}
        </button>
      ))}
    </div>
  );
}

/** Ô trống trong thẻ (chưa có dữ liệu thật). */
export function EmptyNote({ children }) {
  return <div style={{ padding: '20px', borderRadius: '14px', background: 'var(--surface-2)', color: 'var(--muted)', fontSize: '14px', lineHeight: '1.6', textAlign: 'center' }}>{children}</div>;
}
