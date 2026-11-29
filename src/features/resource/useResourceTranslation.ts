import { useTranslation } from "react-i18next";
import type { TOptions } from "i18next";
import messages from "../../i18n/resources/en/resources.json";
type Key = keyof typeof messages;
function isKey(key: string): key is Key {
  return Object.hasOwn(messages, key);
}
/** Data-driven menu/type keys are validated against the registered namespace. */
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
