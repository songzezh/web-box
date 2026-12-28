/**
 * @file Monotonic taskId anti-race controller with optional Web Worker offloading
 * for large NDJSON / JSON Array inputs (T-32 / FEAT-T-32).
 *
 * Guarantees:
 * - Editing input, changing options, clearing, unmounting, or starting a newer
 *   operation immediately invalidates any in-flight task and terminates any active Worker.
 * - Stale results can NEVER commit to the UI.
 */
import {
  NDJSON_TOOL_LIMITS,
  processNdjson,
  type NdjsonProcessOptions,
  type NdjsonProcessResult,
} from "../../utils/ndjsonTool/index.ts";
import type { NdjsonWorkerResponse } from "../../utils/ndjsonTool/ndjsonWorker.ts";

export interface NdjsonTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: NdjsonProcessResult) => void;
}

export type NdjsonTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: NdjsonTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class NdjsonTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: NdjsonTaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: NdjsonTaskScheduler = defaultScheduler,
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
    options: NdjsonProcessOptions,
    callbacks: NdjsonTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const canUseWorker =
      this.allowWorker &&
      source.length >= NDJSON_TOOL_LIMITS.workerThresholdBytes &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL("../../utils/ndjsonTool/ndjsonWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (event: MessageEvent<NdjsonWorkerResponse>) => {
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
          const fallbackResult = processNdjson(source, options);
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
      const result = processNdjson(source, options);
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
