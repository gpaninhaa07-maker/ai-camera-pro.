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
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [cameraError, setCameraError] = useState(false);
  const [area, setArea] = useState({ width: 0, height: 0 });

  const format = getFormat(formatId);
  const granted = permission?.granted === true;

  // The preview shows the sensor's whole 3:4 picture; the frame marks the part the format keeps.
  const preview = useMemo(() => {
    const width = Math.min(area.width, Math.floor((area.height * 3) / 4), 640);
    return { width, height: Math.floor((width * 4) / 3) };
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
      <View className="flex-row items-center gap-stack px-margin py-stack">
        <IconButton
          icon="bolt"
          android={FLASH_ICON[flash]}
          label={FLASH_SHORT[flash]}
          accessibilityLabel={`${FLASH_LABEL[flash]}. Toque para mudar.`}
          disabled={facing === "front"}
          onPress={() => {
            tick();
            setFlash(nextIn(FLASH_ORDER, flash));
          }}
        />
        <IconButton
          icon="timer"
          label={timer === 0 ? "Sem espera" : `${timer} s`}
          accessibilityLabel={timer === 0 ? "Temporizador desligado. Toque para mudar." : `Temporizador de ${timer} segundos. Toque para mudar.`}
          onPress={() => {
            tick();
            setTimer(nextIn(TIMER_ORDER, timer));
          }}
        />
        <View className="flex-1" />
        <IconButton icon="info.circle" accessibilityLabel="Recursos do aplicativo" onPress={() => router.push("/about")} />
      </View>

      <View className="flex-1 items-center justify-center" onLayout={(event) => setArea(event.nativeEvent.layout)}>
        {preview.width > 0 ? (
          <View style={{ width: preview.width, height: preview.height, borderRadius: 16, overflow: "hidden", backgroundColor: colors.card }}>
            {granted ? (
              <GestureDetector gesture={pinch}>
                <View style={{ width: preview.width, height: preview.height }}>
                  <CameraView
                    ref={camera}
                    style={{ width: preview.width, height: preview.height }}
                    facing={facing}
                    flash={facing === "front" ? "off" : flash}
                    zoom={zoom}
                    autofocus="on"
                    ratio="4:3"
                    pictureSize={pictureSize}
                    mode="picture"
                    active={focused}
                    onCameraReady={() => {
                      setCameraReady(true);
                      setCameraError(false);
                      // Use the largest supported output within a conservative 16 MP
                      // working budget, keeping full-resolution capture practical on mid-range phones.
                      void camera.current?.getAvailablePictureSizesAsync().then((sizes) => {
                        const parsed = sizes
                          .map((value) => {
                            const match = /^(\d+)x(\d+)$/.exec(value);
                            return match ? { value, pixels: Number(match[1]) * Number(match[2]) } : null;
                          })
                          .filter((entry): entry is { value: string; pixels: number } => entry !== null)
                          .sort((a, b) => a.pixels - b.pixels);
                        const withinBudget = parsed.filter((entry) => entry.pixels <= 16_000_000);
                        const chosen = withinBudget[withinBudget.length - 1] ?? parsed[parsed.length - 1];
                        if (chosen) setPictureSize(chosen.value);
                      }).catch(() => setPictureSize(undefined));
                    }}
                    onMountError={() => setCameraError(true)}
                  />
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

            {granted && !cameraError ? <FormatFrame width={preview.width} height={preview.height} format={format} /> : null}

            {granted && cameraError ? (
              <View className="absolute inset-0 items-center justify-center gap-item bg-card px-margin">
                <Icon name="exclamationmark.triangle" size={36} color={colors.mutedForeground} />
                <Text className="text-center text-[17px] font-semibold text-foreground">A câmera não abriu</Text>
                <Text className="text-center text-[15px] leading-[21px] text-muted-foreground">
                  Feche outros aplicativos que usam a câmera e tente de novo. Você também pode melhorar uma foto da galeria.
                </Text>
                <Chip label="Abrir a galeria" selected onPress={() => router.push("/gallery")} />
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

      <View className="gap-stack pt-stack">
        <View className="flex-row items-center gap-stack px-margin">
          <Chip
            label="Zoom"
            detail={`${Math.round(zoom * 100)}%`}
            accessibilityLabel={`Ajustar zoom, ${Math.round(zoom * 100)} por cento`}
            selected={adjust === "zoom"}
            onPress={() => setAdjust("zoom")}
          />
          <Chip
            label="Exposição"
            detail={formatEv(ev)}
            accessibilityLabel={`Ajustar exposição, ${formatEv(ev)}`}
            selected={adjust === "exposure"}
            onPress={() => setAdjust("exposure")}
          />
          {adjust === "zoom" ? (
            <ValueSlider value={zoom} onChange={setZoom} accessibilityLabel="Zoom" valueText={`${Math.round(zoom * 100)} por cento`} />
          ) : (
            <ValueSlider
              value={evValue}
              onChange={(value) => setEv(snapEv(EV_MIN + value * (EV_MAX - EV_MIN)))}
              accessibilityLabel="Exposição"
              valueText={formatEv(ev)}
              centerMark
              fromCenter
            />
          )}
        </View>

        <View className="gap-inline">
          <Text className="px-margin text-[13px] font-semibold tracking-wide text-muted-foreground">FORMATO DA FOTO</Text>
          <View className="flex-row gap-stack px-margin">
            {FORMATS.map((entry) => (
              <Chip
                key={entry.id}
                className="flex-1 px-1"
                label={entry.id === "feed" ? "Feed" : entry.label}
                detail={entry.ratioLabel}
                accessibilityLabel={`${entry.label}, ${entry.ratioLabel}, ${entry.width} por ${entry.height}`}
                selected={entry.id === formatId}
                disabled={busy}
                onPress={() => setFormatId(entry.id)}
              />
            ))}
          </View>
        </View>

        <View className="gap-inline">
          <Text numberOfLines={1} className="px-margin text-[13px] font-semibold tracking-wide text-muted-foreground">
            MODO DE QUALIDADE · <Text className="text-[13px] font-semibold text-foreground">{getMode(mode).label}</Text>
          </Text>
          <ModePicker mode={mode} onMode={setMode} upscale={upscale} onUpscale={setUpscale} disabled={busy} />
        </View>

        <View className="flex-row items-center justify-between px-group pt-inline">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={last ? "Abrir a galeria" : "Abrir a galeria, ainda sem fotos"}
            onPress={() => router.push("/gallery")}
            className="h-[60px] w-[60px] items-center justify-center overflow-hidden rounded-control bg-secondary active:opacity-70"
            style={{ borderWidth: 2, borderColor: colors.border }}
          >
            {last ? (
              <Image source={{ uri: (last.enhanced ?? last.original).thumbUri }} style={{ width: 60, height: 60 }} contentFit="cover" transition={150} />
            ) : (
              <Icon name="photo.on.rectangle" size={26} />
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={countdown !== null ? "Cancelar o temporizador" : "Tirar foto"}
            accessibilityState={{ disabled: !canShoot }}
            disabled={!canShoot}
            onPress={onShutter}
            className="h-[84px] w-[84px] items-center justify-center rounded-full active:opacity-70"
            style={{ borderWidth: 4, borderColor: canShoot ? colors.foreground : colors.border }}
          >
            {countdown !== null ? (
              <View style={{ width: 30, height: 30, borderRadius: 6, backgroundColor: colors.destructive }} />
            ) : (
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: canShoot ? colors.primary : colors.secondary, borderWidth: 2, borderColor: colors.background }} />
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={facing === "back" ? "Mudar para a câmera frontal" : "Mudar para a câmera traseira"}
            disabled={busy}
            onPress={() => {
              tick();
              setCameraReady(false);
              setPictureSize(undefined);
              setZoom(0);
              setFacing(facing === "back" ? "front" : "back");
            }}
            className="h-[60px] w-[60px] items-center justify-center rounded-full bg-secondary active:bg-border"
          >
            <Icon name="arrow.triangle.2.circlepath" android="cameraswitch" size={28} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
