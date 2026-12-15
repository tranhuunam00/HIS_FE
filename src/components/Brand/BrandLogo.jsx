import { BRAND, BRAND_COLORS } from '../../constants/brand';

/**
 * Logo DAO CARE: chữ thập y tế bo tròn, nhánh trên-phải là chiếc lá (chăm sóc).
 * variant="light" dùng trên nền tối/xanh (chữ trắng), "dark" dùng trên nền trắng.
 */
export function BrandMark({ size = 32, inverted = false }) {
  const tile = inverted ? BRAND_COLORS.WHITE : BRAND_COLORS.PRIMARY_DARK;
  const glyph = inverted ? BRAND_COLORS.PRIMARY_DARK : BRAND_COLORS.WHITE;
  const leaf = inverted ? BRAND_COLORS.PRIMARY : '#95de64';

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={BRAND.NAME}>
      <rect width="48" height="48" rx="12" fill={tile} />
      {/* chữ thập y tế */}
      <rect x="19" y="9" width="10" height="30" rx="2.5" fill={glyph} />
      <rect x="9" y="19" width="30" height="10" rx="2.5" fill={glyph} />
      {/* chiếc lá mọc ở góc trên-phải */}
      <path d="M31 17c0-5.5 3.8-9 9.5-9 0 5.8-3.6 9.6-9.5 9z" fill={leaf} />
      <path d="M31.6 16.4 37.2 10.8" stroke={tile} strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export default function BrandLogo({ size = 32, variant = 'dark', showText = true, subtitle }) {
  const textColor = variant === 'light' ? BRAND_COLORS.WHITE : BRAND_COLORS.PRIMARY_DEEP;
  const subColor = variant === 'light' ? 'rgba(255,255,255,0.72)' : '#8c8c8c';

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: Math.round(size / 4) }}>
      <BrandMark size={size} inverted={variant === 'light'} />
      {showText && (
        <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.1 }}>
          <span style={{ color: textColor, fontWeight: 700, fontSize: Math.round(size * 0.5), letterSpacing: 0.2 }}>
            {BRAND.NAME}
          </span>
          {subtitle && (
            <span style={{ color: subColor, fontSize: Math.max(11, Math.round(size * 0.3)), fontWeight: 500 }}>
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
