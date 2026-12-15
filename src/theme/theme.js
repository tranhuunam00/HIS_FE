import { BRAND_COLORS } from '../constants/brand';

/** Bảng màu trung tính dùng chung cho mọi màn hình (không hard-code trong từng file). */
export const UI_COLORS = {
  PAGE_BG: '#f5f7f5',
  SURFACE: '#ffffff',
  BORDER: '#e8ece8',
  BORDER_SOFT: '#f0f2f0',
  TEXT: '#1f1f1f',
  TEXT_SECONDARY: '#595959',
  TEXT_MUTED: '#8c8c8c',
  INFO: '#1677ff',
  WARNING: '#faad14',
  ERROR: '#ff4d4f',
  SELECTED_BG: '#f0f9eb',
};

export const UI_SPACING = {
  XS: 4,
  SM: 8,
  MD: 12,
};

export const UI_LAYOUT = {
  HEADER_HEIGHT: 48,
  SIDER_WIDTH: 224,
  SIDER_COLLAPSED_WIDTH: 56,
};

/** Theme antd: trắng + xanh lá, mật độ cao (compact) theo skill.md. */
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
    colorBorder: '#d9dfd9',
    colorBorderSecondary: UI_COLORS.BORDER_SOFT,
    colorBgLayout: UI_COLORS.PAGE_BG,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif",
    fontSize: 13,
    fontSizeSM: 12,
    borderRadius: 6,
    borderRadiusSM: 4,
    borderRadiusLG: 8,
    controlHeightSM: 26,
    padding: 12,
    paddingSM: 8,
    paddingXS: 4,
    margin: 12,
    marginSM: 8,
    marginXS: 4,
    boxShadowTertiary: '0 1px 2px rgba(0, 0, 0, 0.04)',
  },
  components: {
    Layout: {
      headerBg: UI_COLORS.SURFACE,
      headerHeight: UI_LAYOUT.HEADER_HEIGHT,
      headerPadding: '0 12px',
      siderBg: UI_COLORS.SURFACE,
      bodyBg: UI_COLORS.PAGE_BG,
    },
    Menu: {
      itemBg: UI_COLORS.SURFACE,
      itemColor: UI_COLORS.TEXT_SECONDARY,
      itemHoverBg: '#f6f8f6',
      itemSelectedBg: UI_COLORS.SELECTED_BG,
      itemSelectedColor: BRAND_COLORS.PRIMARY_DARK,
      itemHeight: 34,
      itemMarginInline: 6,
      itemBorderRadius: 6,
      groupTitleColor: UI_COLORS.TEXT_MUTED,
      groupTitleFontSize: 11,
      activeBarBorderWidth: 0,
    },
    Table: {
      headerBg: '#fafbfa',
      headerColor: UI_COLORS.TEXT_SECONDARY,
      headerSplitColor: 'transparent',
      rowHoverBg: '#f6faf4',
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
