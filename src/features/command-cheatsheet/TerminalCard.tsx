/**
 * @file Details-page adapter around the shared command-code renderer.
 *
 * 共享命令代码渲染器的详情页适配组件。
 */
import { useTranslation } from "react-i18next";
import CommandCode from "./CommandCode";
import type { CommandLanguage } from "./command-highlight";

/**
 * Details-terminal shell: display/copy only, default to bash, omit the prompt for JSON.
 *
 * 详情页的终端展示壳；command 只用于显示和复制，language 默认 bash，JSON 不显示提示符。
 */
export default function TerminalCard({ command, language = "bash" }: { command: string; language?: CommandLanguage }) {
  const { t } = useTranslation("tools");
  return <section className="terminal-card" aria-label={t("cheatsheet.command")}>
    <CommandCode command={command} variant="expanded" prompt={language !== "json"} highlight language={language} />
  </section>;
}
