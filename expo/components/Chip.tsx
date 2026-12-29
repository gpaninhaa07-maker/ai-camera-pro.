import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { cn } from "@/lib/utils";

type ChipProps = {
  label: string;
  /** A second, quieter line, such as the proportion of a format. */
  detail?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  className?: string;
  accessibilityLabel?: string;
};

/** A large choice button: one of a few options, the selected one filled in the app's blue. */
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
        "min-h-[48px] min-w-[48px] items-center justify-center rounded-control px-3 py-1",
        selected ? "bg-primary" : "bg-secondary active:bg-border",
        disabled ? "opacity-40" : "",
        className,
      )}
    >
      <View className="items-center">
        <Text numberOfLines={1} className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")}>
          {label}
        </Text>
        {detail ? (
          <Text numberOfLines={1} className={cn("text-[13px]", selected ? "text-primary-foreground" : "text-muted-foreground")}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
