import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ModePicker } from "@/components/camera/ModePicker";
import { Chip } from "@/components/Chip";
import { ConfirmDialog, type ConfirmAction } from "@/components/ConfirmDialog";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/IconButton";
import { CompareView, type CompareMode } from "@/components/photo/CompareView";
import { ExportSheet } from "@/components/photo/ExportSheet";
import { ProcessingPanel } from "@/components/photo/ProcessingPanel";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { enhance } from "@/lib/ai/enhancer";
import { analyzeComposition, type CompositionReport } from "@/lib/ai/composition";
import { formatEv } from "@/lib/camera/settings";
import { formatDateTime, formatMegapixels, formatSize } from "@/lib/format";
import { deleteEnhanced, deleteItem, saveEnhanced, useGalleryItem } from "@/lib/gallery/store";
import { success } from "@/lib/haptics";
import { CancelledError, failureMessage } from "@/lib/processing/engine";
import { getMode, isPassThrough, MODES, type ModeId, type UpscaleFactor } from "@/lib/processing/modes";
import { planOutput } from "@/lib/processing/plan";
import { useThemeColors } from "@/lib/theme";

type Job = { stage: string; progress: number; cancelling: boolean };

const isMode = (value: unknown): value is ModeId => MODES.some((mode) => mode.id === value);

