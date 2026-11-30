/**
 * Copy exact command text without a prompt using the injected Clipboard writer; missing
 * clipboard throws and denied writes reject to the caller.
 *
 * 只复制原始命令文本，不添加终端提示符。
 * @param command - Exact text written to the clipboard.
 *
 * 写入剪贴板的原文
 * @param clipboard - Injected Clipboard writer; omission throws.
 *
 * 注入的 Clipboard 写接口；省略时抛出异常
 * @returns Write-completion promise; unavailable/denied writes propagate failures.
 *
 * 写入完成的 Promise；不可用或写入被拒绝时向调用方传播异常
 */
export async function copyCommand(
  command: string,
  clipboard?: Pick<Clipboard, "writeText">,
) {
  if (!clipboard) throw new Error("Clipboard unavailable");
  await clipboard.writeText(command);
}
