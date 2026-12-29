import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import { Pressable } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

import { Icon } from "./Icon";

type IconButtonProps = {
  icon: SFSymbol;
  android?: AndroidSymbol;
  /** Shown beside the icon when given. */
  label?: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
};

/** A graphite button with an icon and, where the meaning is not obvious, a word beside it. */
export function IconButton({ icon, android, label, accessibilityLabel, onPress, disabled, className }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        "min-h-[48px] min-w-[48px] flex-row items-center justify-center gap-stack rounded-control bg-secondary px-3 active:bg-border",
        disabled ? "opacity-40" : "",
        className,
      )}
    >
      <Icon name={icon} android={android} size={22} />
      {label ? (
        <Text numberOfLines={1} className="text-[15px] font-semibold text-foreground">
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}
