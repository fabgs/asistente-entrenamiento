import { DarkTheme, DefaultTheme } from 'expo-router';
import { Appearance, Platform, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import { buildColors, MAP_BRIGHTNESS, resolveMode, type Palette, type ThemeMode } from '@/domain/palette';
import { readThemePreference } from '@/services/themePreference';

/**
 * The mode and the accent chosen in Ajustes → Apariencia (PLAN.md §8), read once as the bundle
 * loads. Changing them restarts the app (`applyTheme`), so every style sheet is built with the new
 * colours and none can keep an old one.
 */
export const theme = readThemePreference();

// What the system draws itself (date and time pickers, the window behind a screen sliding over
// another) follows the chosen mode; with «Sistema», the override goes and the phone's mode is read.
Appearance.setColorScheme(theme.mode === 'system' ? 'auto' : theme.mode);

/** The mode the app runs in: the chosen one, or the phone's when it started (1.6.0). */
export const mode: ThemeMode = resolveMode(theme.mode, Appearance.getColorScheme());
export const isDark = mode === 'dark';

/** Every colour of the app, with what each one means (`src/domain/palette.ts`, PLAN.md §12). */
export const colors: Palette = buildColors({ mode, accent: theme.accent });

/**
 * The share image does not follow the mode: its looks (Mapa, Foto, Oscuro, Sin fondo) are always
 * dark, with the accent chosen.
 */
export const imageColors: Palette = buildColors({ mode: 'dark', accent: theme.accent });

/** MapLibre's `raster-brightness-max` for the map tiles: darkened in the dark mode. */
export const mapBrightness = MAP_BRIGHTNESS[mode];

/** The thumb of a switch: light in both modes (the text colour would be black on the accent in the light one). */
export const switchThumb = { on: isDark ? colors.text : colors.onPrimary, off: isDark ? colors.muted : colors.card };

/** Around a card or a group of rows: only the light mode draws it (PLAN.md §12). */
export const cardOutline: ViewStyle = isDark ? {} : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { xs: 6, sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const weight = { regular: '400', medium: '500', semibold: '600', bold: '700', heavy: '800' } as const;

/**
 * The type scale: no font size outside of it. Weights: 400 text, 500 rows and labels, 600 headings,
 * buttons and units, 700 figures and titles, 800 only figures of 36 or more.
 */
export const type = {
  countdown: { fontSize: 96, lineHeight: 104, fontWeight: '800', letterSpacing: -2 },
  display: { fontSize: 72, lineHeight: 80, fontWeight: '800', letterSpacing: -1.5 },
  heroSm: { fontSize: 56, lineHeight: 64, fontWeight: '800', letterSpacing: -1 },
  numberL: { fontSize: 36, lineHeight: 42, fontWeight: '800', letterSpacing: -0.5 },
  metric: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  metricSm: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.3 },
  headerTitle: { fontSize: 20, lineHeight: 26, fontWeight: '600' },
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  rowTitle: { fontSize: 16, lineHeight: 22, fontWeight: '500' },
  rowValue: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  bodySm: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  control: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  secondary: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  tag: { fontSize: 12, lineHeight: 16, fontWeight: '600' },
  overline: { fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  axis: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
  /** Text of an xl button (Serie hecha, Pausar…). */
  buttonXl: { fontSize: 20, lineHeight: 24, fontWeight: '700' },
} as const satisfies Record<string, TextStyle>;

export type TypeName = keyof typeof type;

/** Map attribution, the one text below the scale (OpenStreetMap asks for it to be legible, not big). */
export const attributionType = { fontSize: 10, lineHeight: 14, fontWeight: '500' } as const satisfies TextStyle;

/** Text of the share image, in pixels of the 1080 × 1920 image (never scaled by the system font size). */
export const shareType = {
  title: { fontSize: 72, lineHeight: 84, fontWeight: '800' },
  date: { fontSize: 34, lineHeight: 42, fontWeight: '500' },
  label: { fontSize: 28, lineHeight: 34, fontWeight: '600', letterSpacing: 3 },
  value: { fontSize: 88, lineHeight: 100, fontWeight: '800' },
  unit: { fontSize: 40, lineHeight: 48, fontWeight: '600' },
  brand: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: 6 },
  attribution: { fontSize: 22, lineHeight: 28, fontWeight: '500' },
  exercise: { fontSize: 36, lineHeight: 44, fontWeight: '600' },
  exerciseDetail: { fontSize: 32, lineHeight: 40, fontWeight: '500' },
} as const satisfies Record<string, TextStyle>;

/** Unit next to a figure of each size: about 40 % of it, never below 12. */
export const unitSize: Partial<Record<TypeName, number>> = {
  countdown: 36,
  display: 28,
  heroSm: 22,
  numberL: 15,
  metric: 12,
  metricSm: 13,
  rowValue: 14,
};

/** Big figures do not grow with the system font size (they would not fit); mid ones only a little. */
export const maxFontScale: Partial<Record<TypeName, number>> = {
  countdown: 1,
  display: 1,
  heroSm: 1,
  numberL: 1.15,
  metric: 1.15,
  metricSm: 1.15,
};

/** Variants drawn in the secondary colour by default. */
export const quietTypes: TypeName[] = ['secondary', 'label', 'caption', 'overline', 'axis'];

const baseNavigationTheme = isDark ? DarkTheme : DefaultTheme;

export const navigationTheme = {
  ...baseNavigationTheme,
  colors: {
    ...baseNavigationTheme.colors,
    primary: colors.primary,
    background: colors.bg,
    card: colors.bg,
    text: colors.text,
    border: colors.border,
  },
};

/**
 * A header in the colour of the screen: Android's, and on iOS that of screens that are not a scroll
 * (maps, photos, the walk) or keep something fixed above theirs (a search field, 1.8.7).
 */
export const solidHeader = { headerStyle: { backgroundColor: colors.bg } } as const;

/**
 * Header of every stack screen and tab, without a shadow. iOS (1.6.1): with no colour of its own,
 * iOS 26 draws its see-through bar and blurs the content that scrolls under it (`Screen` scrolls
 * with `contentInsetAdjustmentBehavior`, so nothing starts hidden); before iOS 26 it takes the
 * colour of the screen from the navigation theme. Android keeps the colour of the screen.
 */
export const headerOptions = {
  ...(Platform.OS === 'ios' ? {} : solidHeader),
  headerShadowVisible: false,
  headerTintColor: colors.text,
  headerTitleStyle: { fontSize: type.headerTitle.fontSize, fontWeight: type.headerTitle.fontWeight },
} as const;
