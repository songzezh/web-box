/**
 * @file Preview bookmark imports or confirmed backup replacement; export
 * all/current/favorite/selected resources through local downloads. JSON preserves file
 * bytes; HTML/CSV do not.
 *
 * 预览书签导入或确认后的备份替换；通过本地下载导出全部、当前、收藏或选中资源。JSON 保留文件内容，HTML/CSV 不保留。
 */
import { useRef, useState } from "react";
import { useResourceTranslation } from "../useResourceTranslation";
import type { Library, ParsedBookmarks, Resource } from "../types";
import { parseBookmarks } from "../bookmarkParser";
import { importBookmarks } from "../domain";
import { commitLibrary } from "../repository";
import { createBackup, parseBackup, restoreBackup } from "../backup";
import type { Backup } from "../backup";
import { download, exportCsv, exportHtml, subsetLibrary } from "../exporter";
import { Modal } from "./Modal";
/**
 * Preview imports against the supplied snapshot; no write occurs until confirmation. HTML
 * merges/skips duplicates, while JSON restore replaces metadata after explicit
 * confirmation and stages binary files. close cancels/unmounts.
 *
 * 基于传入快照预览导入，确认前不写入。HTML 合并或跳过重复项，JSON 恢复须显式确认，先暂存二进制文件再替换元数据；close 取消并卸载。
 */
