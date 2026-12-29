import {
  analyzeFaceQuality,
  detectFaces,
  measureFaceRegion,
  type DetectedFace,
} from "@rbayuokt/expo-face-vision";
import type { ModeId } from "@/lib/processing/modes";
import { inspectPhotoStats } from "@/lib/processing/engine";

export type CompositionSuggestion = {
  id: string;
  title: string;
  detail: string;
  mode?: ModeId;
};

export type CompositionReport = {
  faceCount: number;
  processingMs: number;
  summary: string;
  details: string[];
  suggestions: CompositionSuggestion[];
  note: string;
};

const percent = (value: number) => Math.round(value * 100);
const signed = (value: number) => `${value > 0 ? "+" : ""}${Math.round(value)}°`;

/**
 * Runs native ML Kit / Apple Vision face detection and image-region measurements locally.
 * It only returns composition guidance; it never changes the original photo.
 */
export async function analyzeComposition(uri: string): Promise<CompositionReport> {
  const detection = await detectFaces(uri, {
    performanceMode: "balanced",
    landmarks: true,
    classification: false,
    minFaceSize: 0.08,
  });
  const whole = await measureFaceRegion(uri);
  const tone = await inspectPhotoStats(uri);
  const largest = [...detection.faces].sort((a, b) => b.bounds.width * b.bounds.height - a.bounds.width * a.bounds.height)[0];
  const suggestions: CompositionSuggestion[] = [];
  const details = [
    `Luz geral: ${percent(whole.brightness)}%`,
    `Contraste geral: ${percent(whole.contrast)}%`,
    `Nitidez geral: ${Math.round(whole.laplacianVariance)} (medida técnica)`,
    `Média de cor RGB: ${percent(tone.meanRgb[0])}/${percent(tone.meanRgb[1])}/${percent(tone.meanRgb[2])}`,
  ];
  const colorSpread = Math.max(...tone.meanRgb) - Math.min(...tone.meanRgb);
  if (colorSpread > 0.09) suggestions.push({
    id: "color",
    title: "Possível dominante de cor",
    detail: "Os canais de cor estão desequilibrados. O modo Foto profissional pode tentar neutralizar uma dominante, mas confira o resultado antes de salvar.",
    mode: "profissional",
  });

  if (!largest) {
    if (whole.brightness < 0.28) suggestions.push({ id: "light", title: "Iluminação baixa", detail: "A foto está escura. Experimente o modo Pouca luz.", mode: "poucaLuz" });
    else if (whole.brightness > 0.86) suggestions.push({ id: "light", title: "Luz muito intensa", detail: "Confira se há áreas claras sem detalhes antes de aumentar a exposição." });
    if (whole.laplacianVariance < 65) suggestions.push({ id: "sharp", title: "Nitidez limitada", detail: "A imagem apresenta poucos detalhes de borda. Evite ampliar demais.", mode: "nitida" });
    return {
      faceCount: 0,
      processingMs: detection.processingTime,
      summary: "Não encontrei um rosto com confiança suficiente nesta foto.",
      details,
      suggestions,
      note: "A análise de rosto e enquadramento fica indisponível quando nenhum rosto é detectado. A foto original não foi alterada.",
    };
  }

  const faceStats = await measureFaceRegion(uri, largest);
  const quality = analyzeFaceQuality(largest, { image: detection.image, stats: faceStats });
  const pose = largest.headPose;
  const centerX = largest.normalizedBounds.x + largest.normalizedBounds.width / 2;
  const centerY = largest.normalizedBounds.y + largest.normalizedBounds.height / 2;
  details.push(`Posição horizontal: ${percent(centerX)}% do quadro`);
  details.push(`Posição vertical: ${percent(centerY)}% do quadro`);
  details.push(`Área do rosto: ${percent(quality.faceSize)}% da largura`);
  if (pose) details.push(`Inclinação: ${signed(pose.roll)} · rotação: ${signed(pose.yaw)} · vertical: ${signed(pose.pitch)}`);
  details.push(`Luz na região do rosto: ${percent(faceStats.brightness)}%`);
  details.push(`Nitidez na região do rosto: ${Math.round(faceStats.laplacianVariance)}`);

  if (!quality.centered) suggestions.push({
    id: "framing",
    title: "Enquadramento fora do centro",
    detail: "O rosto está deslocado do centro. Ao refazer a foto, deixe um pouco de espaço ao redor e posicione o assunto conforme a composição desejada.",
  });
  if (pose && Math.abs(pose.roll) > 8) suggestions.push({
    id: "tilt",
    title: "Inclinação detectada",
    detail: `A inclinação estimada é ${signed(pose.roll)}. Se quiser um horizonte mais nivelado, mantenha o celular reto ao fotografar.`,
  });
  if (quality.tooDark) suggestions.push({ id: "light", title: "Pouca luz no rosto", detail: "Experimente melhorar a iluminação do ambiente ou usar o modo Pouca luz.", mode: "poucaLuz" });
  else if (quality.tooBright) suggestions.push({ id: "light", title: "Luz muito forte no rosto", detail: "Procure uma luz mais suave e evite apontar a câmera diretamente para uma fonte intensa." });
  if (quality.tooBlurry) suggestions.push({ id: "sharp", title: "Nitidez baixa", detail: "A região do rosto parece pouco nítida. Segure o celular firme e evite ampliar a imagem.", mode: "nitida" });
  if (faceStats.contrast < 0.12) suggestions.push({ id: "contrast", title: "Contraste suave", detail: "O contraste está baixo. O modo Foto profissional pode ajustar contraste e cores.", mode: "profissional" });

  return {
    faceCount: detection.faces.length,
    processingMs: detection.processingTime,
    summary: detection.faces.length > 1
      ? `Encontrei ${detection.faces.length} rostos. As métricas detalhadas usam o maior rosto detectado.`
      : "Rosto detectado. Confira as medidas e sugestões de composição.",
    details,
    suggestions,
    note: "Análise executada no aparelho. A leitura de cor é uma estimativa global; objetos que distraem no fundo ainda não são identificados automaticamente. A foto original não é alterada.",
  };
}
