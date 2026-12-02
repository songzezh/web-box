/** Import into an unsaved draft only; preserve bytes decoded as UTF-8 and original newlines.
 * 只导入未保存草稿，保留文件名与原始换行，不改写 Markdown。 */
export async function importMarkdown(file: {
  name: string;
  size: number;
  text: () => Promise<string>;
}) {
  if (!/\.(md|markdown)$/i.test(file.name))
    throw new Error("Select a .md or .markdown file / 请选择 Markdown 文件");
  if (file.size > 2 * 1024 * 1024)
    throw new Error("Markdown file exceeds 2 MiB / 文件超过 2 MiB");
  let content: string;
  try {
    content = await file.text();
  } catch {
    throw new Error("Unable to read Markdown file / 文件读取失败");
  }
  if (!content.trim() || content.includes("\0"))
    throw new Error("Invalid or empty Markdown / 无效或空白文档");
  return { fileName: file.name, content };
}