export function ResourceImportDialog({
  db,
  close,
}: {
  db: Library;
  close: () => void;
}) {
  const { t, i18n } = useResourceTranslation();
  const [space, setSpace] = useState("general");
  const [strategy, setStrategy] = useState<"merge" | "skip">("merge");
  const [parsed, setParsed] = useState<ParsedBookmarks>();
  const [backup, setBackup] = useState<Backup>();
  const [file, setFile] = useState("");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<string>();
  const [restore, setRestore] = useState(false);
  const [busy, setBusy] = useState(false);
  const readSequence = useRef(0);
  /*
   * Increment the read sequence before awaiting file text so a late result from a
   * previously selected file cannot replace the current preview.
   * 等待文件文本前递增读取序号，防止先前所选文件的迟到结果覆盖当前预览。
   */
  async function select(file: File) {
    const sequence = ++readSequence.current;
    setError("");
    setParsed(undefined);
    setBackup(undefined);
    setSummary(undefined);
    setFile(file.name);
    setRestore(false);
    try {
      if (!file.name.toLowerCase().endsWith(".json") && file.size > 20000000)
        throw new Error(t("lib.fileTooLarge"));
      const text = await file.text();
      if (sequence !== readSequence.current) return;
      if (file.name.toLowerCase().endsWith(".json")) {
        const value: unknown = JSON.parse(text);
        setBackup(parseBackup(value));
      } else {
        const result = parseBookmarks(text);
        setParsed(result);
        const root =
          result.folders.find((f) => f.path.length === 1)?.path[0] ?? "";
        if (/Software Engineer/i.test(root)) setSpace("software-engineering");
        else if (/Photograph/i.test(root)) setSpace("photography");
        else if (/Daily Life/i.test(root)) setSpace("daily-life");
      }
    } catch (e) {
      if (sequence === readSequence.current)
        setError(t("lib.invalidImport") + " " + String(e));
    }
  }
  /*
   * Derive a cloned draft for preview only; the confirmation handler is the persistence
   * boundary.
   * 仅派生克隆草稿用于预览，确认处理器才是持久化边界。
   */
  const preview = parsed
    ? importBookmarks(db, parsed, space, file, strategy)
    : undefined;
  return (
    <Modal title={t("lib.import")} close={close}>
      <div className="rl-form">
        <label>
          {t("lib.selectFile")}
          <input
            type="file"
            accept=".html,.htm,.json"
            onChange={(e) => {
              if (e.target.files?.[0]) void select(e.target.files[0]);
            }}
          />
        </label>
        {file && <p>{file}</p>}
        {parsed && preview && (
          <>
            <label>
              {t("lib.targetSpace")}
              <select value={space} onChange={(e) => setSpace(e.target.value)}>
                {db.spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {i18n.resolvedLanguage === "zh-CN"
                      ? (s.name.zh ?? s.name.en)
                      : s.name.en}
                  </option>
                ))}
              </select>
            </label>
            <dl className="rl-stats">
              {[
                ["folders", parsed.folders.length],
                ["originalCount", parsed.total],
                ["newCount", preview.summary.added],
                ["duplicates", preview.summary.duplicates],
                ["invalidCount", parsed.invalid],
              ].map(([key, value]) => (
                <div key={key}>
                  <dt>{t("lib." + key)}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <details>
              <summary>{t("lib.folderPreview")}</summary>
              <ul className="rl-import-tree">
                {parsed.folders.map((f, i) => (
                  <li
                    key={i}
                    style={{
                      marginInlineStart: Math.max(0, f.path.length - 1) * 12,
                    }}
                  >
                    {f.path.at(-1)}
                  </li>
                ))}
              </ul>
            </details>
            <label>
              {t("lib.strategy")}
              <select
                value={strategy}
                onChange={(e) =>
                  setStrategy(e.target.value as "merge" | "skip")
                }
              >
                <option value="merge">{t("lib.mergeDuplicates")}</option>
                <option value="skip">{t("lib.skipDuplicates")}</option>
              </select>
            </label>
          </>
        )}
        {backup && (
          <>
            <p>
              {t("lib.backupPreview", {
                count: backup.library.resources.length,
              })}
            </p>
            <p>{t("lib.restoreWarning")}</p>
            <label className="rl-check">
              <input
                type="checkbox"
                checked={restore}
                onChange={(e) => setRestore(e.target.checked)}
              />
              {t("lib.confirmRestore")}
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {summary ? (
          <p role="status">{summary}</p>
        ) : (
          <footer>
            <button onClick={close} disabled={busy}>
              {t("lib.cancel")}
            </button>
            <button
              className="rl-primary"
              disabled={busy || (!preview && !(backup && restore))}
              onClick={async () => {
                if (busy) return;
                setBusy(true);
                try {
                  if (backup && restore) {
                    await restoreBackup(backup);
                    setSummary(t("lib.restored"));
                  } else if (preview) {
                    commitLibrary(preview.db);
                    setSummary(t("lib.importSummary", preview.summary));
                  }
                  setParsed(undefined);
                  setBackup(undefined);
                } catch (e) {
                  setError(String(e));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {t("lib.confirmImport")}
            </button>
          </footer>
        )}
      </div>
    </Modal>
  );
}
/**
 * Export all/current/favorite/selected resources from db; current and selected come from
 * the parent view. JSON includes referenced bytes, while HTML/CSV omit library-only
 * details; errors remain in the dialog.
 *
 * 从 db 导出全部、当前、收藏或选中资源，current 与 selected 来自父级视图。JSON 包含引用文件内容，HTML/CSV 省略资源库专有信息；错误保留在对话框内。
 */
export function ResourceExportDialog({
  db,
  current,
  selected,
  close,
}: {
  db: Library;
  current: Resource[];
  selected: string[];
  close: () => void;
}) {
  const { t } = useResourceTranslation();
  const [format, setFormat] = useState("json");
  const [scope, setScope] = useState("all");
  const [error, setError] = useState("");
  const resources =
    scope === "all"
      ? db.resources
      : scope === "current"
        ? current
        : scope === "favorites"
          ? db.resources.filter((r) =>
              db.favorites.some(
                (f) => f.entityType === "resource" && f.entityId === r.id,
              ),
            )
          : db.resources.filter((r) => selected.includes(r.id));
  return (
    <Modal title={t("lib.export")} close={close}>
      <div className="rl-form">
        <label>
          {t("lib.format")}
          <select value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="json">Web Box JSON</option>
            <option value="html">Chrome Bookmarks HTML</option>
            <option value="csv">CSV</option>
          </select>
        </label>
        <label>
          {t("lib.scope")}
          <select value={scope} onChange={(e) => setScope(e.target.value)}>
            {["all", "current", "favorites", "selected"].map((x) => (
              <option key={x} value={x}>
                {t("lib." + x)}
              </option>
            ))}
          </select>
        </label>
        <p>{t("lib.exportCount", { count: resources.length })}</p>
        <p>{t(format === "json" ? "lib.jsonNotice" : "lib.lossyNotice")}</p>
        {error && <p role="alert">{error}</p>}
        <button
          className="rl-primary"
          onClick={async () => {
            try {
              const value =
                format === "json"
                  ? JSON.stringify(
                      await createBackup(subsetLibrary(db, resources)),
                      null,
                      2,
                    )
                  : format === "html"
                    ? exportHtml(db, resources)
                    : exportCsv(db, resources);
              download(
                value,
                "web-box-resources." + format,
                format === "html"
                  ? "text/html"
                  : format === "csv"
                    ? "text/csv;charset=utf-8"
                    : "application/json",
              );
            } catch (e) {
              setError(String(e));
            }
          }}
        >
          {t("lib.download")}
        </button>
      </div>
    </Modal>
  );
}
