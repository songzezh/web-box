/**
 * @file Monotonic taskId anti-race controllers with optional Web Worker offloading
 * for large HTML / CSS / JS inputs (merged T-31 + T-55).
 *
 * Guarantees:
 * - Editing input, switching language, changing indent/advanced options, clearing,
 *   or triggering a newer operation immediately invalidates any in-flight task and
 *   terminates any active Worker.
 * - Stale results can NEVER commit to the UI.
 */
import {
  CODE_TOOL_LIMITS,
  processCode,
  type CodeProcessOptions,
  type CodeProcessResult,
} from "../../utils/codeFormatter/index.ts";
import type { CodeWorkerResponse } from "../../utils/codeFormatter/codeWorker.ts";
import {
  HTML_TOOL_LIMITS,
  processHtml,
  type HtmlProcessOptions,
  type HtmlProcessResult,
} from "../../utils/htmlTool/index.ts";
import type { HtmlWorkerResponse } from "../../utils/htmlTool/htmlWorker.ts";

export interface CodeTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: CodeProcessResult) => void;
}

export type CodeTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: CodeTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class CodeTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: CodeTaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: CodeTaskScheduler = defaultScheduler,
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
    options: CodeProcessOptions,
    callbacks: CodeTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const canUseWorker =
      this.allowWorker &&
      source.length >= CODE_TOOL_LIMITS.workerThresholdBytes &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL("../../utils/codeFormatter/codeWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (event: MessageEvent<CodeWorkerResponse>) => {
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
          const fallbackResult = processCode(source, options);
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
      const result = processCode(source, options);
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

export interface HtmlTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: HtmlProcessResult) => void;
}

export type HtmlTaskScheduler = CodeTaskScheduler;

/**
 * Legacy HTML-only task controller retained for direct T-31 unit tests.
 */
export class HtmlTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: HtmlTaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: HtmlTaskScheduler = defaultScheduler,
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
    options: HtmlProcessOptions,
    callbacks: HtmlTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const canUseWorker =
      this.allowWorker &&
      source.length >= HTML_TOOL_LIMITS.workerThresholdBytes &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL("../../utils/htmlTool/htmlWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (event: MessageEvent<HtmlWorkerResponse>) => {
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
          const fallbackResult = processHtml(source, options);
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
      const result = processHtml(source, options);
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
