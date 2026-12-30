/**
 * @file Pure in-memory, DEV-only Resource Maintenance Mode hook.
 * Strictly guarded by `import.meta.env.DEV`: in production builds, all entry points,
 * keyboard shortcuts, URL query triggers, beforeunload listeners, and save calls
 * are completely disabled and tree-shaken. Zero localStorage / sessionStorage / IndexedDB.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ResourceLink,
  ResourceLinkStatus,
  ResourceScope,
} from "../../../types/resource.ts";
import {
  addLinkToScopes,
  cloneScopes,
  deleteLinksFromScopes,
  getDirtyScopeIds,
  isEditableKeyboardTarget,
  pruneEmptyCategoriesInScope,
  removeEmptyCategoryNode,
  shouldEnableMaintainFromUrl,
  updateLinkStatusInScopes,
  type AddLinkErrorCode,
  type AddResourceInput,
  type AddResourceTarget,
  type EmptyCategoryTarget,
  type LinkDeleteTarget,
  type LinkStatusTarget,
  type MaintenanceUndoEntry,
} from "./resourceMaintenanceDomain.ts";

const RESOURCE_DEV_SAVE_ENDPOINT = "/__dev/resource-save";

export interface MaintenanceSaveResult {
  ok: boolean;
  updatedCount: number;
  error?: string;
}

export interface UseResourceMaintenanceResult {
  /** Whether dev maintenance mode capability is available (always false in prod). */
  isDevAvailable: boolean;
  /** Whether maintenance mode is currently active. */
  isMaintenanceMode: boolean;
  /** Active in-memory scopes (equals sourceScopes when idle or in prod). */
  scopes: readonly ResourceScope[];
  /** List of scope IDs with unsaved in-memory changes. */
  dirtyScopeIds: string[];
  /** Total added links across pending undo stack. */
  addedCount: number;
  /** Total deleted links across pending undo stack. */
  deletedCount: number;
  /** Total status-updated links across pending undo stack. */
  updatedCount: number;
  /** Total pending link changes (added + deleted + updated). */
  pendingCount: number;
  /** Whether there are any unsaved changes (adds, deletes, or empty category removals). */
  hasUnsavedChanges: boolean;
  /** Whether undo stack has at least one entry. */
  canUndo: boolean;
  /** Whether a disk overwrite request is currently in flight. */
  isSaving: boolean;
  /** Whether the exit confirmation prompt is currently open. */
  exitConfirmOpen: boolean;
  /** Enter maintenance mode (DEV only). */
  enterMaintenance: () => void;
  /** Toggle maintenance mode; prompts if unsaved changes exist on exit. */
  toggleMaintenance: () => void;
  /** Request exiting maintenance mode; opens confirm if dirty. */
  requestExitMaintenance: () => void;
  /** Close the exit confirmation prompt without leaving. */
  cancelExitConfirm: () => void;
  /** Discard unsaved changes and exit maintenance mode. */
  discardAndExit: () => void;
  /** Add a new resource link in memory and push to undo stack. */
  addLink: (
    target: AddResourceTarget,
    input: AddResourceInput,
  ) =>
    | { ok: true; addedLink: ResourceLink }
    | { ok: false; errorCode: AddLinkErrorCode };
  /** Delete one or more link targets in memory and push to undo stack. */
  deleteLinks: (
    targets: readonly LinkDeleteTarget[],
    label: string,
  ) => { removedCount: number };
  /** Update a resource link's status ("active" | "deprecated") in memory and push to undo stack. */
  setLinkStatus: (
    target: LinkStatusTarget,
    nextStatus: ResourceLinkStatus,
    label?: string,
  ) => { updatedLink: ResourceLink | null; changed: boolean };
  /** Remove a specific empty category/subcategory/tertiary node in memory. */
  removeEmptyCategory: (target: EmptyCategoryTarget) => {
    removedName: string;
    changed: boolean;
  };
  /** Prune all empty categories inside a scope in memory. */
  pruneEmptyCategories: (
    scopeId: string,
    scopeLabel: string,
  ) => { removedCount: number };
  /** Undo the most recent in-memory maintenance action. */
  undo: () => MaintenanceUndoEntry | null;
  /** Revert all unsaved changes back to the on-disk baseline. */
  revertAll: () => void;
  /** Persist all dirty scopes via POST /__dev/resource-save. */
  saveChanges: () => Promise<MaintenanceSaveResult>;
}

