export type FlashSetting = "auto" | "on" | "off";
export const FLASH_ORDER: readonly FlashSetting[] = ["auto", "on", "off"];
export const FLASH_LABEL: Record<FlashSetting, string> = { auto: "Flash automático", on: "Flash ligado", off: "Flash desligado" };
export const FLASH_SHORT: Record<FlashSetting, string> = { auto: "Auto", on: "Ligado", off: "Desligado" };

export type TimerSetting = 0 | 3 | 10;
export const TIMER_ORDER: readonly TimerSetting[] = [0, 3, 10];

export function nextIn<T>(order: readonly T[], current: T): T {
  return order[(order.indexOf(current) + 1) % order.length];
}

/** Exposure compensation range, in stops. Applied to the photo's pixels after capture (see lib/processing). */
export const EV_MIN = -2;
export const EV_MAX = 2;

/** Rounds to a third of a stop, the step cameras use. */
export function snapEv(value: number): number {
  const snapped = Math.round(value * 3) / 3;
  return Math.abs(snapped) < 0.01 ? 0 : Math.max(EV_MIN, Math.min(EV_MAX, snapped));
}

export function formatEv(ev: number): string {
  if (ev === 0) return "0";
  return `${ev > 0 ? "+" : "−"}${Math.abs(ev).toFixed(1).replace(".", ",")}`;
}
