/**
 * @file Pure in-memory, file-driven RESTful API Client workbench page.
 * Strictly zero browser persistence (no localStorage / sessionStorage / IndexedDB).
 * Supports Postman Collection v2.1 & Environment import/export, {{var}} substitution,
 * cURL import/export, raw response download, masked debug reports, and session history.
 *
 * RESTful API 调试工具主页面：纯内存、文件驱动架构，严禁任何本地持久化存储；
 * 支持 Postman 集合与环境导入导出、{{var}} 变量替换、cURL 导入导出、脱敏调试报告与会话内临时历史。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import EnvironmentModal from "./components/EnvironmentModal";
import ExportModal from "./components/ExportModal";
import ImportModal from "./components/ImportModal";
import RequestBuilder from "./components/RequestBuilder";
import ResponseViewer from "./components/ResponseViewer";
import WorkbenchSidebar from "./components/WorkbenchSidebar";
import {
  DEFAULT_CURL_OPTIONS,
  generateCurlCommand,
  type CurlGenerateOptions,
} from "./exporters/curlGenerator";
import { buildRawResponseFilename } from "./exporters/reportExporter";
import { useApiClientTranslation } from "./i18n";
import { parseImportedText } from "./parsers/requestImporter";
import { serializePostmanCollection } from "./parsers/postmanCollection";
import { serializePostmanEnvironment } from "./parsers/postmanEnvironment";
import type {
  ActiveRequestRef,
  ApiCollection,
  ApiEnvironment,
  ApiRequest,
  ApiResponseData,
  CollectionFolder,
  CollectionRequestItem,
  ExportModalTab,
  SessionHistoryItem,
  VariableItem,
} from "./types";
import {
  findFirstRequestRef,
  findRequestInNodes,
  insertNodeIntoFolder,
  removeNodeFromNodes,
  updateRequestInNodes,
} from "./utils/collectionTree";
import {
  copyToClipboard,
  downloadBlob,
  downloadTextFile,
  sanitizeFilename,
} from "./utils/formatters";
import {
  cloneRequest,
  createEmptyCollection,
  createEmptyEnvironment,
  createEmptyRequest,
  createId,
} from "./utils/id";
import { executeApiRequest } from "./utils/requestExecutor";
import { buildVariableScope } from "./utils/variables";
import "./api-client.css";

const MAX_HISTORY_ITEMS = 100;

export default function ApiClientPage() {
  const copy = useCatalogTranslation();
  const { t } = useApiClientTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly pure in-memory session state
  const [collections, setCollections] = useState<ApiCollection[]>([]);
  const [environments, setEnvironments] = useState<ApiEnvironment[]>([]);
  const [activeEnvId, setActiveEnvId] = useState<string | null>(null);
  const [activeRef, setActiveRef] = useState<ActiveRequestRef | null>(null);
  const [request, setRequest] = useState<ApiRequest>(() =>
    createEmptyRequest(),
  );
  const [response, setResponse] = useState<ApiResponseData | null>(null);
  const [history, setHistory] = useState<SessionHistoryItem[]>([]);
  const [timeoutSec, setTimeoutSec] = useState<number>(30);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [hasUnexportedChanges, setHasUnexportedChanges] =
    useState<boolean>(false);

  // Workbench UI state (also pure in-memory)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [splitPercent, setSplitPercent] = useState<number>(48);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [envModalState, setEnvModalState] = useState<{
    tab: "environments" | "collection";
    collectionId?: string;
  } | null>(null);
  const [exportModalTab, setExportModalTab] = useState<ExportModalTab | null>(
    null,
  );
  // In-memory session preference for cURL dialect & formatting options (zero persistence)
  const [curlOptions, setCurlOptions] = useState<Required<CurlGenerateOptions>>(
    () => ({ ...DEFAULT_CURL_OPTIONS }),
  );

  const abortControllerRef = useRef<AbortController | null>(null);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);

  const activeEnvironment = useMemo(
    () => environments.find((e) => e.id === activeEnvId) ?? null,
    [environments, activeEnvId],
  );

  const activeCollection = useMemo(() => {
    const colId =
      envModalState?.collectionId ?? activeRef?.collectionId ?? null;
    if (!colId) return collections[0] ?? null;
    return collections.find((c) => c.id === colId) ?? null;
  }, [collections, activeRef, envModalState]);

  const effectiveCollectionForScope = useMemo(() => {
    if (!activeRef) return null;
    return collections.find((c) => c.id === activeRef.collectionId) ?? null;
  }, [collections, activeRef]);

  const variableScope = useMemo(
    () => buildVariableScope(activeEnvironment, effectiveCollectionForScope),
    [activeEnvironment, effectiveCollectionForScope],
  );

  // Guard against accidental tab close / reload when unexported changes exist
  useEffect(() => {
    if (!hasUnexportedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnexportedChanges]);

  // Abort any in-flight request if user navigates away from the tool
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleChangeRequest = useCallback(
    (updater: (prev: ApiRequest) => ApiRequest) => {
      const next = updater(request);
      setHasUnexportedChanges(true);
      setRequest(next);
      if (activeRef) {
        setCollections((cols) =>
          cols.map((col) =>
            col.id === activeRef.collectionId
              ? {
                  ...col,
                  items: updateRequestInNodes(
                    col.items,
                    activeRef.itemId,
                    () => next,
                  ),
                }
              : col,
          ),
        );
      }
    },
    [request, activeRef],
  );

  const handleSend = useCallback(async () => {
    if (isSending) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsSending(true);

    try {
      const result = await executeApiRequest({
        request,
        scope: variableScope,
        timeoutMs: timeoutSec * 1000,
        signal: controller.signal,
      });

      setResponse(result.response);

      const historyEntry: SessionHistoryItem = {
        id: createId("hist"),
        timestamp: result.response.timestamp,
        collectionId: activeRef?.collectionId ?? null,
        requestId: activeRef?.itemId ?? null,
        requestSnapshot: cloneRequest(request),
        executed: result.executed,
        response: result.response,
      };
      setHistory((prev) => [historyEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsSending(false);
    }
  }, [isSending, request, variableScope, timeoutSec, activeRef]);

  const handleCancel = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  // Global Ctrl / Cmd + Enter shortcut to send active request
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        importModalOpen ||
        envModalState !== null ||
        exportModalTab !== null
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!isSending) {
          void handleSend();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importModalOpen, envModalState, exportModalTab, isSending, handleSend]);

  // Import text dispatcher (Postman Collection v2.1 / Environment / cURL)
  const handleImportText = useCallback(
    (rawText: string): boolean => {
      try {
        const outcome = parseImportedText(rawText);
        if (outcome.kind === "postman-collection") {
          setCollections((prev) => [...prev, outcome.collection]);
          setHasUnexportedChanges(true);
          toast.success(
            t("importSuccessCollection", {
              name: outcome.collection.name,
              count: outcome.requestCount,
            }),
          );
          if (outcome.ignoredScriptCount > 0) {
            toast.info(
              t("importIgnoredScripts", { count: outcome.ignoredScriptCount }),
            );
          }
          const first = findFirstRequestRef([outcome.collection]);
          if (first) {
            setActiveRef({
              collectionId: first.collectionId,
              itemId: first.itemId,
            });
            setRequest(cloneRequest(first.request));
            setResponse(null);
          }
          return true;
        }

        if (outcome.kind === "postman-environment") {
          setEnvironments((prev) => [...prev, outcome.environment]);
          setActiveEnvId(outcome.environment.id);
          setHasUnexportedChanges(true);
          toast.success(
            t("importSuccessEnvironment", {
              name: outcome.environment.name,
              count: outcome.variableCount,
            }),
          );
          return true;
        }

        if (outcome.kind === "curl" || outcome.kind === "powershell") {
          setActiveRef(null);
          setRequest(outcome.request);
          setResponse(null);
          setHasUnexportedChanges(true);

          const formatLabel =
            outcome.kind === "powershell"
              ? `PowerShell (${outcome.cmdlet})`
              : outcome.dialect === "cmd"
                ? t("exportCurlTargetCmd")
                : outcome.dialect === "powershell"
                  ? t("exportCurlTargetPowershell")
                  : t("exportCurlTargetBash");

          toast.success(
            t("importSuccessRequestFormat", { format: formatLabel }),
          );

          if (outcome.warnings.filePlaceholders.length > 0) {
            toast.info(
              t("importWarnFilePlaceholders", {
                files: outcome.warnings.filePlaceholders.join(", "),
              }),
            );
          }
          if (outcome.warnings.forbiddenHeaders.length > 0) {
            toast.info(
              t("importWarnForbiddenHeaders", {
                headers: outcome.warnings.forbiddenHeaders.join(", "),
              }),
            );
          }
          return true;
        }

        return false;
      } catch (err) {
        toast.error(
          t("importFailed", {
            reason: err instanceof Error ? err.message : String(err),
          }),
        );
        return false;
      }
    },
    [t],
  );

  const handleImportFiles = useCallback(
    (files: FileList) => {
      for (const file of Array.from(files)) {
        const reader = new FileReader();
        reader.onload = () => {
          const text = typeof reader.result === "string" ? reader.result : "";
          handleImportText(text);
        };
        reader.onerror = () => {
          toast.error(t("importFailed", { reason: file.name }));
        };
        reader.readAsText(file);
      }
    },
    [handleImportText, t],
  );

  // Collection CRUD handlers
  const handleCreateCollection = () => {
    const col = createEmptyCollection(
      `${t("newCollection")} ${collections.length + 1}`,
    );
    setCollections((prev) => [...prev, col]);
    setHasUnexportedChanges(true);
    toast.success(t("toastCollectionCreated", { name: col.name }));
  };

  const handleRemoveCollection = (collectionId: string) => {
    const target = collections.find((c) => c.id === collectionId);
    setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    if (activeRef?.collectionId === collectionId) {
      setActiveRef(null);
    }
    setHasUnexportedChanges(true);
    if (target) {
      toast.info(t("toastCollectionRemoved", { name: target.name }));
    }
  };

  const handleExportCollectionDirect = (collectionId: string) => {
    const col = collections.find((c) => c.id === collectionId);
    if (!col) return;
    const json = serializePostmanCollection(col);
    const filename = `${sanitizeFilename(col.name, "collection")}.postman_collection.json`;
    downloadTextFile(json, filename, "application/json;charset=utf-8");
    setHasUnexportedChanges(false);
    toast.success(t("exportDownloaded", { filename }));
  };

  const handleAddRequestToCollection = (
    collectionId: string,
    folderId: string | null,
  ) => {
    const newReq = createEmptyRequest({ name: t("newRequest") });
    const newNode: CollectionRequestItem = {
      id: createId("item"),
      kind: "request",
      request: newReq,
    };
    setCollections((prev) =>
      prev.map((col) =>
        col.id === collectionId
          ? {
              ...col,
              items: insertNodeIntoFolder(col.items, folderId, newNode),
            }
          : col,
      ),
    );
    setActiveRef({ collectionId, itemId: newNode.id });
    setRequest(cloneRequest(newReq));
    setResponse(null);
    setHasUnexportedChanges(true);
  };

  const handleAddFolderToCollection = (
    collectionId: string,
    parentFolderId: string | null,
  ) => {
    const folder: CollectionFolder = {
      id: createId("fld"),
      kind: "folder",
      name: t("newFolder"),
      items: [],
    };
    setCollections((prev) =>
      prev.map((col) =>
        col.id === collectionId
          ? {
              ...col,
              items: insertNodeIntoFolder(col.items, parentFolderId, folder),
            }
          : col,
      ),
    );
    setHasUnexportedChanges(true);
  };

  const handleDeleteNode = (collectionId: string, nodeId: string) => {
    setCollections((prev) =>
      prev.map((col) =>
        col.id === collectionId
          ? { ...col, items: removeNodeFromNodes(col.items, nodeId) }
          : col,
      ),
    );
    if (
      activeRef?.collectionId === collectionId &&
      activeRef.itemId === nodeId
    ) {
      setActiveRef(null);
    }
    setHasUnexportedChanges(true);
  };

  const handleSelectRequest = (collectionId: string, itemId: string) => {
    const col = collections.find((c) => c.id === collectionId);
    if (!col) return;
    const found = findRequestInNodes(col.items, itemId);
    if (!found) return;
    setActiveRef({ collectionId, itemId });
    setRequest(cloneRequest(found));
    setResponse(null);
  };

  const handleNewScratchRequest = () => {
    setActiveRef(null);
    setRequest(createEmptyRequest({ name: t("newRequest") }));
    setResponse(null);
  };

  const handleSaveScratchToCollection = () => {
    let targetCollection = collections[0];
    const reqClone = cloneRequest(request);
    const newItem: CollectionRequestItem = {
      id: createId("item"),
      kind: "request",
      request: reqClone,
    };

    if (!targetCollection) {
      targetCollection = createEmptyCollection(`${t("newCollection")} 1`, {
        items: [newItem],
      });
      setCollections([targetCollection]);
    } else {
      const targetId = targetCollection.id;
      setCollections((prev) =>
        prev.map((col) =>
          col.id === targetId
            ? { ...col, items: [...col.items, newItem] }
            : col,
        ),
      );
    }
    setActiveRef({ collectionId: targetCollection.id, itemId: newItem.id });
    setHasUnexportedChanges(true);
    toast.success(t("toastRequestSaved", { name: reqClone.name }));
  };

  // Environment CRUD handlers
  const handleCreateEnvironment = (): string => {
    const env = createEmptyEnvironment(
      `${t("envNewName")} ${environments.length + 1}`,
    );
    setEnvironments((prev) => [...prev, env]);
    setActiveEnvId(env.id);
    setHasUnexportedChanges(true);
    toast.success(t("toastEnvCreated", { name: env.name }));
    return env.id;
  };

  const handleUpdateEnvironment = (
    envId: string,
    updater: (env: ApiEnvironment) => ApiEnvironment,
  ) => {
    setEnvironments((prev) =>
      prev.map((e) => (e.id === envId ? updater(e) : e)),
    );
    setHasUnexportedChanges(true);
  };

  const handleDeleteEnvironment = (envId: string) => {
    const target = environments.find((e) => e.id === envId);
    setEnvironments((prev) => prev.filter((e) => e.id !== envId));
    if (activeEnvId === envId) {
      setActiveEnvId(null);
    }
    setHasUnexportedChanges(true);
    if (target) {
      toast.info(t("toastEnvRemoved", { name: target.name }));
    }
  };

  const handleExportEnvironmentDirect = (envId: string) => {
    const env = environments.find((e) => e.id === envId);
    if (!env) return;
    const json = serializePostmanEnvironment(env);
    const filename = `${sanitizeFilename(env.name, "environment")}.postman_environment.json`;
    downloadTextFile(json, filename, "application/json;charset=utf-8");
    setHasUnexportedChanges(false);
    toast.success(t("exportDownloaded", { filename }));
  };

  const handleUpdateCollectionVariables = (
    collectionId: string,
    nextVars: VariableItem[],
  ) => {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId ? { ...c, variables: nextVars } : c,
      ),
    );
    setHasUnexportedChanges(true);
  };

  // Session History handlers
  const handleSelectHistory = (item: SessionHistoryItem) => {
    setActiveRef(null);
    setRequest(cloneRequest(item.requestSnapshot));
    setResponse(item.response);
    toast.info(t("toastHistoryRestored"));
  };

  const handleDeleteHistory = (historyId: string) => {
    setHistory((prev) => prev.filter((h) => h.id !== historyId));
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  // Response actions
  const handleCopyBody = async (text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) toast.success(t("exportCopied"));
    else toast.error(t("exportCopyFailed"));
  };

  const handleCopyHeader = async (key: string, value: string) => {
    const ok = await copyToClipboard(`${key}: ${value}`);
    if (ok) toast.success(t("exportCopied"));
    else toast.error(t("exportCopyFailed"));
  };

  const handleDownloadRawResponse = () => {
    if (!response) return;
    const filename = buildRawResponseFilename(
      request.name,
      response.contentType,
    );
    if (response.bodyBlob) {
      downloadBlob(response.bodyBlob, filename);
    } else {
      downloadTextFile(
        response.bodyText,
        filename,
        response.contentType || "text/plain;charset=utf-8",
      );
    }
    toast.success(t("exportDownloaded", { filename }));
  };

  const handleQuickCopyCurl = async () => {
    const cmd = generateCurlCommand(request, variableScope, curlOptions);
    const ok = await copyToClipboard(cmd);
    if (ok) {
      const dialect =
        curlOptions.target === "cmd"
          ? t("exportCurlTargetCmd")
          : curlOptions.target === "powershell"
            ? t("exportCurlTargetPowershell")
            : t("exportCurlTargetBash");
      toast.success(t("exportCurlCopiedDialect", { dialect }));
    } else {
      toast.error(t("exportCopyFailed"));
    }
  };

  // Draggable vertical splitter between Request Builder and Response Viewer
  const handleSplitterPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const container = splitContainerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const handleMove = (moveEvent: PointerEvent) => {
      const offsetY = moveEvent.clientY - rect.top;
      const pct = Math.min(76, Math.max(24, (offsetY / rect.height) * 100));
      setSplitPercent(pct);
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const handleToggleSidebar = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 960) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarCollapsed((v) => !v);
    }
  };

  return (
    <ToolPageLayout
      title={copy.tool("api-client", "name")}
      description={copy.tool("api-client", "description")}
      className="ac-page"
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div
        className={`ac-workbench${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}
      >
        {mobileSidebarOpen && (
          <div
            className="ac-mobile-backdrop"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <WorkbenchSidebar
          collections={collections}
          history={history}
          activeRef={activeRef}
          onOpenImport={() => setImportModalOpen(true)}
          onDropFiles={handleImportFiles}
          onCreateCollection={handleCreateCollection}
          onRemoveCollection={handleRemoveCollection}
          onExportCollection={handleExportCollectionDirect}
          onOpenCollectionVars={(colId) =>
            setEnvModalState({ tab: "collection", collectionId: colId })
          }
          onAddRequest={handleAddRequestToCollection}
          onAddFolder={handleAddFolderToCollection}
          onDeleteNode={handleDeleteNode}
          onSelectRequest={handleSelectRequest}
          onNewScratchRequest={handleNewScratchRequest}
          onSelectHistory={handleSelectHistory}
          onDeleteHistory={handleDeleteHistory}
          onClearHistory={handleClearHistory}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div className="ac-main-split" ref={splitContainerRef}>
          <div
            className="ac-split-top"
            style={{ flexBasis: `${splitPercent}%` }}
          >
            <RequestBuilder
              request={request}
              isLinkedToCollection={activeRef !== null}
              environments={environments}
              activeEnvId={activeEnvId}
              scope={variableScope}
              timeoutSec={timeoutSec}
              isSending={isSending}
              sidebarCollapsed={sidebarCollapsed}
              onToggleSidebar={handleToggleSidebar}
              onChangeRequest={handleChangeRequest}
              onSaveToCollection={handleSaveScratchToCollection}
              onSelectEnvironment={setActiveEnvId}
              onOpenEnvModal={() => setEnvModalState({ tab: "environments" })}
              curlTarget={curlOptions.target}
              onQuickCopyCurl={() => void handleQuickCopyCurl()}
              onOpenExportModal={(tabKey) => setExportModalTab(tabKey)}
              onChangeTimeoutSec={setTimeoutSec}
              onSend={() => void handleSend()}
              onCancel={handleCancel}
              onNotify={(kind, message) => {
                if (kind === "success") toast.success(message);
                else if (kind === "warning") toast.warning(message);
                else if (kind === "error") toast.error(message);
                else toast.info(message);
              }}
            />
          </div>

          <div
            className="ac-resizer"
            role="separator"
            aria-orientation="horizontal"
            aria-valuenow={Math.round(splitPercent)}
            aria-valuemin={24}
            aria-valuemax={76}
            tabIndex={0}
            onPointerDown={handleSplitterPointerDown}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setSplitPercent((p) => Math.max(24, p - 4));
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setSplitPercent((p) => Math.min(76, p + 4));
              }
            }}
          >
            <span className="ac-resizer-grip" aria-hidden="true" />
          </div>

          <div className="ac-split-bottom">
            <ResponseViewer
              response={response}
              isSending={isSending}
              onCopyBody={(text) => void handleCopyBody(text)}
              onCopyHeader={(k, v) => void handleCopyHeader(k, v)}
              onDownloadRaw={handleDownloadRawResponse}
              onOpenReportExport={() => setExportModalTab("report")}
              onOpenCurlExport={() => setExportModalTab("curl")}
            />
          </div>
        </div>
      </div>

      {importModalOpen && (
        <ImportModal
          onImportText={handleImportText}
          onImportFiles={handleImportFiles}
          onClose={() => setImportModalOpen(false)}
        />
      )}

      {envModalState && (
        <EnvironmentModal
          initialTab={envModalState.tab}
          environments={environments}
          activeEnvId={activeEnvId}
          activeCollection={activeCollection}
          onSelectEnvironment={setActiveEnvId}
          onCreateEnvironment={handleCreateEnvironment}
          onUpdateEnvironment={handleUpdateEnvironment}
          onDeleteEnvironment={handleDeleteEnvironment}
          onExportEnvironment={handleExportEnvironmentDirect}
          onUpdateCollectionVariables={handleUpdateCollectionVariables}
          onClose={() => setEnvModalState(null)}
        />
      )}

      {exportModalTab && (
        <ExportModal
          initialTab={exportModalTab}
          request={request}
          response={response}
          collections={collections}
          activeCollectionId={
            activeRef?.collectionId ?? collections[0]?.id ?? null
          }
          environments={environments}
          activeEnvId={activeEnvId}
          scope={variableScope}
          curlOptions={curlOptions}
          onChangeCurlOptions={(patch) =>
            setCurlOptions((prev) => ({ ...prev, ...patch }))
          }
          onExported={(kind, filename) => {
            if (kind === "collection" || kind === "environment") {
              setHasUnexportedChanges(false);
            }
            toast.success(t("exportDownloaded", { filename }));
          }}
          onCopied={(ok, customMessage) => {
            if (ok) toast.success(customMessage ?? t("exportCopied"));
            else toast.error(t("exportCopyFailed"));
          }}
          onClose={() => setExportModalTab(null)}
        />
      )}
    </ToolPageLayout>
  );
}
