/**
 * @file Monotonic taskId + AbortController + Web Worker lifecycle controller for T-07.
 * Guarantees that mode switches, input/key edits, file replacements, Clear, or explicit
 * Cancel immediately abort any in-flight computation and discard stale results.
 */

import {
  computeFileHashes,
  type HashAlgorithmId,
  type HashComputeOutcome,
} from "../../utils/hashTool/index.ts";
import type {
  HashWorkerRequest,
  HashWorkerResponse,
} from "../../utils/hashTool/hashWorker.ts";

export class HashTaskController {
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
   * Run an async hash/HMAC task with AbortSignal and monotonic taskId race protection.
   */
  runAsync(
    runner: (signal: AbortSignal) => Promise<HashComputeOutcome>,
    callbacks: {
      onStart?: (taskId: number) => void;
      onComplete: (taskId: number, outcome: HashComputeOutcome) => void;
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
            error: { code: "COMPUTE_FAILED" },
          });
        },
      );

    return taskId;
  }

  /**
   * Hash a local File/Blob in a dedicated Web Worker when available, falling back to
   * async chunked main-thread hashing with AbortSignal if Worker is unavailable.
   */
  runFileHash(
    file: Blob,
    options: {
      algorithms?: HashAlgorithmId[];
      maxFileBytes?: number;
      onStart?: (taskId: number) => void;
      onProgress?: (taskId: number, percent: number) => void;
      onComplete: (taskId: number, outcome: HashComputeOutcome) => void;
    },
  ): number {
    const taskId = this.invalidate();
    options.onStart?.(taskId);

    if (typeof Worker === "function") {
      try {
        const worker = new Worker(
          new URL("../../utils/hashTool/hashWorker.ts", import.meta.url),
          { type: "module" },
        );
        this.activeWorker = worker;

        worker.onmessage = (event: MessageEvent<HashWorkerResponse>) => {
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
          // Fallback cleanly to async main-thread chunked hashing if worker script fails
          this.runFileHashMainThread(taskId, file, options);
        };

        const req: HashWorkerRequest = {
          taskId,
          file,
          algorithms: options.algorithms,
          maxFileBytes: options.maxFileBytes,
        };
        worker.postMessage(req);
        return taskId;
      } catch {
        // Fallback to async main-thread chunked hashing
      }
    }

    this.runFileHashMainThread(taskId, file, options);
    return taskId;
  }

  private runFileHashMainThread(
    taskId: number,
    file: Blob,
    options: {
      algorithms?: HashAlgorithmId[];
      maxFileBytes?: number;
      onProgress?: (taskId: number, percent: number) => void;
      onComplete: (taskId: number, outcome: HashComputeOutcome) => void;
    },
  ): void {
    const abortController = new AbortController();
    this.activeAbort = abortController;

    void computeFileHashes(file, {
      algorithms: options.algorithms,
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
          error: { code: "COMPUTE_FAILED" },
        });
      },
    );
  }

  dispose(): void {
    this.invalidate();
  }
}
