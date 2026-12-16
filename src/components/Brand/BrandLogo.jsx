import { BRAND, BRAND_COLORS } from '../../constants/brand';

/** Ảnh logo D-CARE (public/brand). Logo có nền trắng: phần chữ thập trắng ở giữa là một phần của logo. */
export const BRAND_MARK_SRC = '/brand/dcare-mark.png';
export const BRAND_LOGO_SRC = '/brand/dcare-logo.png';

/**
 * Biểu tượng logo trong ô trắng bo góc, dùng được trên cả nền trắng lẫn nền màu.
 * inverted: trên nền tối thì bỏ viền mờ.
 */
export function BrandMark({ size = 32, inverted = false }) {
  return (
    <img
      src={BRAND_MARK_SRC}
      width={size}
      height={size}
      alt={BRAND.NAME}
      draggable={false}
      style={{
        display: 'block',
        flex: 'none',
        borderRadius: Math.round(size / 4),
        background: BRAND_COLORS.WHITE,
        boxShadow: inverted ? 'none' : '0 0 0 1px rgba(0,0,0,0.06)',
      }}
    />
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
