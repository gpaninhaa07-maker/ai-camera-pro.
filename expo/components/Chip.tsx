import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { cn } from "@/lib/utils";

type ChipProps = {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
  accessibilityLabel?: string;
};

/** Consistent pill selector with a clear selected state and touch feedback. */
export function Chip({ label, detail, selected, onPress, disabled, className, accessibilityLabel }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={accessibilityLabel ?? (detail ? `${label}, ${detail}` : label)}
      disabled={disabled}
      onPress={() => {
        tick();
        onPress();
      }}
      className={cn(
        "min-h-[46px] min-w-[48px] items-center justify-center rounded-full border px-4 py-2",
        selected ? "border-primary bg-primary" : "border-border bg-secondary/75 active:bg-border",
        disabled ? "opacity-40" : "",
        className,
      )}
    >
      <View className="items-center">
        <Text numberOfLines={1} className={cn("text-[14px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>
          {label}
        </Text>
        {detail ? (
          <Text numberOfLines={1} className={cn("text-[12px]", selected ? "text-primary-foreground/80" : "text-muted-foreground")}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
