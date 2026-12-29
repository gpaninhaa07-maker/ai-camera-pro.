import { View } from "react-native";

import { Text } from "@/components/ui/Text";
import { centeredCrop, type PhotoFormat } from "@/lib/camera/formats";
import { useThemeColors } from "@/lib/theme";

type FormatFrameProps = {
  /** Size of the camera preview the frame is drawn over. */
  width: number;
  height: number;
  format: PhotoFormat;
};

const ARM = 26;
const STROKE = 3;

/** The frame of the chosen format over the live preview: what is inside it is what the photo keeps. */
export function FormatFrame({ width, height, format }: FormatFrameProps) {
  const colors = useThemeColors();
  const frame = centeredCrop(width, height, format.width, format.height);
  const shade = "rgba(5, 6, 8, 0.72)";
  const right = width - frame.x - frame.width;
  const bottom = height - frame.y - frame.height;

  const corner = (vertical: "top" | "bottom", horizontal: "left" | "right") => (
    <View
      key={`${vertical}-${horizontal}`}
      style={{
        position: "absolute",
        [vertical]: 0,
        [horizontal]: 0,
        width: ARM,
        height: ARM,
        borderColor: colors.primary,
        [vertical === "top" ? "borderTopWidth" : "borderBottomWidth"]: STROKE,
        [horizontal === "left" ? "borderLeftWidth" : "borderRightWidth"]: STROKE,
      }}
    />
  );

  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width, height }}>
      {frame.y > 0.5 ? <View style={{ position: "absolute", left: 0, top: 0, width, height: frame.y, backgroundColor: shade }} /> : null}
      {bottom > 0.5 ? <View style={{ position: "absolute", left: 0, bottom: 0, width, height: bottom, backgroundColor: shade }} /> : null}
      {frame.x > 0.5 ? (
        <View style={{ position: "absolute", left: 0, top: frame.y, width: frame.x, height: frame.height, backgroundColor: shade }} />
      ) : null}
      {right > 0.5 ? (
        <View style={{ position: "absolute", right: 0, top: frame.y, width: right, height: frame.height, backgroundColor: shade }} />
      ) : null}
      <View style={{ position: "absolute", left: frame.x, top: frame.y, width: frame.width, height: frame.height }}>
        {corner("top", "left")}
        {corner("top", "right")}
        {corner("bottom", "left")}
        {corner("bottom", "right")}
        <View style={{ position: "absolute", left: 10, top: 10, borderRadius: 8, backgroundColor: "rgba(5, 6, 8, 0.7)", paddingHorizontal: 8, paddingVertical: 4 }}>
          <Text className="text-[13px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {format.label} {format.ratioLabel} · {format.width} × {format.height}
          </Text>
        </View>
      </View>
    </View>
  );
}
