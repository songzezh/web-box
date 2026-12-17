/**
 * @file Shared EyeDropper API feature detection and screen color picking helper.
 *
 * 公共 EyeDropper 屏幕吸管特性检测与取色工具，在不支持的浏览器中优雅降级。
 */

export interface EyeDropperInstance {
  open: (options?: { signal?: AbortSignal }) => Promise<{ sRGBHex: string }>;
}

export type EyeDropperConstructor = new () => EyeDropperInstance;

export function getEyeDropperCtor(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { EyeDropper?: EyeDropperConstructor })
    .EyeDropper;
  return typeof ctor === "function" ? ctor : null;
}

export function isEyeDropperSupported(): boolean {
  return getEyeDropperCtor() !== null;
}

/**
 * Open the native EyeDropper and return the picked sRGB HEX string, or null if
 * unsupported / canceled by the user.
 *
 * 打开原生屏幕吸管并返回选取的 HEX 值；不支持或用户取消时返回 null。
 */
export async function pickScreenColor(): Promise<string | null> {
  const Ctor = getEyeDropperCtor();
  if (!Ctor) return null;
  try {
    const picker = new Ctor();
    const result = await picker.open();
    return result?.sRGBHex ?? null;
  } catch {
    return null;
  }
}
