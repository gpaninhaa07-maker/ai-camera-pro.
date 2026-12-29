import { ActivityIndicator, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { useThemeColors } from "@/lib/theme";

type ProcessingPanelProps = {
  /** What is being done right now, in the person's words. */
  stage: string;
  /** 0–1 of the stages done. */
  progress: number;
  onCancel: () => void;
  cancelling: boolean;
};

/** Progress of a photo being improved, with a way to stop it. */
export function ProcessingPanel({ stage, progress, onCancel, cancelling }: ProcessingPanelProps) {
  const colors = useThemeColors();
  const percent = Math.round(progress * 100);
  return (
    <View className="gap-item rounded-card bg-card p-inset" accessibilityLiveRegion="polite">
      <View className="flex-row items-center gap-item">
        <ActivityIndicator color={colors.primary} />
        <Text className="flex-1 text-[17px] font-semibold text-foreground">{cancelling ? "Cancelando…" : `${stage}…`}</Text>
        <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {percent}%
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={{ height: 8, borderRadius: 4, backgroundColor: colors.secondary, overflow: "hidden" }}
      >
        <View style={{ width: `${Math.max(4, percent)}%`, height: 8, borderRadius: 4, backgroundColor: colors.primary }} />
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={cancelling}
        onPress={onCancel}
        className="min-h-[48px] items-center justify-center rounded-control bg-secondary active:bg-border"
      >
        <Text className="text-[17px] font-semibold text-foreground">Cancelar</Text>
      </Pressable>
    </View>
  );
}
