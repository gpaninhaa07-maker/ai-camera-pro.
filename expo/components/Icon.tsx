import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import type { ColorValue } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type IconProps = {
  /** SF Symbol name; drawn on Android and the web through its Material twin. */
  name: SFSymbol;
  /** Material Symbol to use when the built-in table has no twin for `name`. */
  android?: AndroidSymbol;
  size?: number;
  color?: ColorValue;
};

export function Icon({ name, android, size = 24, color }: IconProps) {
  const colors = useThemeColors();
  return <SymbolView {...symbolProps(name, { android })} size={size} tintColor={color ?? colors.foreground} />;
}
