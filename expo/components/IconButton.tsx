import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import { Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

import { Icon } from "./Icon";

type IconButtonProps = {
  icon: SFSymbol;
  android?: AndroidSymbol;
  label?: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
};

/** Compact graphite control with a subtle outline and clear pressed feedback. */
export function IconButton({ icon, android, label, accessibilityLabel, onPress, disabled, className }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[46px] min-w-[46px] flex-row items-center justify-center gap-stack rounded-full border border-border bg-secondary/90 px-3 active:opacity-70",
        disabled ? "opacity-40" : "",
        className,
      )}
    >
      <Icon name={icon} android={android} size={21} />
      {label ? (
        <Text numberOfLines={1} className="text-[14px] font-semibold text-foreground">
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}
