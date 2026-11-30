/**
 * @file Typed resource translation adapter for dynamic menu/type keys; unknown keys use
 * an explicit defaultValue or throw.
 *
 * 动态菜单及类型键的资源翻译适配层；未知键使用显式 defaultValue，否则抛出异常。
 */
import { useTranslation } from "react-i18next";
import type { TOptions } from "i18next";
import messages from "../../i18n/resources/en/resources.json";
/**
 * Registered English resource-namespace keys used as the runtime validation set.
 *
 * 作为运行期验证集合的已注册英文资源命名空间键。
 */
type Key = keyof typeof messages;
/**
 * Narrow dynamic keys using own properties of the bundled English namespace.
 *
 * 通过内置英文命名空间自有属性收窄动态翻译键。
 */
function isKey(key: string): key is Key {
  return Object.hasOwn(messages, key);
}
/**
 * Data-driven menu/type keys are validated against the registered namespace.
 *
 * 根据已注册命名空间验证数据驱动的菜单与类型翻译键。
 */
export function useResourceTranslation() {
  const { t, i18n } = useTranslation("resources");
  return {
    i18n,
    t: (key: string, options: TOptions = {}): string => {
      if (!isKey(key)) {
        if (typeof options.defaultValue === "string")
          return options.defaultValue;
        throw new Error("Unknown Resource Library translation: " + key);
      }
      return t(key, options);
    },
  };
}
