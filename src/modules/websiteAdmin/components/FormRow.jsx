/** Hàng nhiều cột trong form (khoảng cách 8px theo skill.md). cols: số cột hoặc template CSS grid. */
export default function FormRow({ cols = 2, children }) {
  const template = typeof cols === 'number' ? `repeat(${cols}, minmax(0, 1fr))` : cols;
  return <div style={{ display: 'grid', gridTemplateColumns: template, columnGap: 8 }}>{children}</div>;
}
