/**
 * @file Lightweight in-memory Undo/Redo history stack hook (zero persistence).
 * Supports bounded history snapshots (default 30), duplicate suppression, and
 * keyboard shortcut integration that safely ignores editable inputs.
 *
 * 轻量纯内存撤销/重做历史栈 Hook：支持上限 30 步快照、重复状态去重，以及自动避让输入框的快捷键辅助判断。
 */
import { useCallback, useState } from "react";

export interface UndoRedoOptions<T> {
  maxHistory?: number;
  isEqual?: (a: T, b: T) => boolean;
}

export interface UndoRedoController<T> {
  canUndo: boolean;
  canRedo: boolean;
  historyCount: number;
  pushSnapshot: (snapshot: T) => void;
  undo: (current: T) => T | null;
  redo: (current: T) => T | null;
  clear: () => void;
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  return (
    target.isContentEditable ||
    target.getAttribute("role") === "textbox" ||
    Boolean(target.closest('[contenteditable="true"]'))
  );
}

/**
 * Pure imperative history stack helper (usable in unit tests without React).
 */
export class HistoryStack<T> {
  private past: T[] = [];
  private future: T[] = [];
  private readonly maxHistory: number;
  private readonly isEqual: (a: T, b: T) => boolean;

  constructor(options: UndoRedoOptions<T> = {}) {
    this.maxHistory = Math.max(1, options.maxHistory ?? 30);
    this.isEqual =
      options.isEqual ?? ((a, b) => JSON.stringify(a) === JSON.stringify(b));
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get size(): number {
    return this.past.length;
  }

  push(snapshot: T): void {
    const last = this.past[this.past.length - 1];
    if (last !== undefined && this.isEqual(last, snapshot)) {
      return;
    }
    this.past.push(snapshot);
    if (this.past.length > this.maxHistory) {
      this.past.shift();
    }
    this.future = [];
  }

  undo(current: T): T | null {
    const previous = this.past.pop();
    if (previous === undefined) return null;
    this.future.push(current);
    if (this.future.length > this.maxHistory) {
      this.future.shift();
    }
    return previous;
  }

  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push(current);
    if (this.past.length > this.maxHistory) {
      this.past.shift();
    }
    return next;
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}

export function useUndoRedo<T>(
  options: UndoRedoOptions<T> = {},
): UndoRedoController<T> {
  const [stack] = useState<HistoryStack<T>>(() => new HistoryStack<T>(options));
  const [meta, setMeta] = useState<{
    canUndo: boolean;
    canRedo: boolean;
    historyCount: number;
  }>({ canUndo: false, canRedo: false, historyCount: 0 });

  const syncMeta = useCallback(() => {
    setMeta({
      canUndo: stack.canUndo,
      canRedo: stack.canRedo,
      historyCount: stack.size,
    });
  }, [stack]);

  const pushSnapshot = useCallback(
    (snapshot: T) => {
      stack.push(snapshot);
      syncMeta();
    },
    [stack, syncMeta],
  );

  const undo = useCallback(
    (current: T): T | null => {
      const prev = stack.undo(current);
      if (prev !== null) syncMeta();
      return prev;
    },
    [stack, syncMeta],
  );

  const redo = useCallback(
    (current: T): T | null => {
      const next = stack.redo(current);
      if (next !== null) syncMeta();
      return next;
    },
    [stack, syncMeta],
  );

  const clear = useCallback(() => {
    stack.clear();
    syncMeta();
  }, [stack, syncMeta]);

  return {
    canUndo: meta.canUndo,
    canRedo: meta.canRedo,
    historyCount: meta.historyCount,
    pushSnapshot,
    undo,
    redo,
    clear,
  };
}
