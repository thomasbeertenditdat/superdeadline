import { Platform } from "react-native";

export const Colors = {
  primary: "#1079FC",
  primaryDark: "#0E67DD",
  primaryLight: "#0A96F8",
  
  indigo: "#5A5CEE",
  violet: "#A855F7",
  violetDark: "#5C13A0",
  lavender: "#9F5FF0",
  cyan: "#00FFFF",
  cyanDark: "#00B1FF",
  magenta: "#DC6DDB",
  
  overdueRed: "#EF4444",
  dueSoonOrange: "#F59E0B",
  laterGrey: "#667085",
  successGreen: "#10B981",
  
  light: {
    text: "#2B2F38",
    textInk: "#09090C",
    textSecondary: "#667085",
    textSubtle: "#98A2B3",
    buttonText: "#FFFFFF",
    tabIconDefault: "#667085",
    tabIconSelected: "#1079FC",
    link: "#1079FC",
    backgroundRoot: "#F4F5F8",
    backgroundDefault: "#FFFFFF",
    backgroundSecondary: "#EFF2F7",
    backgroundTertiary: "#E7ECF5",
    border: "#E5E6EA",
    borderSubtle: "rgba(9,9,12,0.08)",
    surface: "#FFFFFF",
    surfaceSecondary: "#EFF2F7",
    inputBackground: "#EFF2F7",
  },
  dark: {
    text: "rgba(255,255,255,0.92)",
    textInk: "#FFFFFF",
    textSecondary: "rgba(255,255,255,0.70)",
    textSubtle: "rgba(255,255,255,0.50)",
    buttonText: "#FFFFFF",
    tabIconDefault: "rgba(255,255,255,0.50)",
    tabIconSelected: "#1079FC",
    link: "#1079FC",
    backgroundRoot: "#07060B",
    backgroundDefault: "#0B0B12",
    backgroundSecondary: "#121124",
    backgroundTertiary: "#1A1A2E",
    border: "rgba(255,255,255,0.10)",
    borderSubtle: "rgba(255,255,255,0.06)",
    surface: "#0B0B12",
    surfaceSecondary: "#121124",
    inputBackground: "#121124",
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  "2xl": 32,
  "3xl": 40,
  "4xl": 48,
  "5xl": 64,
  inputHeight: 44,
  buttonHeight: 44,
};

export const BorderRadius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 40,
  command: 48,
  full: 9999,
};

export const Typography = {
  displayL: {
    fontSize: 44,
    fontWeight: "700" as const,
  },
  h1: {
    fontSize: 36,
    fontWeight: "700" as const,
  },
  h2: {
    fontSize: 28,
    fontWeight: "700" as const,
  },
  h3: {
    fontSize: 22,
    fontWeight: "600" as const,
  },
  bodyL: {
    fontSize: 18,
    fontWeight: "400" as const,
  },
  body: {
    fontSize: 16,
    fontWeight: "400" as const,
  },
  caption: {
    fontSize: 14,
    fontWeight: "400" as const,
  },
  small: {
    fontSize: 12,
    fontWeight: "500" as const,
  },
  button: {
    fontSize: 16,
    fontWeight: "600" as const,
  },
  uiLabel: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: "system-ui",
    serif: "ui-serif",
    rounded: "ui-rounded",
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
