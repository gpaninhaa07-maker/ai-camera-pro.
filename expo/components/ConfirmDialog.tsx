import { Modal, Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

export type ConfirmAction = { label: string; destructive?: boolean; onPress: () => void };

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  actions: ConfirmAction[];
  cancelLabel?: string;
  onCancel: () => void;
};

/** Asks before something that cannot be undone. Cancel is always the last, quiet choice. */
export function ConfirmDialog({ visible, title, message, actions, cancelLabel = "Cancelar", onCancel }: ConfirmDialogProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View className="flex-1 items-center justify-center bg-black/70 px-margin">
        <View accessibilityViewIsModal className="w-full max-w-[420px] rounded-card bg-card p-margin">
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
            {title}
          </Text>
          <Text className="mt-stack text-[17px] leading-[24px] text-muted-foreground">{message}</Text>
          <View className="mt-margin gap-stack">
            {actions.map((action) => (
              <Pressable
                key={action.label}
                accessibilityRole="button"
                onPress={action.onPress}
                className={cn(
                  "min-h-[52px] items-center justify-center rounded-control px-inset",
                  action.destructive ? "bg-destructive active:opacity-80" : "bg-primary active:opacity-80",
                )}
              >
                <Text className={cn("text-[17px] font-semibold", action.destructive ? "text-destructive-foreground" : "text-primary-foreground")}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={onCancel} className="min-h-[52px] items-center justify-center rounded-control bg-secondary px-inset active:bg-border">
              <Text className="text-[17px] font-semibold text-foreground">{cancelLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
