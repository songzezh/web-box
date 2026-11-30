/**
 * @file Register five bilingual namespaces, development diagnostics and language-change
 * side effects.
 *
 * 国际化入口：注册中英文五组 namespace、开发期缺失检查与语言变更副作用。
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { readLanguage, persistLanguage } from './config'
import en_common from './resources/en/common.json'
import en_navigation from './resources/en/navigation.json'
import en_categories from './resources/en/categories.json'
import en_resources from './resources/en/resources.json'
import en_tools from './resources/en/tools.json'
import zh_common from './resources/zh-CN/common.json'
import zh_navigation from './resources/zh-CN/navigation.json'
import zh_categories from './resources/zh-CN/categories.json'
import zh_resources from './resources/zh-CN/resources.json'
import zh_tools from './resources/zh-CN/tools.json'
/**
 * Bundled namespace dictionaries; keep English/Chinese key sets aligned and preserve
 * interpolation placeholders.
 * 内置命名空间词典；保持中英文键集合一致并保留插值占位符。
 */
export const resources = {
  en: { common: en_common, navigation: en_navigation, categories: en_categories, resources: en_resources, tools: en_tools },
  'zh-CN': { common: zh_common, navigation: zh_navigation, categories: zh_categories, resources: zh_resources, tools: zh_tools },
}

/*
 * Report incomplete Chinese copy even when the English fallback would hide it.
 *
 * 即使英文回退会掩盖缺失，也报告不完整的中文文案。
 */
if (import.meta.env.DEV) {
  for (const namespace of Object.keys(resources.en) as (keyof typeof resources.en)[]) {
    const translated = new Set(Object.keys(resources['zh-CN'][namespace]).map(key => key.replace(/_(one|other)$/, '')))
    for (const key of Object.keys(resources.en[namespace])) {
      if (!translated.has(key.replace(/_(one|other)$/, ''))) console.warn(`[i18n] Missing zh-CN translation: ${namespace}:${key}`)
    }
  }
}
/*
 * Persist language changes centrally and synchronize HTML lang for assistive technology.
 *
 * 所有语言切换统一在此持久化，并同步辅助技术使用的 HTML lang。
 */
i18n.on('languageChanged', language => {
  persistLanguage(language)
  if (typeof document !== 'undefined') document.documentElement.lang = language
})
/*
 * Load bundled JSON synchronously; dots are part of complete keys and missing copy falls
 * back to English.
 *
 * 翻译 JSON 随模块静态加载并同步初始化；点号是完整键名的一部分，缺失文案回退英文。
 */
/*
 * React escapes rendered text, so disable extra i18next interpolation escaping.
 *
 * React 已负责文本转义，因此关闭 i18next 的额外插值转义。
 */
void i18n.use(initReactI18next).init({
  resources, lng: readLanguage(), fallbackLng: 'en', supportedLngs: ['en', 'zh-CN'],
  defaultNS: 'common', keySeparator: false, initAsync: false,
  interpolation: { escapeValue: false },
  saveMissing: import.meta.env.DEV,
  missingKeyHandler: (_languages, namespace, key) => {
    console.warn(`[i18n] Missing translation: ${namespace}:${key}`)
  },
})
export default i18n
