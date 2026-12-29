/**
 * @file Web Worker isolation client with monotonic taskId preemption and
 * hard timeout termination (`worker.terminate()`) to prevent ReDoS main-thread
 * freezes for T-06 Regular Expression Tester.
 */
import type { RegexWorkerRequest, RegexWorkerResponse } from "./regex.worker.ts";
import {
  WORKER_EXECUTION_TIMEOUT_MS,
  type RegexTestInput,
  type RegexTestResult,
} from "./types.ts";

export interface MinimalWorker {
  onmessage: ((event: MessageEvent<RegexWorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage: (message: RegexWorkerRequest) => void;
  terminate: () => void;
}

export type WorkerFactory = () => MinimalWorker;

function createDefaultBrowserWorker(): MinimalWorker {
  if (typeof Worker !== "function") {
    throw new Error("WORKER_UNAVAILABLE");
  }
  return new Worker(new URL("./regex.worker.ts", import.meta.url), {
    type: "module",
  }) as unknown as MinimalWorker;
}

interface PendingTask {
  taskId: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (result: RegexTestResult) => void;
}

export class RegexWorkerClient {
  private readonly factory: WorkerFactory;
  private readonly timeoutMs: number;
  private worker: MinimalWorker | null = null;
  private latestTaskId = 0;
  private pending: PendingTask | null = null;

  constructor(options?: {
    workerFactory?: WorkerFactory;
    timeoutMs?: number;
  }) {
    this.factory = options?.workerFactory ?? createDefaultBrowserWorker;
    this.timeoutMs = options?.timeoutMs ?? WORKER_EXECUTION_TIMEOUT_MS;
  }

  private terminateActiveWorker(): void {
    if (this.worker) {
      this.worker.onmessage = null;
      this.worker.onerror = null;
      this.worker.terminate();
      this.worker = null;
    }
  }

  private settlePendingAsAborted(): void {
    if (!this.pending) return;
    const prev = this.pending;
    this.pending = null;
    clearTimeout(prev.timer);
    // Kill the running worker immediately so a stuck ReDoS task cannot linger.
    this.terminateActiveWorker();
    prev.resolve({
      ok: false,
      error: { code: "EXECUTION_ABORTED" },
      elapsedMs: 0,
    });
  }

  private ensureWorker(): MinimalWorker {
    if (this.worker) return this.worker;
    const worker = this.factory();
    worker.onmessage = (event: MessageEvent<RegexWorkerResponse>) => {
      const { taskId, result } = event.data;
      if (!this.pending || this.pending.taskId !== taskId || taskId !== this.latestTaskId) {
        return;
      }
      const active = this.pending;
      this.pending = null;
      clearTimeout(active.timer);
      active.resolve(result);
    };
    worker.onerror = () => {
      if (!this.pending) {
        this.terminateActiveWorker();
        return;
      }
      const active = this.pending;
      this.pending = null;
      clearTimeout(active.timer);
      this.terminateActiveWorker();
      active.resolve({
        ok: false,
        error: { code: "WORKER_ERROR" },
        elapsedMs: 0,
      });
    };
    this.worker = worker;
    return worker;
  }

  /**
   * Run regex evaluation in an isolated Worker.
   * If a previous task is still running, it is immediately aborted and its Worker
   * is terminated before starting the new task.
   */
  run(
    input: RegexTestInput,
    overrideTimeoutMs?: number,
  ): Promise<RegexTestResult> {
    this.settlePendingAsAborted();

    const taskId = ++this.latestTaskId;
    const budgetMs = overrideTimeoutMs ?? this.timeoutMs;

    let worker: MinimalWorker;
    try {
      worker = this.ensureWorker();
    } catch {
      return Promise.resolve({
        ok: false,
        error: { code: "WORKER_UNAVAILABLE" },
        elapsedMs: 0,
      });
    }

    return new Promise<RegexTestResult>((resolve) => {
      const timer = setTimeout(() => {
        if (!this.pending || this.pending.taskId !== taskId) return;
        this.pending = null;
        this.terminateActiveWorker();
        resolve({
          ok: false,
          error: {
            code: "EXECUTION_TIMEOUT",
            limit: budgetMs,
          },
          elapsedMs: budgetMs,
        });
      }, budgetMs);

      this.pending = { taskId, timer, resolve };
      worker.postMessage({ taskId, input });
    });
  }

  /**
   * Cancel any in-flight task and terminate the Worker immediately.
   */
  cancel(): void {
    this.latestTaskId++;
    this.settlePendingAsAborted();
  }

  /**
   * Release all resources on unmount.
   */
  dispose(): void {
    this.latestTaskId++;
    this.settlePendingAsAborted();
    this.terminateActiveWorker();
  }
}
