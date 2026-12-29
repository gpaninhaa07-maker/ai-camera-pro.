import { useEffect, useRef } from "react";
import { ScrollView, View, type ScrollViewInstance } from "react-native";

import { Chip } from "@/components/Chip";
import { MODES, type ModeId, type UpscaleFactor } from "@/lib/processing/modes";

type ModePickerProps = {
  mode: ModeId;
  onMode: (mode: ModeId) => void;
  upscale: UpscaleFactor;
  onUpscale: (factor: UpscaleFactor) => void;
  disabled?: boolean;
};

/** The seven quality modes in one row; choosing Foto esticada shows the 2x and 4x choices beside it. */
export function ModePicker({ mode, onMode, upscale, onUpscale, disabled }: ModePickerProps) {
  const scroll = useRef<ScrollViewInstance>(null);
  const stretching = mode === "esticada";

  const offsets = useRef<Partial<Record<ModeId, number>>>({});
  const first = useRef(true);

  // The chosen mode is always in view: at the start, and when choosing Foto esticada reveals 2x and 4x.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (stretching) scroll.current?.scrollToEnd({ animated: !first.current });
      else scroll.current?.scrollTo({ x: Math.max(0, (offsets.current[mode] ?? 0) - 72), animated: !first.current });
      first.current = false;
    }, 80);
    return () => clearTimeout(timer);
  }, [mode, stretching]);

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="gap-stack px-margin"
      accessibilityRole="tablist"
    >
      {MODES.map((entry) => (
        <View
          key={entry.id}
          onLayout={(event) => {
            offsets.current[entry.id] = event.nativeEvent.layout.x;
          }}
        >
          <Chip label={entry.short} accessibilityLabel={entry.label} selected={entry.id === mode} disabled={disabled} onPress={() => onMode(entry.id)} />
        </View>
      ))}
      {stretching ? (
        <>
          <Chip label="2x" accessibilityLabel="Ampliar 2 vezes" selected={upscale === 2} disabled={disabled} onPress={() => onUpscale(2)} />
          <Chip label="4x" accessibilityLabel="Ampliar 4 vezes" selected={upscale === 4} disabled={disabled} onPress={() => onUpscale(4)} />
        </>
      ) : null}
    </ScrollView>
  );
}
