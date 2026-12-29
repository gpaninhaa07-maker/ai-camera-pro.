// MODOS DE QUALIDADE: each mode is a set of strengths for the real pixel pipeline in engine.ts.
// Nothing here changes a label only: a mode with every strength at zero produces no processed file.

export type ModeId = "normal" | "nitida" | "hd" | "profissional" | "poucaLuz" | "super" | "esticada";

export type ModeParams = {
  /** Edge-preserving noise reduction, 0–1. */
  denoise: number;
  /** Unsharp mask amount, 0–1.5. */
  sharpen: number;
  /** Local contrast on a wide radius, 0–1. */
  clarity: number;
  /** How far the measured black and white points are stretched to the full range, 0–1. */
  autoLevels: number;
  /** How far a measured color cast is neutralised, 0–1. */
  whiteBalance: number;
  /** Shadow lift toward a normal mid-tone when the photo measures dark, 0–1. */
  lowLight: number;
  /** S-curve contrast, 0–1. */
  contrast: number;
  /** Saturation added to dull colors more than to vivid ones, 0–1. */
  vibrance: number;
  /** Strength of the soft, faded editorial look, 0–1. */
  aesthetic: number;
  /** Whether the mode enlarges the photo (2x or 4x). */
  upscale: boolean;
};

export type QualityMode = {
  id: ModeId;
  label: string;
  short: string;
  /** What the mode really does, in the person's words. */
  description: string;
  params: ModeParams;
};

const none: ModeParams = {
  denoise: 0,
  sharpen: 0,
  clarity: 0,
  autoLevels: 0,
  whiteBalance: 0,
  lowLight: 0,
  contrast: 0,
  vibrance: 0,
  aesthetic: 0,
  upscale: false,
};

export const MODES: readonly QualityMode[] = [
  {
    id: "normal",
    label: "Qualidade normal",
    short: "Normal",
    description: "Guarda a foto como a câmera entregou, sem nenhum ajuste.",
    params: none,
  },
  {
    id: "nitida",
    label: "Foto nítida",
    short: "Nítida",
    description: "Realça contornos e texturas com máscara de nitidez.",
    params: { ...none, sharpen: 0.9 },
  },
  {
    id: "hd",
    label: "Foto HD",
    short: "HD",
    description: "Limpa um pouco do ruído, realça detalhes e contraste local, e ajusta os níveis de luz.",
    params: { ...none, denoise: 0.25, sharpen: 0.6, clarity: 0.3, autoLevels: 0.3 },
  },
  {
    id: "profissional",
    label: "Foto profissional",
    short: "Profissional",
    description: "Corrige o tom das cores, equilibra luz e sombra, dá contraste e cores mais vivas.",
    params: { ...none, denoise: 0.2, sharpen: 0.45, clarity: 0.2, autoLevels: 0.8, whiteBalance: 0.6, contrast: 0.25, vibrance: 0.25 },
  },
  {
    id: "poucaLuz",
    label: "Foto com pouca luz",
    short: "Pouca luz",
    description: "Clareia as sombras conforme a luz medida na foto e reduz o ruído de fotos escuras.",
    params: { ...none, denoise: 0.8, sharpen: 0.3, autoLevels: 0.5, whiteBalance: 0.4, lowLight: 1, vibrance: 0.15 },
  },
  {
    id: "aesthetic",
    label: "Estética suave",
    short: "Estética",
    description: "Cores um pouco apagadas, contraste suave, sombras levantadas e um toque quente, inspirado em fotos editoriais.",
    params: { ...none, aesthetic: 1 },
  },
  {
    id: "super",
    label: "Super qualidade",
    short: "Super",
    description: "Melhora luz e cores com suavização mínima para preservar a textura natural da pele, cabelo e roupas.",
    // Keep fine texture: heavy bilateral denoising was making faces and fabrics look waxy.
    params: { ...none, denoise: 0.04, sharpen: 0.45, clarity: 0.08, autoLevels: 0.35, whiteBalance: 0.2, lowLight: 0.15, contrast: 0.1, vibrance: 0.12 },
  },
  {
    id: "esticada",
    label: "Foto esticada",
    short: "Esticada",
    description: "Aumenta a resolução em 2x ou 4x mantendo as proporções, com interpolação bicúbica e nitidez.",
    params: { ...none, denoise: 0.2, sharpen: 0.6, upscale: true },
  },
];

export function getMode(id: ModeId): QualityMode {
  return MODES.find((mode) => mode.id === id) ?? MODES[0];
}

export type UpscaleFactor = 2 | 4;

/** True when the mode, with this exposure setting, changes no pixel. */
export function isPassThrough(params: ModeParams, ev: number): boolean {
  return (
    ev === 0 &&
    !params.upscale &&
    params.denoise === 0 &&
    params.sharpen === 0 &&
    params.clarity === 0 &&
    params.autoLevels === 0 &&
    params.whiteBalance === 0 &&
    params.lowLight === 0 &&
    params.contrast === 0 &&
    params.vibrance === 0 &&
    params.aesthetic === 0
  );
}
