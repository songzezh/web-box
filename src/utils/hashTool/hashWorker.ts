/**
 * @file Dedicated Web Worker for offloading local file hash computation off the main thread.
 * Receives a local File/Blob reference (pure in-memory, never transmitted over network),
 * emits progress percentages, and posts back the HashComputeOutcome.
 */

import { computeFileHashes } from "./engine.ts";
import type { HashAlgorithmId, HashComputeOutcome } from "./types.ts";

export interface HashWorkerRequest {
  taskId: number;
  file: Blob;
  algorithms?: HashAlgorithmId[];
  maxFileBytes?: number;
}

export type HashWorkerResponse =
  | { type: "progress"; taskId: number; percent: number }
  | { type: "done"; taskId: number; outcome: HashComputeOutcome };

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<HashWorkerRequest>) => void) | null;
  postMessage: (message: HashWorkerResponse) => void;
};

workerScope.onmessage = async (event: MessageEvent<HashWorkerRequest>) => {
  const { taskId, file, algorithms, maxFileBytes } = event.data;
  const outcome = await computeFileHashes(file, {
    algorithms,
    maxFileBytes,
    onProgress: (percent) => {
      workerScope.postMessage({ type: "progress", taskId, percent });
    },
  });
  workerScope.postMessage({ type: "done", taskId, outcome });
};
