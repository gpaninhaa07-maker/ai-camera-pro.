import { Image } from "expo-image";
import { useRef, useState } from "react";
import { View, type GestureResponderEvent, type ViewInstance } from "react-native";

import { Text } from "@/components/ui/Text";
import { fitBox } from "@/components/photo/fit";
import { useThemeColors } from "@/lib/theme";

export type CompareMode = "compare" | "original" | "result";

type CompareViewProps = {
  originalUri: string;
  /** Null while the photo has no processed result: only the original is shown. */
  resultUri: string | null;
  /** Proportions of the photo. */
  aspect: number;
  mode: CompareMode;
};

const HANDLE = 48;

/** Before and after in one frame: the original on the left of the divider, the result on the right. Drag to compare. */
export function CompareView({ originalUri, resultUri, aspect, mode }: CompareViewProps) {
  const colors = useThemeColors();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [split, setSplit] = useState(0.5);
  const box = useRef<ViewInstance>(null);
  const origin = useRef(0);
  const fitted = fitBox(area.width, area.height, aspect);
  const comparing = mode === "compare" && resultUri !== null;
  const showResult = resultUri !== null && mode !== "original";

  const move = (event: GestureResponderEvent) => {
    setSplit(Math.max(0, Math.min(1, (event.nativeEvent.pageX - origin.current) / Math.max(1, fitted.width))));
  };

  const label = (text: string, side: "left" | "right") => (
    <View pointerEvents="none" style={{ position: "absolute", top: 10, [side]: 10, borderRadius: 8, backgroundColor: "rgba(5, 6, 8, 0.72)", paddingHorizontal: 10, paddingVertical: 5 }}>
      <Text className="text-[13px] font-semibold text-foreground">{text}</Text>
    </View>
  );

  return (
    <View className="flex-1 items-center justify-center" onLayout={(event) => setArea(event.nativeEvent.layout)}>
      {fitted.width > 0 ? (
        <View
          ref={box}
          accessible
          accessibilityRole={comparing ? "adjustable" : "image"}
          accessibilityLabel={comparing ? "Comparar antes e depois" : showResult ? "Foto melhorada" : "Foto original"}
          accessibilityValue={comparing ? { text: `${Math.round(split * 100)}% original` } : undefined}
          accessibilityActions={comparing ? [{ name: "increment" }, { name: "decrement" }] : undefined}
          onAccessibilityAction={(event) => setSplit((value) => Math.max(0, Math.min(1, value + (event.nativeEvent.actionName === "increment" ? 0.1 : -0.1))))}
          onStartShouldSetResponder={() => comparing}
          onMoveShouldSetResponder={() => comparing}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(event) => {
            const start = event.nativeEvent.pageX;
            box.current?.measureInWindow((x) => {
              origin.current = x;
              setSplit(Math.max(0, Math.min(1, (start - x) / Math.max(1, fitted.width))));
            });
          }}
          onResponderMove={move}
          style={{ width: fitted.width, height: fitted.height, overflow: "hidden", borderRadius: 12, backgroundColor: colors.card }}
        >
          <Image
            source={{ uri: showResult && resultUri ? resultUri : originalUri }}
            style={{ width: fitted.width, height: fitted.height }}
            contentFit="fill"
            transition={150}
          />
          {comparing ? (
            <>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: fitted.width * split, height: fitted.height, overflow: "hidden" }}>
                <Image source={{ uri: originalUri }} style={{ width: fitted.width, height: fitted.height }} contentFit="fill" />
              </View>
              {split > 0.22 ? label("Original", "left") : null}
              {split < 0.78 ? label("Resultado", "right") : null}
              <View pointerEvents="none" style={{ position: "absolute", left: fitted.width * split - 1, top: 0, width: 2, height: fitted.height, backgroundColor: colors.foreground }} />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: fitted.width * split - HANDLE / 2,
                  top: fitted.height / 2 - HANDLE / 2,
                  width: HANDLE,
                  height: HANDLE,
                  borderRadius: HANDLE / 2,
                  backgroundColor: colors.primary,
                  borderWidth: 2,
                  borderColor: colors.foreground,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                {/* The viewfinder brackets, turned to point both ways. */}
                <View style={{ width: 9, height: 9, borderLeftWidth: 3, borderBottomWidth: 3, borderColor: colors.primaryForeground, transform: [{ rotate: "45deg" }] }} />
                <View style={{ width: 9, height: 9, borderRightWidth: 3, borderTopWidth: 3, borderColor: colors.primaryForeground, transform: [{ rotate: "45deg" }] }} />
              </View>
            </>
          ) : (
            label(showResult ? "Resultado" : "Original", "left")
          )}
        </View>
      ) : null}
    </View>
  );
}
