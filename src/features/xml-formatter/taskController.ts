/**
 * @file Monotonic taskId anti-race controller with optional Web Worker offloading
 * for large XML inputs (T-27).
 *
 * Guarantees:
 * - Editing input, changing indent, clearing, or triggering a newer operation
 *   immediately invalidates any in-flight task and terminates any active Worker.
 * - Stale results can NEVER commit to the UI.
 */
import {
  processXml,
  type XmlProcessOptions,
  type XmlProcessResult,
} from "../../utils/xmlTool/index.ts";
import type { XmlWorkerResponse } from "../../utils/xmlTool/xmlWorker.ts";

export interface XmlTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: XmlProcessResult) => void;
}

export type XmlTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: XmlTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

/** Offload inputs >= 64 KiB to a dedicated Web Worker when available in browser. */
const WORKER_OFFLOAD_THRESHOLD_CHARS = 64 * 1024;

export class XmlTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: XmlTaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: XmlTaskScheduler = defaultScheduler,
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
    options: XmlProcessOptions,
    callbacks: XmlTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const canUseWorker =
      this.allowWorker &&
      source.length >= WORKER_OFFLOAD_THRESHOLD_CHARS &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL("../../utils/xmlTool/xmlWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (event: MessageEvent<XmlWorkerResponse>) => {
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
          // Fallback to local execution if Worker script fails to initialize
          const fallbackResult = processXml(source, options);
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
      const result = processXml(source, options);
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
