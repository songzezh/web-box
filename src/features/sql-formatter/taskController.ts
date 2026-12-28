/**
 * @file Monotonic taskId anti-race controller with optional Web Worker offloading
 * for large SQL inputs (T-30).
 *
 * Guarantees:
 * - Editing input, changing dialect/indent/case/options, clearing, or triggering
 *   a newer operation immediately invalidates any in-flight task and terminates
 *   any active Worker.
 * - Stale results can NEVER commit to the UI.
 */
import {
  SQL_TOOL_LIMITS,
  processSql,
  type SqlProcessOptions,
  type SqlProcessResult,
} from "../../utils/sqlTool/index.ts";
import type { SqlWorkerResponse } from "../../utils/sqlTool/sqlWorker.ts";

export interface SqlTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: SqlProcessResult) => void;
}

export type SqlTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: SqlTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class SqlTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: SqlTaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: SqlTaskScheduler = defaultScheduler,
    allowWorker = true,
  ) {
    this.scheduler = scheduler;
    this.allowWorker = allowWorker;
  }

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  private terminateWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  invalidate(): number {
    this.currentTaskId += 1;
    if (this.cancelPending) {
      this.cancelPending();
      this.cancelPending = null;
    }
    this.terminateWorker();
    return this.currentTaskId;
  }

  submit(
    source: string,
    options: SqlProcessOptions,
    callbacks: SqlTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const canUseWorker =
      this.allowWorker &&
      source.length >= SQL_TOOL_LIMITS.workerThresholdBytes &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL("../../utils/sqlTool/sqlWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (event: MessageEvent<SqlWorkerResponse>) => {
          if (
            event.data.taskId !== this.currentTaskId ||
            taskId !== this.currentTaskId
          ) {
            return;
          }
          this.terminateWorker();
          callbacks.onComplete(taskId, event.data.result);
        };
        worker.onerror = () => {
          if (taskId !== this.currentTaskId) {
            return;
          }
          this.terminateWorker();
          const fallbackResult = processSql(source, options);
          if (taskId === this.currentTaskId) {
            callbacks.onComplete(taskId, fallbackResult);
          }
        };
        worker.postMessage({ taskId, source, options });
        return taskId;
      } catch {
        this.terminateWorker();
      }
    }

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = processSql(source, options);
      if (taskId !== this.currentTaskId) {
        return;
      }
      callbacks.onComplete(taskId, result);
    });

    this.cancelPending = cancel;
    return taskId;
  }

  dispose(): void {
    this.invalidate();
  }
}
