/**
 * @file Same-origin Vite module Web Worker for T-40 File Checksum Verification.
 * Streams local File/Blob chunks off the main thread with O(CHUNK_SIZE) memory,
 * emits throttled progress updates, and returns the structured outcome.
 *
 * Zero network requests, zero storage writes, zero console logging.
 */

import {
  computeBatchFileChecksums,
  computeSingleFileChecksum,
} from "./engine.ts";
import type {
  BatchComputeOutcome,
  BatchFileInput,
  ChecksumProgressInfo,
  HashAlgorithmId,
  SingleFileChecksumOutcome,
} from "./types.ts";

export type FileChecksumWorkerRequest =
  | {
      mode: "single";
      taskId: number;
      file: Blob;
      fileName: string;
      lastModified: number;
      mimeType: string;
      algorithms: HashAlgorithmId[];
      maxSingleFileBytes?: number;
      chunkBytes?: number;
    }
  | {
      mode: "batch";
      taskId: number;
      files: BatchFileInput[];
      algorithms: HashAlgorithmId[];
      perFileAlgorithms?: Array<[string, HashAlgorithmId[]]>;
      maxBatchFiles?: number;
      maxSingleFileBytes?: number;
      maxTotalBatchBytes?: number;
      chunkBytes?: number;
    };

export type FileChecksumWorkerResponse =
  | {
      type: "progress";
      taskId: number;
      progress: ChecksumProgressInfo;
    }
  | {
      type: "done-single";
      taskId: number;
      outcome: SingleFileChecksumOutcome;
    }
  | {
      type: "done-batch";
      taskId: number;
      outcome: BatchComputeOutcome;
    };

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<FileChecksumWorkerRequest>) => void) | null;
  postMessage: (message: FileChecksumWorkerResponse) => void;
};

workerScope.onmessage = async (
  event: MessageEvent<FileChecksumWorkerRequest>,
) => {
  const req = event.data;

  if (req.mode === "single") {
    const outcome = await computeSingleFileChecksum(req.file, {
      fileName: req.fileName,
      lastModified: req.lastModified,
      mimeType: req.mimeType,
      algorithms: req.algorithms,
      maxSingleFileBytes: req.maxSingleFileBytes,
      chunkBytes: req.chunkBytes,
      onProgress: (progress) => {
        workerScope.postMessage({
          type: "progress",
          taskId: req.taskId,
          progress,
        });
      },
    });
    workerScope.postMessage({
      type: "done-single",
      taskId: req.taskId,
      outcome,
    });
    return;
  }

  const perFileMap = req.perFileAlgorithms
    ? new Map<string, HashAlgorithmId[]>(req.perFileAlgorithms)
    : undefined;

  const outcome = await computeBatchFileChecksums(req.files, {
    algorithms: req.algorithms,
    perFileAlgorithms: perFileMap,
    maxBatchFiles: req.maxBatchFiles,
    maxSingleFileBytes: req.maxSingleFileBytes,
    maxTotalBatchBytes: req.maxTotalBatchBytes,
    chunkBytes: req.chunkBytes,
    onProgress: (progress) => {
      workerScope.postMessage({
        type: "progress",
        taskId: req.taskId,
        progress,
      });
    },
  });

  workerScope.postMessage({
    type: "done-batch",
    taskId: req.taskId,
    outcome,
  });
};
