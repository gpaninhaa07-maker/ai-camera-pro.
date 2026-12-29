import { CameraView, useCameraPermissions } from "expo-camera";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getFormat } from "@/lib/camera/formats";
import { removeFile } from "@/lib/gallery/files";
import { addOriginal } from "@/lib/gallery/store";
import { impact } from "@/lib/haptics";
import { failureMessage, ProcessingError } from "@/lib/processing/engine";
import { useThemeColors } from "@/lib/theme";

export default function CameraScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  const focused = useIsFocused();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [zoom, setZoom] = useState(0);
  const [facing, setFacing] = useState<"back" | "front">("back");
  const [pictureSize, setPictureSize] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [cameraErrorMessage, setCameraErrorMessage] = useState("");
  const [cameraSession, setCameraSession] = useState(0);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const granted = permission?.granted === true;

  useEffect(() => {
    if (focused) {
      setCameraReady(false);
      setCameraError(false);
      setCameraErrorMessage("");
      setCameraSession((value) => value + 1);
      return;
    }

    // Release the native camera as soon as this screen loses focus.
    setCameraReady(false);
    camera.current?.pausePreview().catch(() => {});
  }, [focused]);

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
      const item = await addOriginal(uri, getFormat("stories"), "camera", 0);
      if (uri.startsWith("file:")) removeFile(uri);
      router.push({ pathname: "/photo/[id]", params: { id: item.id, mode: "super", scale: "2", auto: "1" } });
    } catch (error) {
      console.warn("[camera] storing the original failed", error);
      toast.show({ message: error instanceof ProcessingError ? failureMessage(error) : "Não foi possível guardar a foto. Tente de novo." });
    } finally {
      setSaving(false);
    }
  }, [saving, router, toast]);

  const zoomStart = useRef(0);
  const pinch = useMemo(
    () => Gesture.Pinch().runOnJS(true)
      .onStart(() => { zoomStart.current = zoom; })
      .onUpdate((event) => setZoom(Math.max(0, Math.min(1, zoomStart.current + (event.scale - 1) * 0.35)))),
    [zoom],
  );

  const canShoot = granted && cameraReady && !cameraError && !saving;

  return (
    <View className="flex-1 bg-black" onLayout={(event) => setArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
      {area.width > 0 && area.height > 0 && granted && focused ? (
        <View style={{ position: "absolute", top: 0, left: 0, width: area.width, height: area.height }}>
          <GestureDetector gesture={pinch}>
            <View style={{ width: area.width, height: area.height }}>
              <CameraView
                key={cameraSession}
                ref={camera}
                active={focused}
                style={{ width: area.width, height: area.height }}
                facing={facing}
                flash="off"
                zoom={zoom}
                mode="picture"
                pictureSize={pictureSize}
                autofocus="on"
                onCameraReady={() => {
                  // Select the largest picture size supported by the active lens (back or front).
                  // Some Android devices otherwise choose a smaller default output size.
                  const activeCamera = camera.current;
                  if (!activeCamera) return;
                  void (async () => {
                    try {
                      const sizes = await activeCamera.getAvailablePictureSizesAsync();
                      const largest = sizes
                        .map((value) => {
                          const match = value.match(/^(\d+)x(\d+)$/);
                          return match ? { value, pixels: Number(match[1]) * Number(match[2]) } : null;
                        })
                        .filter((entry): entry is { value: string; pixels: number } => entry !== null)
                        .sort((left, right) => right.pixels - left.pixels)[0];
                      if (largest && camera.current === activeCamera) setPictureSize(largest.value);
                    } catch (error) {
                      console.warn("[camera] could not read maximum picture size:", error);
                    }
                    if (camera.current === activeCamera) {
                      camera.current?.resumePreview().catch(() => {});
                      setCameraReady(true);
                      setCameraError(false);
                      setCameraErrorMessage("");
                    }
                  })();
                }}
                onMountError={(event) => {
                  console.warn("[camera] preview mount failed:", event.message);
                  setCameraReady(false);
                  setCameraErrorMessage(event.message || "Não foi possível iniciar a câmera.");
                  setCameraError(true);
                }}
              />
            </View>
          </GestureDetector>
        </View>
      ) : null}

      <View pointerEvents="none" style={{ position: "absolute", top: insets.top + 8, left: 0, right: 0, alignItems: "center" }}>
        <Text className="text-[15px] font-extrabold tracking-[2px] text-white">AI CAMERA PRO</Text>
      </View>

      {granted && !cameraError ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={facing === "back" ? "Ativar câmera frontal" : "Ativar câmera traseira"}
          disabled={saving}
          onPress={() => {
            setCameraReady(false);
            setZoom(0);
            setPictureSize(undefined);
            setFacing((current) => current === "back" ? "front" : "back");
            // Remount the native camera session; this avoids a stale black preview on Android.
            setCameraSession((value) => value + 1);
          }}
          style={{ position: "absolute", right: 22, bottom: insets.bottom + 126, minWidth: 112, height: 46, borderRadius: 24, paddingHorizontal: 14, backgroundColor: "rgba(0,0,0,0.62)", borderWidth: 1, borderColor: "rgba(255,255,255,0.75)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: saving ? 0.5 : 1 }}
        >
          <Icon name="camera.rotate" android="flip_camera_android" size={21} color="#FFFFFF" />
          <Text className="text-[13px] font-semibold text-white">{facing === "back" ? "Frontal" : "Traseira"}</Text>
        </Pressable>
      ) : null}

      {granted && cameraError ? (
        <View className="absolute inset-0 items-center justify-center gap-3 bg-black px-5">
          <Icon name="exclamationmark.triangle" size={36} color="#FFFFFF" />
          <Text className="text-center text-[17px] font-semibold text-white">A câmera não abriu</Text>
          <Text className="text-center text-[15px] leading-[21px] text-white">{cameraErrorMessage || "Não foi possível iniciar a câmera."} Feche outros aplicativos que usam a câmera e tente de novo.</Text>
          <Chip label="Tentar novamente" selected onPress={() => { setCameraError(false); setCameraErrorMessage(""); setCameraReady(false); setCameraSession((value) => value + 1); }} />
        </View>
      ) : null}

      {!granted ? (
        <View className="absolute inset-0 items-center justify-center gap-3 bg-card px-5">
          <Icon name="camera" size={40} color={colors.primary} />
          <Text accessibilityRole="header" className="text-center text-[22px] font-bold text-foreground">Permita o uso da câmera</Text>
          <Text className="text-center text-[16px] leading-[23px] text-muted-foreground">O AI Camera Pro usa a câmera para tirar suas fotos. Elas ficam guardadas no seu aparelho.</Text>
          {permission && !permission.granted && !permission.canAskAgain ? (
            <Chip label="Abrir ajustes do Android" selected onPress={() => Linking.openSettings().catch(() => {})} />
          ) : (
            <Chip label="Continuar" selected disabled={!permission} onPress={() => requestPermission()} />
          )}
        </View>
      ) : null}

      {saving ? (
        <View className="absolute inset-0 items-center justify-center gap-3 bg-black/60" accessibilityLiveRegion="polite">
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text className="text-[17px] font-semibold text-white">Guardando a foto…</Text>
        </View>
      ) : null}

      <View style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 18, alignItems: "center", justifyContent: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Tirar foto" accessibilityState={{ disabled: !canShoot }} disabled={!canShoot} onPress={capture} className="h-[88px] w-[88px] items-center justify-center rounded-full active:opacity-70" style={{ borderWidth: 4, borderColor: canShoot ? "#FFFFFF" : "#777777" }}>
          <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: canShoot ? colors.primary : "#555555", borderWidth: 2, borderColor: "#000000" }} />
        </Pressable>
        <Text className="mt-2 text-[13px] font-semibold text-white">Toque para fotografar</Text>
      </View>
    </View>
  );
}
