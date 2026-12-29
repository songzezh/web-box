/**
 * @file Monotonic taskId + AbortController + Web Worker lifecycle controller for T-40.
 * Guarantees that Cancel, Clear, file replacement, mode switch, or algorithm changes
 * immediately terminate any active Worker / abort chunk reads and discard stale callbacks.
 */

import {
  computeBatchFileChecksums,
  computeSingleFileChecksum,
  type BatchComputeOutcome,
  type BatchFileInput,
  type ChecksumProgressInfo,
  type HashAlgorithmId,
  type SingleFileChecksumOutcome,
} from "../../utils/fileChecksum/index.ts";
import type {
  FileChecksumWorkerRequest,
  FileChecksumWorkerResponse,
} from "../../utils/fileChecksum/checksumWorker.ts";

export class FileChecksumTaskController {
  private currentTaskId = 0;
  private activeAbort: AbortController | null = null;
  private activeWorker: Worker | null = null;

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  /**
   * Immediately abort any running task or Web Worker and advance the monotonic taskId.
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

  runSingleFile(
    file: File,
    options: {
      algorithms: HashAlgorithmId[];
      maxSingleFileBytes?: number;
      chunkBytes?: number;
      onStart?: (taskId: number) => void;
      onProgress?: (taskId: number, progress: ChecksumProgressInfo) => void;
      onComplete: (taskId: number, outcome: SingleFileChecksumOutcome) => void;
    },
  ): number {
    const taskId = this.invalidate();
    options.onStart?.(taskId);

    if (typeof Worker === "function") {
      try {
        const worker = new Worker(
          new URL(
            "../../utils/fileChecksum/checksumWorker.ts",
            import.meta.url,
          ),
          { type: "module" },
        );
        this.activeWorker = worker;

        worker.onmessage = (
          event: MessageEvent<FileChecksumWorkerResponse>,
        ) => {
          const msg = event.data;
          if (msg.taskId !== this.currentTaskId) return;
          if (msg.type === "progress") {
            options.onProgress?.(taskId, msg.progress);
            return;
          }
          if (msg.type === "done-single") {
            if (this.activeWorker === worker) {
              this.activeWorker = null;
            }
            worker.terminate();
            options.onComplete(taskId, msg.outcome);
          }
        };

        worker.onerror = () => {
          if (taskId !== this.currentTaskId) return;
          if (this.activeWorker === worker) {
            this.activeWorker = null;
          }
          worker.terminate();
          this.runSingleMainThread(taskId, file, options);
        };

        const req: FileChecksumWorkerRequest = {
          mode: "single",
          taskId,
          file,
          fileName: file.name,
          lastModified: file.lastModified,
          mimeType: file.type,
          algorithms: options.algorithms,
          maxSingleFileBytes: options.maxSingleFileBytes,
          chunkBytes: options.chunkBytes,
        };
        worker.postMessage(req);
        return taskId;
      } catch {
        // Fallback to chunked main-thread streaming below
      }
    }

    this.runSingleMainThread(taskId, file, options);
    return taskId;
  }

  private runSingleMainThread(
    taskId: number,
    file: File,
    options: {
      algorithms: HashAlgorithmId[];
      maxSingleFileBytes?: number;
      chunkBytes?: number;
      onProgress?: (taskId: number, progress: ChecksumProgressInfo) => void;
      onComplete: (taskId: number, outcome: SingleFileChecksumOutcome) => void;
    },
  ): void {
    const abortController = new AbortController();
    this.activeAbort = abortController;

    void computeSingleFileChecksum(file, {
      fileName: file.name,
      lastModified: file.lastModified,
      mimeType: file.type,
      algorithms: options.algorithms,
      maxSingleFileBytes: options.maxSingleFileBytes,
      chunkBytes: options.chunkBytes,
      yieldBetweenChunks: true,
      signal: abortController.signal,
      onProgress: (progress) => {
        if (taskId !== this.currentTaskId) return;
        options.onProgress?.(taskId, progress);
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

  runBatchFiles(
    files: BatchFileInput[],
    options: {
      algorithms: HashAlgorithmId[];
      perFileAlgorithms?: Map<string, HashAlgorithmId[]>;
      maxBatchFiles?: number;
      maxSingleFileBytes?: number;
      maxTotalBatchBytes?: number;
      chunkBytes?: number;
      onStart?: (taskId: number) => void;
      onProgress?: (taskId: number, progress: ChecksumProgressInfo) => void;
      onComplete: (taskId: number, outcome: BatchComputeOutcome) => void;
    },
  ): number {
    const taskId = this.invalidate();
    options.onStart?.(taskId);

    if (typeof Worker === "function") {
      try {
        const worker = new Worker(
          new URL(
            "../../utils/fileChecksum/checksumWorker.ts",
            import.meta.url,
          ),
          { type: "module" },
        );
        this.activeWorker = worker;

        worker.onmessage = (
          event: MessageEvent<FileChecksumWorkerResponse>,
        ) => {
          const msg = event.data;
          if (msg.taskId !== this.currentTaskId) return;
          if (msg.type === "progress") {
            options.onProgress?.(taskId, msg.progress);
            return;
          }
          if (msg.type === "done-batch") {
            if (this.activeWorker === worker) {
              this.activeWorker = null;
            }
            worker.terminate();
            options.onComplete(taskId, msg.outcome);
          }
        };

        worker.onerror = () => {
          if (taskId !== this.currentTaskId) return;
          if (this.activeWorker === worker) {
            this.activeWorker = null;
          }
          worker.terminate();
          this.runBatchMainThread(taskId, files, options);
        };

        const req: FileChecksumWorkerRequest = {
          mode: "batch",
          taskId,
          files,
          algorithms: options.algorithms,
          perFileAlgorithms: options.perFileAlgorithms
            ? Array.from(options.perFileAlgorithms.entries())
            : undefined,
          maxBatchFiles: options.maxBatchFiles,
          maxSingleFileBytes: options.maxSingleFileBytes,
          maxTotalBatchBytes: options.maxTotalBatchBytes,
          chunkBytes: options.chunkBytes,
        };
        worker.postMessage(req);
        return taskId;
      } catch {
        // Fallback to chunked main-thread streaming below
      }
    }

    this.runBatchMainThread(taskId, files, options);
    return taskId;
  }

  private runBatchMainThread(
    taskId: number,
    files: BatchFileInput[],
    options: {
      algorithms: HashAlgorithmId[];
      perFileAlgorithms?: Map<string, HashAlgorithmId[]>;
      maxBatchFiles?: number;
      maxSingleFileBytes?: number;
      maxTotalBatchBytes?: number;
      chunkBytes?: number;
      onProgress?: (taskId: number, progress: ChecksumProgressInfo) => void;
      onComplete: (taskId: number, outcome: BatchComputeOutcome) => void;
    },
  ): void {
    const abortController = new AbortController();
    this.activeAbort = abortController;

    void computeBatchFileChecksums(files, {
      algorithms: options.algorithms,
      perFileAlgorithms: options.perFileAlgorithms,
      maxBatchFiles: options.maxBatchFiles,
      maxSingleFileBytes: options.maxSingleFileBytes,
      maxTotalBatchBytes: options.maxTotalBatchBytes,
      chunkBytes: options.chunkBytes,
      yieldBetweenChunks: true,
      signal: abortController.signal,
      onProgress: (progress) => {
        if (taskId !== this.currentTaskId) return;
        options.onProgress?.(taskId, progress);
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
