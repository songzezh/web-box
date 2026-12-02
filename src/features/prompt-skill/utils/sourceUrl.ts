import { getSafeResourceUrl } from "../../../registry/index.ts";

/** Reuse the shared protocol/credential guard and require an explicit HTTP(S) address.
 * 复用共享协议与凭据校验，并要求显式 HTTP(S) 地址。
 * Keep the trimmed original string: URL parsing validates, but never rewrites the source.
 * 保留去除首尾空白后的原始地址：URL 解析仅用于校验，不改写来源路径或参数。
 * This is local syntax validation only; it never requests the referenced page.
 * 仅在本地验证格式，不请求来源页面。 */
export function isValidSourceUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return (
    /^https?:\/\/[^/?#]/i.test(trimmed) &&
    !/[\s\\]/u.test(trimmed) &&
    !Array.from(trimmed).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) &&
    Boolean(getSafeResourceUrl(trimmed)?.hostname)
  );
}
