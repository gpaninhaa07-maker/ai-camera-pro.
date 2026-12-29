import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;
export const hairline = StyleSheet.hairlineWidth;

// Shared graphite + violet palette. Keep in sync with global.css.
export const palette = {
  light: {
    background: "#080B12",
    foreground: "#F4F5FA",
    card: "#121827",
    cardForeground: "#F4F5FA",
    primary: "#8B7CFF",
    primaryForeground: "#FFFFFF",
    secondary: "#1B2333",
    secondaryForeground: "#F4F5FA",
    muted: "#1B2333",
    mutedForeground: "#A5AEC0",
    destructive: "#FF6B7A",
    destructiveForeground: "#080B12",
    border: "#2A3449",
    input: "#1B2333",
  },
  dark: {
    background: "#080B12",
    foreground: "#F4F5FA",
    card: "#121827",
    cardForeground: "#F4F5FA",
    primary: "#8B7CFF",
    primaryForeground: "#FFFFFF",
    secondary: "#1B2333",
    secondaryForeground: "#F4F5FA",
    muted: "#1B2333",
    mutedForeground: "#A5AEC0",
    destructive: "#FF6B7A",
    destructiveForeground: "#080B12",
    border: "#2A3449",
    input: "#1B2333",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
