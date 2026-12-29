/**
 * @file Monotonic taskId + AbortController + Web Worker lifecycle controller for T-39.
 * Guarantees that key/message edits, algorithm/encoding changes, file replacements,
 * Clear, or Cancel immediately terminate in-flight tasks and discard stale results.
 */

import {
  computeHmacFile,
  type HmacAlgorithmSelection,
  type HmacComputeOutcome,
  type HmacInputEncoding,
} from "../../utils/hmacTool/index.ts";
import type {
  HmacWorkerRequest,
  HmacWorkerResponse,
} from "../../utils/hmacTool/hmacWorker.ts";

export class HmacTaskController {
  private currentTaskId = 0;
  private activeAbort: AbortController | null = null;
  private activeWorker: Worker | null = null;

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  /**
   * Immediately cancel any in-flight async task or Web Worker and advance taskId.
   */
  invalidate(): number {
    this.currentTaskId += 1;
    if (this.activeAbort) {
      this.activeAbort.abort();
      this.activeAbort = null;
    }
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
    return this.currentTaskId;
  }

  /**
   * Run an async text HMAC computation with AbortSignal and monotonic taskId protection.
   */
  runAsync(
    runner: (signal: AbortSignal) => Promise<HmacComputeOutcome>,
    callbacks: {
      onStart?: (taskId: number) => void;
      onComplete: (taskId: number, outcome: HmacComputeOutcome) => void;
    },
  ): number {
    const taskId = this.invalidate();
    const abortController = new AbortController();
    this.activeAbort = abortController;
    callbacks.onStart?.(taskId);

    void Promise.resolve()
      .then(() => runner(abortController.signal))
      .then(
        (outcome) => {
          if (taskId !== this.currentTaskId) return;
          if (this.activeAbort === abortController) {
            this.activeAbort = null;
          }
          callbacks.onComplete(taskId, outcome);
        },
        () => {
          if (taskId !== this.currentTaskId) return;
          if (this.activeAbort === abortController) {
            this.activeAbort = null;
          }
          callbacks.onComplete(taskId, {
            ok: false,
            error: { code: "COMPUTE_FAILED", field: "general" },
          });
        },
      );

    return taskId;
  }

  /**
   * Run local file HMAC in a dedicated Web Worker when available, falling back cleanly
   * to async chunked main-thread computation with AbortSignal if Worker is unavailable.
   */
  runFileHmac(
    file: Blob,
    key: string,
    options: {
      keyEncoding: HmacInputEncoding;
      algorithm: HmacAlgorithmSelection;
      maxKeyBytes?: number;
      maxFileBytes?: number;
      onStart?: (taskId: number) => void;
      onProgress?: (taskId: number, percent: number) => void;
      onComplete: (taskId: number, outcome: HmacComputeOutcome) => void;
    },
  ): number {
    const taskId = this.invalidate();
    options.onStart?.(taskId);

    if (typeof Worker === "function") {
      try {
        const worker = new Worker(
          new URL("../../utils/hmacTool/hmacWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;

        worker.onmessage = (event: MessageEvent<HmacWorkerResponse>) => {
          const msg = event.data;
          if (msg.taskId !== this.currentTaskId) return;
          if (msg.type === "progress") {
            options.onProgress?.(taskId, msg.percent);
            return;
          }
          if (this.activeWorker === worker) {
            this.activeWorker = null;
          }
          worker.terminate();
          options.onComplete(taskId, msg.outcome);
        };

        worker.onerror = () => {
          if (taskId !== this.currentTaskId) return;
          if (this.activeWorker === worker) {
            this.activeWorker = null;
          }
          worker.terminate();
          this.runFileHmacMainThread(taskId, file, key, options);
        };

        const req: HmacWorkerRequest = {
          taskId,
          file,
          key,
          keyEncoding: options.keyEncoding,
          algorithm: options.algorithm,
          maxKeyBytes: options.maxKeyBytes,
          maxFileBytes: options.maxFileBytes,
        };
        worker.postMessage(req);
        return taskId;
      } catch {
        // Fall back cleanly to async main-thread chunked HMAC
      }
    }

    this.runFileHmacMainThread(taskId, file, key, options);
    return taskId;
  }

  private runFileHmacMainThread(
    taskId: number,
    file: Blob,
    key: string,
    options: {
      keyEncoding: HmacInputEncoding;
      algorithm: HmacAlgorithmSelection;
      maxKeyBytes?: number;
      maxFileBytes?: number;
      onProgress?: (taskId: number, percent: number) => void;
      onComplete: (taskId: number, outcome: HmacComputeOutcome) => void;
    },
  ): void {
    const abortController = new AbortController();
    this.activeAbort = abortController;

    void computeHmacFile(file, key, {
      keyEncoding: options.keyEncoding,
      algorithm: options.algorithm,
      maxKeyBytes: options.maxKeyBytes,
      maxFileBytes: options.maxFileBytes,
      signal: abortController.signal,
      onProgress: (percent) => {
        if (taskId !== this.currentTaskId) return;
        options.onProgress?.(taskId, percent);
      },
    }).then(
      (outcome) => {
        if (taskId !== this.currentTaskId) return;
        if (this.activeAbort === abortController) {
          this.activeAbort = null;
        }
        options.onComplete(taskId, outcome);
      },
      () => {
        if (taskId !== this.currentTaskId) return;
        if (this.activeAbort === abortController) {
          this.activeAbort = null;
        }
        options.onComplete(taskId, {
          ok: false,
          error: { code: "COMPUTE_FAILED", field: "general" },
        });
      },
    );
  }

  dispose(): void {
    this.invalidate();
  }
}
