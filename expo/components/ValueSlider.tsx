import { useRef, useState } from "react";
import { View, type GestureResponderEvent, type ViewInstance } from "react-native";

import { useThemeColors } from "@/lib/theme";

type ValueSliderProps = {
  /** 0–1 along the track. */
  value: number;
  onChange: (value: number) => void;
  accessibilityLabel: string;
  /** What a screen reader says for the current value. */
  valueText: string;
  /** Draws a mark at the middle of the track, for a control whose rest position is the centre. */
  centerMark?: boolean;
  /** Fills the track from the centre instead of from the left. */
  fromCenter?: boolean;
};

const THUMB = 28;

/** A horizontal slider drawn by the app, 48 pt tall so it is easy to grab. Drag anywhere on it. */
export function ValueSlider({ value, onChange, accessibilityLabel, valueText, centerMark, fromCenter }: ValueSliderProps) {
  const colors = useThemeColors();
  const track = useRef<ViewInstance>(null);
  const origin = useRef(0);
  const [width, setWidth] = useState(0);
  const usable = Math.max(1, width - THUMB);

  const update = (event: GestureResponderEvent) => {
    const x = event.nativeEvent.pageX - origin.current - THUMB / 2;
    onChange(Math.max(0, Math.min(1, x / usable)));
  };

  const fillLeft = fromCenter ? Math.min(0.5, value) : 0;
  const fillWidth = fromCenter ? Math.abs(value - 0.5) : value;

  return (
    <View
      ref={track}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: valueText }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(event) => {
        const step = event.nativeEvent.actionName === "increment" ? 0.1 : -0.1;
        onChange(Math.max(0, Math.min(1, value + step)));
      }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        const start = event.nativeEvent.pageX;
        track.current?.measureInWindow((x) => {
          origin.current = x;
          onChange(Math.max(0, Math.min(1, (start - x - THUMB / 2) / usable)));
        });
      }}
      onResponderMove={update}
      style={{ flex: 1, minHeight: 48, justifyContent: "center" }}
    >
      <View pointerEvents="none" style={{ height: 6, borderRadius: 3, backgroundColor: colors.secondary, marginHorizontal: THUMB / 2 }}>
        <View
          style={{
            position: "absolute",
            left: `${fillLeft * 100}%`,
            width: `${fillWidth * 100}%`,
            top: 0,
            bottom: 0,
            borderRadius: 3,
            backgroundColor: colors.primary,
          }}
        />
        {centerMark ? (
          <View style={{ position: "absolute", left: "50%", marginLeft: -1, top: -4, width: 2, height: 14, borderRadius: 1, backgroundColor: colors.mutedForeground }} />
        ) : null}
      </View>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: value * usable,
          width: THUMB,
          height: THUMB,
          borderRadius: THUMB / 2,
          backgroundColor: colors.foreground,
          borderWidth: 3,
          borderColor: colors.primary,
        }}
      />
    </View>
  );
}
