// The one place the interface asks for a photo to be improved. Today a single engine answers: the on-device pipeline
// in lib/processing. A neural model (on-device or online) would be added here as another engine with the same
// contract, without touching camera, gallery or screens.

import { enhancePhoto, type EnhanceHooks, type EnhanceJob, type EnhanceResult } from "@/lib/processing/engine";

export type EngineInfo = {
  id: "device" | "neural";
  name: string;
  runsOn: "aparelho" | "internet";
  /** False means the engine is not part of this version; the interface never offers it as if it worked. */
  available: boolean;
  summary: string;
};

export const ENGINES: readonly EngineInfo[] = [
  {
    id: "device",
    name: "Processamento no aparelho",
    runsOn: "aparelho",
    available: true,
    summary:
      "Mede a luz, as cores e o ruído de cada foto e aplica as correções na placa gráfica do celular. Funciona sem internet e não envia a foto para lugar nenhum.",
  },
  {
    id: "neural",
    name: "Rede neural de super-resolução",
    runsOn: "internet",
    available: false,
    summary:
      "Modelos treinados que recriam detalhes que a câmera não registrou. Não faz parte desta versão: a ampliação atual usa interpolação bicúbica com nitidez, que não inventa detalhes.",
  },
];

export type { EnhanceHooks, EnhanceJob, EnhanceResult };

/** Improves a photo with the engine available in this version. */
export function enhance(job: EnhanceJob, hooks: EnhanceHooks): Promise<EnhanceResult> {
  return enhancePhoto(job, hooks);
}
