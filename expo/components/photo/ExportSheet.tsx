import { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ALBUM, instagramSize, saveToPhone, share, versionOf, type ExportSize, type ExportVersion } from "@/lib/export/exporter";
import { formatBytes, formatSize } from "@/lib/format";
import type { GalleryItem } from "@/lib/gallery/types";
import { success } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

type ExportSheetProps = {
  visible: boolean;
  item: GalleryItem;
  /** The version shown on screen when the sheet opened. */
  initialVersion: ExportVersion;
  onClose: () => void;
};

/** Save to the phone's gallery or share: which photo (original or improved) and at which size. */
export function ExportSheet({ visible, item, initialVersion, onClose }: ExportSheetProps) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const [version, setVersion] = useState<ExportVersion>(initialVersion);
  const [size, setSize] = useState<ExportSize>("hd");
  const [busy, setBusy] = useState<"save" | "share" | null>(null);

  useEffect(() => {
    if (visible) {
      setVersion(item.enhanced ? initialVersion : "original");
      setSize("hd");
    }
  }, [visible, initialVersion, item.enhanced]);

  const image = versionOf(item, version) ?? item.original;
  const instagram = instagramSize(item, version);

  const run = async (kind: "save" | "share") => {
    if (busy) return;
    setBusy(kind);
    try {
      if (kind === "save") {
        const outcome = await saveToPhone(item, version, size);
        if (outcome === "saved") {
          success();
          toast.show({ message: `Foto salva na galeria do aparelho, no álbum ${ALBUM[version]}.` });
          onClose();
        } else {
          toast.show({
            message: "Sem permissão para salvar. Autorize o acesso às fotos nos ajustes do Android.",
            action: { label: "Abrir ajustes", onPress: () => Linking.openSettings().catch(() => {}) },
          });
        }
      } else {
        await share(item, version, size);
      }
    } catch {
      toast.show({ message: kind === "save" ? "Não foi possível salvar a foto. Tente de novo." : "Não foi possível compartilhar a foto. Tente de novo." });
    } finally {
      setBusy(null);
    }
  };

  const action = (kind: "save" | "share", label: string, primary: boolean) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy !== null}
      onPress={() => run(kind)}
      className={primary ? "min-h-[56px] flex-row items-center justify-center gap-stack rounded-control bg-primary active:opacity-80" : "min-h-[56px] flex-row items-center justify-center gap-stack rounded-control bg-secondary active:bg-border"}
    >
      {busy === kind ? (
        <ActivityIndicator color={colors.foreground} />
      ) : (
        <Icon name={kind === "save" ? "square.and.arrow.down" : "square.and.arrow.up"} size={22} color={primary ? colors.primaryForeground : colors.foreground} />
      )}
      <Text className={primary ? "text-[17px] font-semibold text-primary-foreground" : "text-[17px] font-semibold text-foreground"}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable accessibilityLabel="Fechar" className="flex-1 bg-black/60" onPress={onClose} />
        <View accessibilityViewIsModal className="rounded-t-hero bg-card px-margin pt-margin" style={{ paddingBottom: insets.bottom + 20 }}>
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
            Salvar ou compartilhar
          </Text>

          <Text className="mt-margin text-[15px] font-semibold text-muted-foreground">Qual foto</Text>
          <View className="mt-stack flex-row gap-stack">
            <Chip className="flex-1" label="Original" selected={version === "original"} onPress={() => setVersion("original")} />
            <Chip className="flex-1" label="Melhorada" selected={version === "enhanced"} disabled={!item.enhanced} onPress={() => setVersion("enhanced")} />
          </View>

          <Text className="mt-margin text-[15px] font-semibold text-muted-foreground">Tamanho</Text>
          <View className="mt-stack flex-row gap-stack">
            <Chip className="flex-1" label="HD · resolução total" detail={formatSize(image.width, image.height)} selected={size === "hd"} onPress={() => setSize("hd")} />
            {instagram ? (
              <Chip className="flex-1" label="Instagram" detail={formatSize(instagram.width, instagram.height)} selected={size === "instagram"} onPress={() => setSize("instagram")} />
            ) : null}
          </View>
          <Text className="mt-stack text-[13px] leading-[18px] text-muted-foreground">
            {size === "hd"
              ? `O arquivo guardado, sem nova compressão (${formatBytes(image.bytes)}).`
              : "Uma cópia no tamanho exato do Instagram. A foto guardada no aplicativo não muda."}
          </Text>

          <View className="mt-margin gap-stack">
            {action("save", "Salvar no aparelho", true)}
            {action("share", "Compartilhar", false)}
          </View>
        </View>
      </View>
    </Modal>
  );
}
