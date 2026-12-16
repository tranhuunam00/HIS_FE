import { BRAND_COLORS } from '../constants/brand';

/** Bảng màu trung tính dùng chung cho mọi màn hình (không hard-code trong từng file). */
export const UI_COLORS = {
  PAGE_BG: '#f2f6f9',
  SURFACE: '#ffffff',
  BORDER: '#e1e7eb',
  BORDER_SOFT: '#edf1f4',
  TEXT: '#0d223a',
  TEXT_SECONDARY: '#5b6b7d',
  TEXT_MUTED: '#8a97a6',
  INFO: '#1677ff',
  WARNING: '#faad14',
  ERROR: '#ff4d4f',
  SELECTED_BG: '#ddf3f1',
  SIDER_TEXT: 'rgba(255, 255, 255, 0.78)',
};

export const UI_SPACING = {
  XS: 4,
  SM: 8,
  MD: 12,
};

export const UI_LAYOUT = {
  HEADER_HEIGHT: 48,
  SIDER_WIDTH: 232,
  SIDER_COLLAPSED_WIDTH: 56,
};

/** Theme antd D-CARE Pro: sidebar navy, nhấn teal, mật độ cao (compact) theo skill.md. */
export const appTheme = {
  token: {
    colorPrimary: BRAND_COLORS.PRIMARY,
    colorSuccess: BRAND_COLORS.PRIMARY,
    colorInfo: UI_COLORS.INFO,
    colorWarning: UI_COLORS.WARNING,
    colorError: UI_COLORS.ERROR,
    colorLink: BRAND_COLORS.PRIMARY_DARK,
    colorText: UI_COLORS.TEXT,
    colorTextSecondary: UI_COLORS.TEXT_SECONDARY,
    colorTextTertiary: UI_COLORS.TEXT_MUTED,
    colorBorder: '#d5dee5',
    colorBorderSecondary: UI_COLORS.BORDER_SOFT,
    colorBgLayout: UI_COLORS.PAGE_BG,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    fontSize: 13,
    fontSizeSM: 12,
    borderRadius: 8,
    borderRadiusSM: 6,
    borderRadiusLG: 12,
    controlHeightSM: 26,
    padding: 12,
    paddingSM: 8,
    paddingXS: 4,
    margin: 12,
    marginSM: 8,
    marginXS: 4,
    boxShadowTertiary: '0 1px 2px rgba(13, 34, 58, 0.04)',
  },
  components: {
    Layout: {
      headerBg: UI_COLORS.SURFACE,
      headerHeight: UI_LAYOUT.HEADER_HEIGHT,
      headerPadding: '0 12px',
      siderBg: BRAND_COLORS.NAVY,
      bodyBg: UI_COLORS.PAGE_BG,
    },
    Menu: {
      darkItemBg: BRAND_COLORS.NAVY,
      darkSubMenuItemBg: BRAND_COLORS.NAVY,
      darkItemColor: UI_COLORS.SIDER_TEXT,
      darkItemHoverBg: BRAND_COLORS.NAVY_LIGHT,
      darkItemHoverColor: BRAND_COLORS.WHITE,
      darkItemSelectedBg: BRAND_COLORS.NAVY_LIGHT,
      darkItemSelectedColor: BRAND_COLORS.WHITE,
      darkGroupTitleColor: BRAND_COLORS.NAVY_MUTED,
      itemHeight: 36,
      itemMarginInline: 8,
      itemBorderRadius: 8,
      groupTitleColor: UI_COLORS.TEXT_MUTED,
      groupTitleFontSize: 11,
      activeBarBorderWidth: 0,
    },
    Table: {
      headerBg: '#f7f9fb',
      headerColor: UI_COLORS.TEXT_SECONDARY,
      headerSplitColor: 'transparent',
      rowHoverBg: '#eef6f5',
      cellPaddingBlockSM: 6,
      cellPaddingInlineSM: 8,
      borderColor: UI_COLORS.BORDER_SOFT,
    },
    Card: {
      paddingLG: 12,
      headerHeightSM: 36,
      headerFontSizeSM: 13,
    },
    Tabs: {
      horizontalMargin: '0 0 8px 0',
      horizontalItemPaddingSM: '6px 0',
    },
    Modal: {
      titleFontSize: 15,
    },
    Tag: {
      defaultBg: '#f5f5f5',
    },
  },
};