export function useResourceMaintenance(
  sourceScopes: readonly ResourceScope[],
): UseResourceMaintenanceResult {
  const isDevAvailable = import.meta.env.DEV;

  const [isMaintenanceMode, setIsMaintenanceMode] = useState<boolean>(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") {
      return false;
    }
    return shouldEnableMaintainFromUrl(
      window.location.search,
      window.location.hash,
    );
  });

  const [baselineScopes, setBaselineScopes] = useState<
    readonly ResourceScope[]
  >(() => sourceScopes);
  const [workingScopes, setWorkingScopes] = useState<readonly ResourceScope[]>(
    () => sourceScopes,
  );
  const [undoStack, setUndoStack] = useState<MaintenanceUndoEntry[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [exitConfirmOpen, setExitConfirmOpen] = useState<boolean>(false);

  const undoStackRef = useRef(undoStack);
  useEffect(() => {
    undoStackRef.current = undoStack;
  }, [undoStack]);

  // Sync with Vite HMR module updates cleanly when there are no pending unsaved edits
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (undoStackRef.current.length === 0) {
      setBaselineScopes(sourceScopes);
      setWorkingScopes(sourceScopes);
    }
  }, [sourceScopes]);

  const dirtyScopeIds = useMemo(() => {
    if (!import.meta.env.DEV) return [];
    return getDirtyScopeIds(workingScopes, baselineScopes);
  }, [workingScopes, baselineScopes]);

  const addedCount = useMemo(() => {
    if (!import.meta.env.DEV) return 0;
    return undoStack.reduce((sum, entry) => sum + entry.addedLinksCount, 0);
  }, [undoStack]);

  const deletedCount = useMemo(() => {
    if (!import.meta.env.DEV) return 0;
    return undoStack.reduce((sum, entry) => sum + entry.removedLinksCount, 0);
  }, [undoStack]);

  const updatedCount = useMemo(() => {
    if (!import.meta.env.DEV) return 0;
    return undoStack.reduce((sum, entry) => sum + entry.updatedLinksCount, 0);
  }, [undoStack]);

  const pendingCount = addedCount + deletedCount + updatedCount;
  const hasUnsavedChanges = isDevAvailable && dirtyScopeIds.length > 0;
  const canUndo = isDevAvailable && undoStack.length > 0;

  const enterMaintenance = useCallback(() => {
    if (!import.meta.env.DEV) return;
    setIsMaintenanceMode(true);
    setExitConfirmOpen(false);
  }, []);

  const requestExitMaintenance = useCallback(() => {
    if (!import.meta.env.DEV) return;
    if (dirtyScopeIds.length > 0) {
      setExitConfirmOpen(true);
    } else {
      setIsMaintenanceMode(false);
      setExitConfirmOpen(false);
    }
  }, [dirtyScopeIds.length]);

  const toggleMaintenance = useCallback(() => {
    if (!import.meta.env.DEV) return;
    if (isMaintenanceMode) {
      requestExitMaintenance();
    } else {
      enterMaintenance();
    }
  }, [isMaintenanceMode, requestExitMaintenance, enterMaintenance]);

  const cancelExitConfirm = useCallback(() => {
    setExitConfirmOpen(false);
  }, []);

  const revertAll = useCallback(() => {
    if (!import.meta.env.DEV) return;
    setWorkingScopes(baselineScopes);
    setUndoStack([]);
    setExitConfirmOpen(false);
  }, [baselineScopes]);

  const discardAndExit = useCallback(() => {
    if (!import.meta.env.DEV) return;
    setWorkingScopes(baselineScopes);
    setUndoStack([]);
    setExitConfirmOpen(false);
    setIsMaintenanceMode(false);
  }, [baselineScopes]);

  const addLink = useCallback(
    (
      target: AddResourceTarget,
      input: AddResourceInput,
    ):
      | { ok: true; addedLink: ResourceLink }
      | { ok: false; errorCode: AddLinkErrorCode } => {
      if (!import.meta.env.DEV || !isMaintenanceMode) {
        return { ok: false, errorCode: "target-not-found" };
      }
      const snapshot = cloneScopes(workingScopes);
      const result = addLinkToScopes(workingScopes, target, input);
      if (!result.ok) {
        return result;
      }
      const nextEntry: MaintenanceUndoEntry = {
        kind: "add-link",
        scopeIds: [target.scopeId],
        label: result.addedLink.title,
        addedLinksCount: 1,
        removedLinksCount: 0,
        updatedLinksCount: 0,
        previousScopes: snapshot,
      };
      const nextStack = [...undoStackRef.current, nextEntry];
      undoStackRef.current = nextStack;
      setWorkingScopes(result.nextScopes);
      setUndoStack(nextStack);
      return { ok: true, addedLink: result.addedLink };
    },
    [isMaintenanceMode, workingScopes],
  );

  const deleteLinks = useCallback(
    (targets: readonly LinkDeleteTarget[], label: string) => {
      if (!import.meta.env.DEV || !isMaintenanceMode) {
        return { removedCount: 0 };
      }
      const snapshot = cloneScopes(workingScopes);
      const { nextScopes, removedLinks, affectedScopeIds, changed } =
        deleteLinksFromScopes(workingScopes, targets);
      if (!changed || removedLinks.length === 0) {
        return { removedCount: 0 };
      }
      const nextEntry: MaintenanceUndoEntry = {
        kind: "delete-link",
        scopeIds: affectedScopeIds,
        label,
        addedLinksCount: 0,
        removedLinksCount: removedLinks.length,
        updatedLinksCount: 0,
        previousScopes: snapshot,
      };
      const nextStack = [...undoStackRef.current, nextEntry];
      undoStackRef.current = nextStack;
      setWorkingScopes(nextScopes);
      setUndoStack(nextStack);
      return { removedCount: removedLinks.length };
    },
    [isMaintenanceMode, workingScopes],
  );

  const setLinkStatus = useCallback(
    (
      target: LinkStatusTarget,
      nextStatus: ResourceLinkStatus,
      label?: string,
    ): { updatedLink: ResourceLink | null; changed: boolean } => {
      if (!import.meta.env.DEV || !isMaintenanceMode) {
        return { updatedLink: null, changed: false };
      }
      const snapshot = cloneScopes(workingScopes);
      const { nextScopes, updatedLink, changed } = updateLinkStatusInScopes(
        workingScopes,
        target,
        nextStatus,
      );
      if (!changed || !updatedLink) {
        return { updatedLink: null, changed: false };
      }
      const nextEntry: MaintenanceUndoEntry = {
        kind: "update-link-status",
        scopeIds: [target.scopeId],
        label: label ?? updatedLink.title,
        addedLinksCount: 0,
        removedLinksCount: 0,
        updatedLinksCount: 1,
        previousScopes: snapshot,
      };
      const nextStack = [...undoStackRef.current, nextEntry];
      undoStackRef.current = nextStack;
      setWorkingScopes(nextScopes);
      setUndoStack(nextStack);
      return { updatedLink, changed: true };
    },
    [isMaintenanceMode, workingScopes],
  );

  const removeEmptyCategory = useCallback(
    (target: EmptyCategoryTarget) => {
      if (!import.meta.env.DEV || !isMaintenanceMode) {
        return { removedName: "", changed: false };
      }
      const snapshot = cloneScopes(workingScopes);
      const { nextScopes, removedName, changed } = removeEmptyCategoryNode(
        workingScopes,
        target,
      );
      if (!changed) {
        return { removedName: "", changed: false };
      }
      const nextEntry: MaintenanceUndoEntry = {
        kind: "remove-empty-category",
        scopeIds: [target.scopeId],
        label: removedName,
        addedLinksCount: 0,
        removedLinksCount: 0,
        updatedLinksCount: 0,
        previousScopes: snapshot,
      };
      const nextStack = [...undoStackRef.current, nextEntry];
      undoStackRef.current = nextStack;
      setWorkingScopes(nextScopes);
      setUndoStack(nextStack);
      return { removedName, changed: true };
    },
    [isMaintenanceMode, workingScopes],
  );

  const pruneEmptyCategories = useCallback(
    (scopeId: string, scopeLabel: string) => {
      if (!import.meta.env.DEV || !isMaintenanceMode) {
        return { removedCount: 0 };
      }
      const snapshot = cloneScopes(workingScopes);
      const { nextScopes, removedCount, changed } = pruneEmptyCategoriesInScope(
        workingScopes,
        scopeId,
      );
      if (!changed || removedCount === 0) {
        return { removedCount: 0 };
      }
      const nextEntry: MaintenanceUndoEntry = {
        kind: "prune-empty-categories",
        scopeIds: [scopeId],
        label: scopeLabel,
        addedLinksCount: 0,
        removedLinksCount: 0,
        updatedLinksCount: 0,
        previousScopes: snapshot,
      };
      const nextStack = [...undoStackRef.current, nextEntry];
      undoStackRef.current = nextStack;
      setWorkingScopes(nextScopes);
      setUndoStack(nextStack);
      return { removedCount };
    },
    [isMaintenanceMode, workingScopes],
  );

  const undo = useCallback((): MaintenanceUndoEntry | null => {
    const currentStack = undoStackRef.current;
    if (!import.meta.env.DEV || currentStack.length === 0) {
      return null;
    }
    const last = currentStack[currentStack.length - 1];
    const nextStack = currentStack.slice(0, -1);
    undoStackRef.current = nextStack;
    setWorkingScopes(last.previousScopes);
    setUndoStack(nextStack);
    return last;
  }, []);

  const saveChanges = useCallback(async (): Promise<MaintenanceSaveResult> => {
    if (!import.meta.env.DEV) {
      return { ok: false, updatedCount: 0, error: "Not in development mode." };
    }
    if (dirtyScopeIds.length === 0) {
      return { ok: true, updatedCount: 0 };
    }

    setIsSaving(true);
    let updatedCount = 0;
    try {
      for (const scopeId of dirtyScopeIds) {
        const scope = workingScopes.find((s) => s.id === scopeId);
        if (!scope) continue;

        const response = await fetch(RESOURCE_DEV_SAVE_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: `${scope.id}.json`,
            data: scope,
          }),
        });

        const result = (await response.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null;

        if (!response.ok || !result?.ok) {
          return {
            ok: false,
            updatedCount,
            error:
              result?.error ??
              `HTTP ${response.status}: Failed to save ${scope.id}.json`,
          };
        }

        updatedCount += 1;
      }

      const savedSnapshot = cloneScopes(workingScopes);
      setBaselineScopes(savedSnapshot);
      setWorkingScopes(savedSnapshot);
      setUndoStack([]);
      setExitConfirmOpen(false);
      return { ok: true, updatedCount };
    } catch (err) {
      return {
        ok: false,
        updatedCount,
        error:
          err instanceof Error ? err.message : "Network error while saving.",
      };
    } finally {
      setIsSaving(false);
    }
  }, [dirtyScopeIds, workingScopes]);

  // DEV-only keyboard shortcut: Ctrl/Cmd + Shift + E (IME-safe & input-safe)
  useEffect(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (isEditableKeyboardTarget(event.target)) return;

      const isMod = event.ctrlKey || event.metaKey;
      if (isMod && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault();
        toggleMaintenance();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleMaintenance]);

  // DEV-only beforeunload guard when unsaved changes exist (unbound immediately when clean)
  useEffect(() => {
    if (
      !import.meta.env.DEV ||
      !hasUnsavedChanges ||
      typeof window === "undefined"
    ) {
      return;
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  return {
    isDevAvailable,
    isMaintenanceMode: isDevAvailable && isMaintenanceMode,
    scopes: isDevAvailable ? workingScopes : sourceScopes,
    dirtyScopeIds,
    addedCount,
    deletedCount,
    updatedCount,
    pendingCount,
    hasUnsavedChanges,
    canUndo,
    isSaving,
    exitConfirmOpen,
    enterMaintenance,
    toggleMaintenance,
    requestExitMaintenance,
    cancelExitConfirm,
    discardAndExit,
    addLink,
    deleteLinks,
    setLinkStatus,
    removeEmptyCategory,
    pruneEmptyCategories,
    undo,
    revertAll,
    saveChanges,
  };
}
