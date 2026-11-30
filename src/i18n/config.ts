/**
 * @file Language preference validation/persistence without browser-language detection.
 *
 * 不检测浏览器语言的语言偏好验证与持久化。
 */
/**
 * Dedicated language preference key, separate from theme and resource metadata.
 * 独立语言偏好键，与主题及资源元数据分开。
 */
export const LANGUAGE_STORAGE_KEY = 'web-box:language'
/**
 * Explicit supported-language list; storage validation accepts these identifiers only.
 * 显式支持的语言列表，存储验证仅接受这些标识。
 */
export const supportedLanguages = ['en', 'zh-CN'] as const
/**
 * Only English and Simplified Chinese are supported; defaults do not follow browser
 * language.
 *
 * 仅支持英文与简体中文；默认语言不根据浏览器语言自动推断。
 */
export type Language = typeof supportedLanguages[number]
/**
 * Read from injected storage or window.localStorage; absent, invalid or unreadable values
 * return English.
 *
 * 读取语言偏好；缺失、非法值或读取异常统一回退英文。
 * @param storage - Optional injected reader; defaults to window.localStorage.
 *
 * 可注入只读存储；省略时使用 window.localStorage
 * @returns Supported language identifier.
 *
 * 支持的语言标识
 */
export function readLanguage(storage?: Pick<Storage, 'getItem'>): Language {
  try {
    const saved = (storage ?? window.localStorage).getItem(LANGUAGE_STORAGE_KEY)
    return saved === 'zh-CN' || saved === 'en' ? saved : 'en'
  } catch { return 'en' }
}
/**
 * Persist supported language IDs through injected storage or window.localStorage; ignore
 * other IDs and tolerate write errors to keep in-memory switching usable.
 *
 * 保存支持的语言；忽略其他值并吞掉存储异常，语言切换仍可在内存中生效。
 * @param language - Language identifier reported by i18next.
 *
 * i18next 报告的语言标识
 * @param storage - Optional injected writer; defaults to window.localStorage.
 *
 * 可注入只写存储；省略时使用 window.localStorage
 */
export function persistLanguage(language: string, storage?: Pick<Storage, 'setItem'>) {
  if (language !== 'en' && language !== 'zh-CN') return
  try { (storage ?? window.localStorage).setItem(LANGUAGE_STORAGE_KEY, language) } catch { /* Keep in-memory preference when storage is restricted. 存储受限时保留内存中的偏好。 */ }
}
