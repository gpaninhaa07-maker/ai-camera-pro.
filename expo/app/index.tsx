import { CameraView, useCameraPermissions } from "expo-camera";
import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, useWindowDimensions, View } from "react-native";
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
  const window = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [zoom, setZoom] = useState(0);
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
    }
  }, [focused]);

  const preview = useMemo(() => ({ width: area.width, height: area.height }), [area]);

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
    <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View className="items-center py-2">
        <Text className="text-[15px] font-extrabold tracking-[2px] text-white">AI CAMERA PRO</Text>
      </View>

      <View className="flex-1" onLayout={(event) => setArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
        {preview.width > 0 && preview.height > 0 ? (
          <View style={{ width: preview.width, height: preview.height, overflow: "hidden", backgroundColor: colors.card }}>
            {granted ? (
              <GestureDetector gesture={pinch}>
                <View style={{ width: preview.width, height: preview.height }}>
                  {focused ? (
                    <CameraView
                      key={cameraSession}
                      ref={camera}
                      style={{ width: preview.width, height: preview.height }}
                      facing="back"
                      flash="off"
                      zoom={zoom}
                      mode="picture"
                      onCameraReady={() => { setCameraReady(true); setCameraError(false); setCameraErrorMessage(""); }}
                      onMountError={(event) => {
                        console.warn("[camera] preview mount failed:", event.message);
                        setCameraReady(false);
                        setCameraErrorMessage(event.message || "Não foi possível iniciar a câmera.");
                        setCameraError(true);
                      }}
                    />
                  ) : null}
                </View>
              </GestureDetector>
            ) : null}

            {granted && cameraError ? (
              <View className="absolute inset-0 items-center justify-center gap-3 bg-card px-5">
                <Icon name="exclamationmark.triangle" size={36} color={colors.mutedForeground} />
                <Text className="text-center text-[17px] font-semibold text-foreground">A câmera não abriu</Text>
                <Text className="text-center text-[15px] leading-[21px] text-muted-foreground">{cameraErrorMessage || "Não foi possível iniciar a câmera."} Feche outros aplicativos que usam a câmera e tente de novo.</Text>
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
          </View>
        ) : null}
      </View>

      <View className="items-center justify-center py-4">
        <Pressable accessibilityRole="button" accessibilityLabel="Tirar foto" accessibilityState={{ disabled: !canShoot }} disabled={!canShoot} onPress={capture} className="h-[88px] w-[88px] items-center justify-center rounded-full active:opacity-70" style={{ borderWidth: 4, borderColor: canShoot ? "#FFFFFF" : "#777777" }}>
          <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: canShoot ? colors.primary : "#555555", borderWidth: 2, borderColor: "#000000" }} />
        </Pressable>
        <Text className="mt-2 text-[13px] font-semibold text-white">Toque para fotografar</Text>
      </View>
    </View>
  );
}