export default function PhotoScreen() {
  const params = useLocalSearchParams<{ id: string; mode?: string; scale?: string; auto?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { item, ready } = useGalleryItem(params.id);

  const [mode, setMode] = useState<ModeId>(isMode(params.mode) ? params.mode : "super");
  const [upscale, setUpscale] = useState<UpscaleFactor>(params.scale === "4" ? 4 : 2);
  const [view, setView] = useState<CompareMode>("compare");
  const [job, setJob] = useState<Job | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [composition, setComposition] = useState<CompositionReport | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [suggestionDecisions, setSuggestionDecisions] = useState<Record<string, "accepted" | "ignored">>({});
  const [editPrompt, setEditPrompt] = useState("");
  const cancel = useRef({ cancelled: false });
  const started = useRef(false);

  const selected = getMode(mode);

  const runCompositionAnalysis = useCallback(async () => {
    if (!item || analyzing) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setComposition(null);
    setSuggestionDecisions({});
    try {
      setComposition(await analyzeComposition(item.original.uri));
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Não foi possível analisar esta foto neste aparelho.");
    } finally {
      setAnalyzing(false);
    }
  }, [item, analyzing]);
  const ev = item?.ev ?? 0;
  const nothingToDo = isPassThrough(selected.params, ev);
  const requestedScale = selected.params.upscale ? upscale : 1;

  const run = useCallback(async () => {
    if (!item || job) return;
    const token = { cancelled: false };
    cancel.current = token;
    setFailure(null);
    setJob({ stage: "Preparando", progress: 0, cancelling: false });
    try {
      const result = await enhance(
        { sourceUri: item.original.uri, params: selected.params, requestedScale, ev },
        {
          onStage: (stage, progress) => setJob((current) => (current ? { ...current, stage, progress } : current)),
          isCancelled: () => token.cancelled,
        },
      );
      if (token.cancelled) throw new CancelledError();
      saveEnhanced(item.id, result, mode, requestedScale);
      success();
      setView("compare");
      toast.show({ message: "Foto melhorada guardada. A original continua intacta." });
    } catch (error) {
      if (error instanceof CancelledError) toast.show({ message: "Processamento cancelado. Nada foi alterado." });
      else setFailure(failureMessage(error));
    } finally {
      setJob(null);
    }
  }, [item, job, selected, requestedScale, ev, mode, toast]);

  // Coming from the camera, the chosen mode starts by itself, once.
  useEffect(() => {
    if (started.current || !item || params.auto !== "1") return;
    started.current = true;
    if (!item.enhanced && !nothingToDo) run();
  }, [item, params.auto, nothingToDo, run]);

  // Leaving the screen stops the work at the next stage and frees its memory.
  useEffect(() => () => void (cancel.current.cancelled = true), []);

  if (!item) {
    return (
      <View className="flex-1 items-center justify-center gap-item bg-background px-margin">
        <Text className="text-center text-[17px] text-muted-foreground">{ready ? "Esta foto não está mais na galeria." : "Abrindo a foto…"}</Text>
        {ready ? <Chip label="Voltar para a câmera" selected onPress={() => router.replace("/")} /> : null}
      </View>
    );
  }

  const enhanced = item.enhanced;
  const aspect = item.original.width / item.original.height;
  const plan = planOutput(item.original.width, item.original.height, requestedScale);
  const shownMode: CompareMode = enhanced ? view : "original";

  const deleteActions: ConfirmAction[] = [];
  if (enhanced) {
    deleteActions.push({
      label: "Excluir só a melhorada",
      destructive: true,
      onPress: () => {
        setConfirming(false);
        deleteEnhanced(item.id);
        toast.show({ message: "Foto melhorada excluída. A original foi mantida." });
      },
    });
  }
  deleteActions.push({
    label: enhanced ? "Excluir original e melhorada" : "Excluir a foto",
    destructive: true,
    onPress: () => {
      setConfirming(false);
      cancel.current.cancelled = true;
      deleteItem(item.id);
      toast.show({ message: "Foto excluída." });
      if (router.canGoBack()) router.back();
      else router.replace("/");
    },
  });

  if (fullscreen) {
    return (
      <View className="flex-1 bg-black" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <CompareView originalUri={item.original.uri} resultUri={enhanced?.uri ?? null} aspect={aspect} mode={shownMode} />
        <View style={{ position: "absolute", right: 16, top: insets.top + 8 }}>
          <IconButton icon="xmark" accessibilityLabel="Sair da tela cheia" onPress={() => setFullscreen(false)} />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-stack px-margin py-stack">
        <IconButton icon="chevron.left" accessibilityLabel="Voltar" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
            {item.source === "camera" ? "Foto da câmera" : "Foto importada"}
          </Text>
          <Text numberOfLines={1} className="text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {formatDateTime(item.createdAt)}
          </Text>
        </View>
        <IconButton icon="arrow.up.left.and.arrow.down.right" android="fullscreen" accessibilityLabel="Ver em tela cheia" onPress={() => setFullscreen(true)} />
        <IconButton icon="trash" accessibilityLabel="Excluir" onPress={() => setConfirming(true)} />
      </View>

      <View style={{ flex: 1, minHeight: 220 }} className="px-margin">
        <CompareView originalUri={item.original.uri} resultUri={enhanced?.uri ?? null} aspect={aspect} mode={shownMode} />
      </View>

      <ScrollView style={{ flexGrow: 0, maxHeight: "52%" }} contentContainerStyle={{ paddingBottom: insets.bottom + 16, paddingTop: 12, gap: 12 }}>

        <View className="mx-margin gap-stack rounded-card bg-card p-inset">
          <View className="flex-row items-center gap-stack">
            <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Icon name="wand.and.stars" size={21} color={colors.primary} />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[16px] font-semibold text-foreground">Chat de edição com IA</Text>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">Descreva a alteração que deseja fazer nesta foto.</Text>
            </View>
            <Chip label="Em configuração" selected={false} />
          </View>
          <TextInput
            value={editPrompt}
            onChangeText={setEditPrompt}
            multiline
            placeholder="Ex.: desfocar o fundo e ajustar a iluminação…"
            placeholderTextColor={colors.mutedForeground}
            accessibilityLabel="Instrução para edição por IA"
            className="min-h-[88px] rounded-control border border-border bg-background px-3 py-3 text-[14px] text-foreground"
            style={{ textAlignVertical: "top" }}
          />
          <View className="flex-row items-center gap-2 rounded-control bg-secondary p-3">
            <Icon name="info.circle" size={18} color={colors.mutedForeground} />
            <Text className="flex-1 text-[12px] leading-[17px] text-muted-foreground">
              A conexão segura com o serviço de edição ainda não foi configurada. Por isso, a geração de prévias está desativada e nenhuma edição será fingida.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled
            className="min-h-[48px] flex-row items-center justify-center gap-2 rounded-control bg-secondary opacity-60"
          >
            <Icon name="sparkles" size={18} color={colors.mutedForeground} />
            <Text className="text-[14px] font-semibold text-muted-foreground">Gerar prévia com IA (indisponível)</Text>
          </Pressable>
        </View>

        <View className="mx-margin gap-stack rounded-card bg-card p-inset">
          <View className="flex-row items-center gap-stack">
            <View className="flex-1 gap-1">
              <Text className="text-[16px] font-semibold text-foreground">Análise inteligente da foto</Text>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">Verifica enquadramento, posição, inclinação, iluminação e nitidez no próprio celular.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={analyzing}
              onPress={runCompositionAnalysis}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-control bg-primary px-3 active:opacity-80"
            >
              {analyzing ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Icon name="sparkles" size={18} color={colors.primaryForeground} />}
              <Text className="text-[14px] font-semibold text-primary-foreground">{analyzing ? "Analisando" : "Analisar com IA"}</Text>
            </Pressable>
          </View>
          {analysisError ? <Text className="text-[13px] leading-[18px] text-destructive">{analysisError}</Text> : null}
          {composition ? (
            <View className="gap-stack">
              <Text className="text-[14px] font-semibold text-foreground">{composition.summary}</Text>
              <View className="flex-row flex-wrap gap-2">
                {composition.details.map((detail) => (
                  <View key={detail} className="rounded-control bg-secondary px-3 py-2">
                    <Text className="text-[12px] text-foreground">{detail}</Text>
                  </View>
                ))}
              </View>
              {composition.suggestions.length ? (
                <View className="gap-stack">
                  <Text className="text-[13px] font-semibold tracking-wide text-muted-foreground">SUGESTÕES</Text>
                  {composition.suggestions.map((suggestion) => {
                    const decision = suggestionDecisions[suggestion.id];
                    return (
                      <View key={suggestion.id} className="gap-2 rounded-control bg-secondary p-3">
                        <Text className="text-[14px] font-semibold text-foreground">{suggestion.title}</Text>
                        <Text className="text-[13px] leading-[18px] text-muted-foreground">{suggestion.detail}</Text>
                        {decision ? (
                          <Text className="text-[12px] font-semibold text-muted-foreground">{decision === "accepted" ? "Sugestão aceita" : "Sugestão ignorada"}</Text>
                        ) : (
                          <View className="flex-row gap-2">
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => {
                                setSuggestionDecisions((current) => ({ ...current, [suggestion.id]: "accepted" }));
                                if (suggestion.mode) setMode(suggestion.mode);
                              }}
                              className="min-h-[40px] flex-1 items-center justify-center rounded-control bg-primary px-3"
                            >
                              <Text className="text-[13px] font-semibold text-primary-foreground">{suggestion.mode ? "Aceitar e usar modo" : "Aceitar"}</Text>
                            </Pressable>
                            <Pressable
                              accessibilityRole="button"
                              onPress={() => setSuggestionDecisions((current) => ({ ...current, [suggestion.id]: "ignored" }))}
                              className="min-h-[40px] flex-1 items-center justify-center rounded-control bg-background px-3"
                            >
                              <Text className="text-[13px] font-semibold text-foreground">Ignorar</Text>
                            </Pressable>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              ) : <Text className="text-[13px] text-muted-foreground">Nenhum ajuste técnico prioritário foi identificado.</Text>}
              <Text className="text-[12px] leading-[17px] text-muted-foreground">{composition.note}</Text>
            </View>
          ) : null}
        </View>

        {enhanced ? (
          <View className="flex-row gap-stack px-margin">
            <Chip className="flex-1" label="Original" selected={view === "original"} onPress={() => setView("original")} />
            <Chip className="flex-1" label="Comparar" selected={view === "compare"} onPress={() => setView("compare")} />
            <Chip className="flex-1" label="Resultado" selected={view === "result"} onPress={() => setView("result")} />
          </View>
        ) : null}

        <View className="gap-inline px-margin">
          <View className="flex-row items-baseline justify-between gap-stack">
            <Text className="text-[15px] text-muted-foreground">Original</Text>
            <Text className="flex-1 text-right text-[15px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {formatSize(item.original.width, item.original.height)} · {formatMegapixels(item.original.width, item.original.height)}
            </Text>
          </View>
          {enhanced ? (
            <>
              <View className="flex-row items-baseline justify-between gap-stack">
                <Text className="text-[15px] text-muted-foreground">{getMode(enhanced.modeId).label}</Text>
                <Text className="flex-1 text-right text-[15px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatSize(enhanced.width, enhanced.height)} · {formatMegapixels(enhanced.width, enhanced.height)}
                </Text>
              </View>
              <Text className="text-[13px] leading-[18px] text-muted-foreground">
                {enhanced.applied.length > 0 ? `${enhanced.applied.join(" · ")}.` : "Nenhum ajuste foi necessário."}
                {enhanced.limited
                  ? ` A ampliação de ${enhanced.requestedScale}x não cabe na memória deste aparelho; foi usada a maior possível.`
                  : ""}
              </Text>
            </>
          ) : (
            <Text className="text-[13px] leading-[18px] text-muted-foreground">
              Esta foto ainda não foi melhorada. Escolha um modo abaixo.{ev !== 0 ? ` Exposição ${formatEv(ev)} escolhida na captura.` : ""}
            </Text>
          )}
        </View>

        {job ? (
          <View className="px-margin">
            <ProcessingPanel
              stage={job.stage}
              progress={job.progress}
              cancelling={job.cancelling}
              onCancel={() => {
                cancel.current.cancelled = true;
                setJob((current) => (current ? { ...current, cancelling: true } : current));
              }}
            />
          </View>
        ) : (
          <>
            {failure ? (
              <View className="mx-margin gap-stack rounded-card bg-card p-inset">
                <View className="flex-row items-center gap-stack">
                  <Icon name="exclamationmark.triangle" size={22} color={colors.destructive} />
                  <Text className="flex-1 text-[15px] leading-[21px] text-foreground">{failure}</Text>
                </View>
              </View>
            ) : null}

            <View className="gap-inline">
              <Text numberOfLines={1} className="px-margin text-[13px] font-semibold tracking-wide text-muted-foreground">
                MODO DE QUALIDADE
              </Text>
              <ModePicker mode={mode} onMode={setMode} upscale={upscale} onUpscale={setUpscale} />
              <Text className="px-margin text-[13px] leading-[18px] text-muted-foreground">
                {selected.description}
                {selected.params.upscale
                  ? ` Resultado: ${formatSize(plan.width, plan.height)}${plan.limited ? `, o máximo que cabe na memória (${plan.scale.toFixed(2).replace(".", ",")}x)` : ""}.`
                  : ""}
              </Text>
            </View>

            <View className="flex-row gap-stack px-margin">
              <Pressable
                accessibilityRole="button"
                onPress={() => setExporting(true)}
                className="min-h-[56px] flex-1 flex-row items-center justify-center gap-stack rounded-control bg-secondary active:bg-border"
              >
                <Icon name="square.and.arrow.up" size={22} />
                <Text className="text-[17px] font-semibold text-foreground">Salvar</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: nothingToDo }}
                disabled={nothingToDo}
                onPress={run}
                className={
                  nothingToDo
                    ? "min-h-[56px] flex-[2] flex-row items-center justify-center gap-stack rounded-control bg-secondary opacity-50"
                    : "min-h-[56px] flex-[2] flex-row items-center justify-center gap-stack rounded-control bg-primary active:opacity-80"
                }
              >
                <Icon name="sparkles" size={22} color={colors.primaryForeground} />
                <Text className="text-[17px] font-semibold text-primary-foreground">
                  {nothingToDo ? "Modo sem ajustes" : failure ? "Tentar de novo" : enhanced ? "Melhorar de novo" : "Melhorar a foto"}
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      <ExportSheet visible={exporting} item={item} initialVersion={shownMode === "original" ? "original" : "enhanced"} onClose={() => setExporting(false)} />
      <ConfirmDialog
        visible={confirming}
        title="Excluir esta foto?"
        message={
          enhanced
            ? "Você pode apagar só o resultado melhorado ou as duas versões. Fotos já salvas na galeria do aparelho não são apagadas."
            : "A foto será apagada do aplicativo. Fotos já salvas na galeria do aparelho não são apagadas."
        }
        actions={deleteActions}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
