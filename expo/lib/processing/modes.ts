// MODOS DE QUALIDADE: strengths for the real pixel pipeline in engine.ts.
export type ModeId = "normal" | "nitida" | "hd" | "profissional" | "poucaLuz" | "super" | "esticada" | "aesthetic";
export type ModeParams = {
  denoise: number; sharpen: number; clarity: number; autoLevels: number;
  whiteBalance: number; lowLight: number; contrast: number; vibrance: number;
  aesthetic: number; upscale: boolean;
};
export type QualityMode = { id: ModeId; label: string; short: string; description: string; params: ModeParams };
const none: ModeParams = {
  denoise: 0, sharpen: 0, clarity: 0, autoLevels: 0, whiteBalance: 0,
  lowLight: 0, contrast: 0, vibrance: 0, aesthetic: 0, upscale: false,
};
export const MODES: readonly QualityMode[] = [
  { id: "normal", label: "Qualidade normal", short: "Normal", description: "Foto original sem ajustes.", params: none },
  { id: "nitida", label: "Foto nítida", short: "Nítida", description: "Realça contornos e texturas.", params: { ...none, sharpen: 0.9 } },
  { id: "hd", label: "Foto HD", short: "HD", description: "Reduz ruído suavemente e realça detalhes.", params: { ...none, denoise: 0.18, sharpen: 0.5, clarity: 0.2, autoLevels: 0.2 } },
  { id: "profissional", label: "Foto profissional", short: "Profissional", description: "Ajusta luz e cores com equilíbrio natural.", params: { ...none, denoise: 0.12, sharpen: 0.4, autoLevels: 0.35, whiteBalance: 0.25, contrast: 0.15, vibrance: 0.15 } },
  // No gray-world white balance or auto-levels: those could make a dark scene darker or shift its colors.
  { id: "poucaLuz", label: "Foto com pouca luz", short: "Pouca luz", description: "Clareia fotos escuras sem alterar o tom natural das cores.", params: { ...none, denoise: 0.04, sharpen: 0.16, lowLight: 1 } },
  { id: "aesthetic", label: "Estética suave", short: "Estética", description: "Visual editorial suave e levemente quente.", params: { ...none, aesthetic: 1 } },
  { id: "super", label: "Super qualidade", short: "Super", description: "Melhora luz e cores preservando textura natural.", params: { ...none, denoise: 0.015, sharpen: 0.28, clarity: 0.04, autoLevels: 0.2, whiteBalance: 0, lowLight: 0.12, contrast: 0.06, vibrance: 0.08 } },
  // Upscale must not run color correction or denoising; interpolation alone cannot create real detail.
  { id: "esticada", label: "Foto esticada", short: "Esticada", description: "Amplia a imagem sem mudar suas cores.", params: { ...none, upscale: true } },
];
export function getMode(id: ModeId): QualityMode { return MODES.find((mode) => mode.id === id) ?? MODES[0]; }
export type UpscaleFactor = 2 | 4;
export function isPassThrough(params: ModeParams, ev: number): boolean {
  return ev === 0 && !params.upscale && params.denoise === 0 && params.sharpen === 0 &&
    params.clarity === 0 && params.autoLevels === 0 && params.whiteBalance === 0 &&
    params.lowLight === 0 && params.contrast === 0 && params.vibrance === 0 && params.aesthetic === 0;
}
