import { CameraView, useCameraPermissions } from "expo-camera";
import { Image } from "expo-image";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FormatFrame } from "@/components/camera/FormatFrame";
import { ModePicker } from "@/components/camera/ModePicker";
import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ValueSlider } from "@/components/ValueSlider";
import { FORMATS, getFormat, type FormatId } from "@/lib/camera/formats";
import {
  EV_MAX,
  EV_MIN,
  FLASH_LABEL,
  FLASH_ORDER,
  FLASH_SHORT,
  formatEv,
  nextIn,
  snapEv,
  TIMER_ORDER,
  type FlashSetting,
  type TimerSetting,
} from "@/lib/camera/settings";
import { removeFile } from "@/lib/gallery/files";
import { addOriginal, useGallery } from "@/lib/gallery/store";
import { impact, tick } from "@/lib/haptics";
import { failureMessage, ProcessingError } from "@/lib/processing/engine";
import { getMode, type ModeId, type UpscaleFactor } from "@/lib/processing/modes";
import { useThemeColors } from "@/lib/theme";

type Adjust = "zoom" | "exposure";

const FLASH_ICON = { auto: "flash_auto", on: "flash_on", off: "flash_off" } as const;

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  const focused = useIsFocused();
  const window = useWindowDimensions();
  const { items } = useGallery();
  const [permission, requestPermission] = useCameraPermissions();

  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [flash, setFlash] = useState<FlashSetting>("auto");
  const [timer, setTimer] = useState<TimerSetting>(0);
  const [zoom, setZoom] = useState(0);
  const [ev, setEv] = useState(0);
  const [adjust, setAdjust] = useState<Adjust>("zoom");
  const [formatId, setFormatId] = useState<FormatId>("stories");
  const [mode, setMode] = useState<ModeId>("super");
  const [upscale, setUpscale] = useState<UpscaleFactor>(2);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraErrorMessage, setCameraErrorMessage] = useState("");
  const [cameraSession, setCameraSession] = useState(0);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const format = getFormat(formatId);
  const granted = permission?.granted === true;

  useEffect(() => {
    if (focused) {
      setCameraReady(false);
      setCameraError(false);
      setCameraErrorMessage("");
      setCameraSession((value) => value + 1);
    }
  }, [focused]);

  // The preview shows the sensor's whole 3:4 picture; the frame marks the part the format keeps.
  const preview = useMemo(() => {
    return { width: area.width, height: area.height };
  }, [area]);

  const capture = useCallback(async () => {
    if (!camera.current || saving) return;
    setSaving(true);
    let uri: string;
    try {
      const picture = await camera.current.takePictureAsync({ quality: 1, shutterSound: true });
      uri = picture.uri;
    } catch (error) {
      console.warn("[camera] capture failed", error);
      toast.show({ message: "A câmera não entregou a foto. Tente de novo." });
      setSaving(false);
      return;
    }
    try {
      impact();
      const item = await addOriginal(uri, format, "camera", ev);
      if (uri.startsWith("file:")) removeFile(uri);
      router.push({ pathname: "/photo/[id]", params: { id: item.id, mode, scale: String(upscale), auto: "1" } });
    } catch (error) {
      console.warn("[camera] storing the original failed", error);
      toast.show({ message: error instanceof ProcessingError ? failureMessage(error) : "Não foi possível guardar a foto. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }, [saving, format, ev, mode, upscale, router, toast]);

  // Timer: counts down once a second, then captures. Pressing the shutter again cancels it.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      capture();
      return;
    }
    const handle = setTimeout(() => {
      tick();
      setCountdown((value) => (value === null ? null : value - 1));
    }, 1000);
    return () => clearTimeout(handle);
  }, [countdown, capture]);

  const onShutter = () => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    if (timer > 0) setCountdown(timer);
    else capture();
  };

  const zoomStart = useRef(0);
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .runOnJS(true)
        .onStart(() => {
          zoomStart.current = zoom;
        })
        .onUpdate((event) => {
          setZoom(Math.max(0, Math.min(1, zoomStart.current + (event.scale - 1) * 0.35)));
        }),
    [zoom],
  );

  const last = items[0];
  const busy = saving || countdown !== null;
  const canShoot = granted && cameraReady && !cameraError && !saving;
  const evValue = (ev - EV_MIN) / (EV_MAX - EV_MIN);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 8 }}>
      <View className="items-center py-2"><Text className="text-[15px] font-extrabold tracking-[2px] text-foreground">AI CAMERA PRO</Text></View>

      <View className="flex-1 items-center justify-center">
          <Text className="text-[15px] font-extrabold tracking-[2px] text-foreground">AI CAMERA</Text>
          <Text className="text-[10px] font-bold tracking-[3px] text-primary">PRO STUDIO</Text>
        </View>
        <IconButton icon="info.circle" accessibilityLabel="Recursos do aplicativo" onPress={() => router.push("/about")} />
      </View>

      <View className="flex-1 items-center justify-center" onLayout={(event) => setArea(event.nativeEvent.layout)}>
        {preview.width > 0 ? (
          <View style={{ width: preview.width, height: preview.height, borderRadius: 0, overflow: "hidden", backgroundColor: colors.card }}>
            {granted ? (
              <GestureDetector gesture={pinch}>
                <View style={{ width: preview.width, height: preview.height }}>
                  {focused ? <CameraView
                    key={facing + "-" + cameraSession}
                    ref={camera}
                    style={{ width: preview.width, height: preview.height }}
                    facing={facing}
                    flash="off"
                    zoom={zoom}
                    mode="picture"
                    onCameraReady={() => {
                      setCameraReady(true);
                      setCameraError(false);
                      setCameraErrorMessage("");
                    }}
                    onMountError={(event) => {
                      console.warn("[camera] preview mount failed:", event.message);
                      setCameraReady(false);
                      setCameraErrorMessage(event.message || "Não foi possível iniciar a câmera.");
                      setCameraError(true);
                    }}
                  /> : null}
                  {/* An approximation of the exposure setting; the exact change is made to the photo's pixels. */}
                  {ev !== 0 ? (
                    <View
                      pointerEvents="none"
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: preview.width,
                        height: preview.height,
                        backgroundColor: ev > 0 ? `rgba(255, 255, 255, ${(ev * 0.14).toFixed(3)})` : `rgba(0, 0, 0, ${(-ev * 0.24).toFixed(3)})`,
                      }}
                    />
                  ) : null}
                </View>
              </GestureDetector>
            ) : null}


            {granted && cameraError ? (
              <View className="absolute inset-0 items-center justify-center gap-item bg-card px-margin">
                <Icon name="exclamationmark.triangle" size={36} color={colors.mutedForeground} />
                <Text className="text-center text-[17px] font-semibold text-foreground">A câmera não abriu</Text>
                <Text className="text-center text-[15px] leading-[21px] text-muted-foreground">
                  {cameraErrorMessage || "Não foi possível iniciar a câmera."} Feche outros aplicativos que usam a câmera e tente de novo.
                </Text>
                <Chip label="Tentar abrir novamente" selected onPress={() => {
                  setCameraError(false);
                  setCameraErrorMessage("");
                  setCameraReady(false);
                  setCameraSession((value) => value + 1);
                }} />
                <Chip label="Abrir a galeria" onPress={() => router.push("/gallery")} />
              </View>
            ) : null}

            {!granted ? (
              <View className="absolute inset-0 items-center justify-center gap-item bg-card px-margin">
                <Icon name="camera" size={40} color={colors.primary} />
                <Text accessibilityRole="header" className="text-center text-[22px] font-bold text-foreground">
                  Permita o uso da câmera
                </Text>
                <Text className="text-center text-[17px] leading-[24px] text-muted-foreground">
                  O AI Camera Pro usa a câmera só para tirar suas fotos. Elas ficam guardadas no seu aparelho.
                </Text>
                {permission && !permission.granted && !permission.canAskAgain ? (
                  <Chip label="Abrir os ajustes do Android" selected onPress={() => Linking.openSettings().catch(() => {})} />
                ) : (
                  <Chip label="Continuar" selected disabled={!permission} onPress={() => requestPermission()} />
                )}
                <Pressable accessibilityRole="button" onPress={() => router.push("/gallery")} className="min-h-[44px] justify-center px-inset active:opacity-70">
                  <Text className="text-[15px] font-semibold text-foreground underline">Melhorar uma foto da galeria</Text>
                </Pressable>
              </View>
            ) : null}

            {countdown !== null ? (
              <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
                <Text className="text-foreground" style={{ fontSize: 120, lineHeight: 144, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
                  {countdown}
                </Text>
              </View>
            ) : null}

            {saving ? (
              <View className="absolute inset-0 items-center justify-center gap-item bg-black/60" accessibilityLiveRegion="polite">
                <ActivityIndicator size="large" color={colors.foreground} />
                <Text className="text-[17px] font-semibold text-foreground">Guardando a foto original…</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <View className="items-center justify-center py-5">
        <Pressable accessibilityRole="button" accessibilityLabel="Tirar foto" accessibilityState={{ disabled: !canShoot }} disabled={!canShoot} onPress={onShutter} className="h-[88px] w-[88px] items-center justify-center rounded-full active:opacity-70" style={{ borderWidth: 4, borderColor: canShoot ? colors.foreground : colors.border }}>
          <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: canShoot ? colors.primary : colors.secondary, borderWidth: 2, borderColor: colors.background }} />
        </Pressable>
        <Text className="mt-2 text-[13px] font-semibold text-muted-foreground">Toque para fotografar</Text>
      </View>
      </View>
    </View>
  );
}
