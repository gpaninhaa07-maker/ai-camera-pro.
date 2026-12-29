import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, Pressable, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chip } from "@/components/Chip";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { formatShortDate } from "@/lib/format";
import { addOriginal, useGallery } from "@/lib/gallery/store";
import type { GalleryItem } from "@/lib/gallery/types";
import { failureMessage } from "@/lib/processing/engine";
import { space, useThemeColors } from "@/lib/theme";

type Filter = "all" | "original" | "enhanced";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "original", label: "Originais" },
  { id: "enhanced", label: "Melhoradas" },
];

export default function GalleryScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const { items, ready } = useGallery();
  const [filter, setFilter] = useState<Filter>("all");
  const [importing, setImporting] = useState(false);

  const columns = Math.max(3, Math.floor(Math.min(width, 900) / 140));
  const tile = Math.floor((Math.min(width, 900) - space.margin * 2 - space.stack * (columns - 1)) / columns);
  const shown = filter === "enhanced" ? items.filter((item) => item.enhanced) : items;

  const importPhoto = async () => {
    if (importing) return;
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1, allowsMultipleSelection: false });
      if (picked.canceled || !picked.assets[0]) return;
      setImporting(true);
      const item = await addOriginal(picked.assets[0].uri, null, "import");
      router.push({ pathname: "/photo/[id]", params: { id: item.id } });
    } catch (error) {
      toast.show({ message: failureMessage(error) });
    } finally {
      setImporting(false);
    }
  };

  const renderItem = ({ item }: { item: GalleryItem }) => {
    const image = filter === "original" ? item.original : (item.enhanced ?? item.original);
    const improved = filter !== "original" && item.enhanced !== null;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${improved ? "Foto melhorada" : "Foto original"} de ${formatShortDate(item.createdAt)}`}
        onPress={() => router.push({ pathname: "/photo/[id]", params: { id: item.id } })}
        className="active:opacity-70"
        style={{ width: tile }}
      >
        <View style={{ width: tile, height: tile, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card }}>
          <Image source={{ uri: image.thumbUri }} style={{ width: tile, height: tile }} contentFit="cover" transition={150} />
          {improved ? (
            <View style={{ position: "absolute", right: 6, top: 6, borderRadius: 8, backgroundColor: colors.primary, padding: 4 }}>
              <Icon name="sparkles" size={16} color={colors.primaryForeground} />
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} className="mt-inline text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {formatShortDate(item.createdAt)}
        </Text>
      </Pressable>
    );
  };

  const empty = (
    <View className="items-center gap-item px-margin pt-hero">
      <Icon name="photo.on.rectangle" size={44} color={colors.mutedForeground} />
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold text-foreground">
        {filter === "enhanced" && items.length > 0 ? "Nenhuma foto melhorada ainda" : "Nenhuma foto ainda"}
      </Text>
      <Text className="text-center text-[17px] leading-[24px] text-muted-foreground">
        {filter === "enhanced" && items.length > 0
          ? "Abra uma foto e escolha um modo de qualidade para ver o resultado aqui."
          : "As fotos que você tirar ou importar aparecem aqui, com a original e a melhorada lado a lado."}
      </Text>
      <Chip label="Abrir a câmera" selected onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
    </View>
  );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-stack px-margin py-stack">
        <IconButton icon="chevron.left" accessibilityLabel="Voltar para a câmera" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-foreground">
          Galeria
        </Text>
        {importing ? <ActivityIndicator color={colors.foreground} /> : null}
        <IconButton icon="plus" label="Importar" accessibilityLabel="Importar uma foto da galeria do aparelho" disabled={importing} onPress={importPhoto} />
      </View>

      <View className="flex-row gap-stack px-margin pb-item">
        {FILTERS.map((entry) => (
          <Chip key={entry.id} className="flex-1" label={entry.label} selected={entry.id === filter} onPress={() => setFilter(entry.id)} />
        ))}
      </View>

      <FlatList
        key={columns}
        data={ready ? shown : []}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        numColumns={columns}
        columnWrapperStyle={{ gap: space.stack }}
        contentContainerStyle={{ paddingHorizontal: space.margin, paddingBottom: insets.bottom + space.group, gap: space.item, width: "100%", maxWidth: 900, alignSelf: "center" }}
        ListEmptyComponent={ready ? empty : undefined}
      />
    </View>
  );
}
