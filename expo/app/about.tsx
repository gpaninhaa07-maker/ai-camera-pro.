import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { Text } from "@/components/ui/Text";
import { ENGINES } from "@/lib/ai/enhancer";
import { readable } from "@/lib/layout";
import { MODES } from "@/lib/processing/modes";
import { DEVICE_LIMITS } from "@/lib/processing/plan";
import { useThemeColors } from "@/lib/theme";

const WORKING = [
  "Câmera frontal e traseira com foco automático contínuo",
  "Flash automático, ligado e desligado",
  "Temporizador de 3 e 10 segundos",
  "Zoom pelo controle ou com dois dedos",
  "Moldura do formato antes da captura: Stories, Feed, Quadrado e Paisagem",
  "Sete modos de qualidade com processamento real da imagem",
  "Ampliação 2x e 4x sem deformar",
  "Comparação antes e depois, com a original sempre preservada",
  "Galeria com originais e melhoradas, salvar no aparelho, compartilhar e excluir",
];

const NOT_INCLUDED = [
  {
    title: "Rede neural de super-resolução",
    body: "A ampliação usa interpolação bicúbica e nitidez. Ela não recria detalhes que a câmera não registrou.",
  },
  {
    title: "Exposição direto no sensor",
    body: "A exposição é aplicada na foto depois da captura, em passos de um terço. A prévia na tela é aproximada.",
  },
  {
    title: "Toque para focar",
    body: "O foco é automático e contínuo; não dá para escolher o ponto de foco com o dedo.",
  },
];

export default function AboutScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();

  const heading = (text: string) => (
    <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
      {text}
    </Text>
  );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-stack px-margin py-stack">
        <IconButton icon="chevron.left" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-foreground">
          Recursos
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 32, gap: 32 }}>
        <View className="gap-item">
          <Text className="text-[34px] font-extrabold leading-[40px] text-foreground" style={{ letterSpacing: -0.6 }}>
            AI Camera Pro
          </Text>
          <Text className="text-[17px] leading-[24px] text-muted-foreground">
            Tudo o que aparece no aplicativo faz o que diz. O que ainda não está pronto está listado no fim desta tela.
          </Text>
        </View>

        <View className="gap-item">
          {heading("O que funciona")}
          {WORKING.map((line) => (
            <View key={line} className="flex-row gap-item">
              <Icon name="checkmark.circle.fill" size={22} color={colors.primary} />
              <Text className="flex-1 text-[17px] leading-[24px] text-foreground">{line}</Text>
            </View>
          ))}
        </View>

        <View className="gap-item">
          {heading("Como as fotos são melhoradas")}
          {ENGINES.map((engine) => (
            <View key={engine.id} className="gap-inline rounded-card bg-card p-inset">
              <View className="flex-row items-center gap-stack">
                <Text className="flex-1 text-[17px] font-semibold text-foreground">{engine.name}</Text>
                <View className={engine.available ? "rounded-control bg-primary px-2 py-1" : "rounded-control bg-secondary px-2 py-1"}>
                  <Text className={engine.available ? "text-[13px] font-semibold text-primary-foreground" : "text-[13px] font-semibold text-muted-foreground"}>
                    {engine.available ? "Ativo" : "Não incluído"}
                  </Text>
                </View>
              </View>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">{engine.summary}</Text>
            </View>
          ))}
          <Text className="text-[15px] leading-[21px] text-muted-foreground">
            Nenhum recurso desta versão precisa de internet. A câmera, os modos e a galeria funcionam com o aparelho desconectado.
          </Text>
        </View>

        <View className="gap-item">
          {heading("O que cada modo faz")}
          {MODES.map((mode) => (
            <View key={mode.id} className="gap-inline">
              <Text className="text-[17px] font-semibold text-foreground">{mode.label}</Text>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">{mode.description}</Text>
            </View>
          ))}
          <Text className="text-[15px] leading-[21px] text-muted-foreground">
            Para não travar o aparelho, uma foto processada tem no máximo {Math.round(DEVICE_LIMITS.maxPixels / 1_000_000)} megapixels. Quando a
            ampliação pedida passa disso, o aplicativo usa a maior que cabe e mostra o tamanho real do resultado.
          </Text>
        </View>

        <View className="gap-item">
          {heading("Onde ficam as fotos")}
          <Text className="text-[17px] leading-[24px] text-muted-foreground">
            Dentro do aplicativo, em pastas separadas: Originais e Melhoradas. Ao salvar no aparelho, elas vão para os álbuns “AI Camera Pro
            Originais” e “AI Camera Pro Melhoradas” da galeria do Android. A original nunca é substituída.
          </Text>
        </View>

        <View className="gap-item">
          {heading("Ainda não incluído")}
          {NOT_INCLUDED.map((entry) => (
            <View key={entry.title} className="gap-inline rounded-card bg-card p-inset">
              <Text className="text-[17px] font-semibold text-foreground">{entry.title}</Text>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">{entry.body}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
