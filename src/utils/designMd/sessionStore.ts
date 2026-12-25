/**
 * @file Strictly in-memory session store for Design.md Generator (/design/design-md).
 * Preserves custom/forked DesignSystemSpec items and active selection across SPA route
 * navigations (e.g. jumping to Typography Lab or Frontend Specs and returning) without
 * writing to localStorage, sessionStorage, or IndexedDB.
 *
 * Design.md 生成工具纯内存会话 Store（零持久化）：用于在跳转排版实验室或组件库验证并返回时，
 * 无损保留用户在当前会话中 Fork/编辑/导入的规范草稿与选中状态。
 */
import { useSyncExternalStore } from "react";
import { DESIGN_MD_PRESETS } from "../../data/designMdPresets.ts";
import type {
  DesignMdExportLocale,
  DesignSystemSpec,
} from "../../types/designMd.ts";

export interface DesignMdSessionState {
  customSpecs: DesignSystemSpec[];
  activeSpecId: string;
  exportLocaleOverride: DesignMdExportLocale | null;
  legacyCount: number;
  legacyInitialized: boolean;
  legacyBannerDismissed: boolean;
}

function createInitialState(): DesignMdSessionState {
  return {
    customSpecs: [],
    activeSpecId: DESIGN_MD_PRESETS[0].id,
    exportLocaleOverride: null,
    legacyCount: 0,
    legacyInitialized: false,
    legacyBannerDismissed: false,
  };
}

let sessionState: DesignMdSessionState = createInitialState();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDesignMdSessionSnapshot(): DesignMdSessionState {
  return sessionState;
}

export function updateDesignMdSession(
  updater: (prev: DesignMdSessionState) => DesignMdSessionState,
): void {
  sessionState = updater(sessionState);
  emit();
}

export function resetDesignMdSessionStore(): void {
  sessionState = createInitialState();
  emit();
}

export function useDesignMdSession(): DesignMdSessionState {
  return useSyncExternalStore(
    subscribe,
    getDesignMdSessionSnapshot,
    getDesignMdSessionSnapshot,
  );
}
