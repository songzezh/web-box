/**
 * @file Dedicated Web Worker for offloading local file HMAC computation off the main thread.
 * Receives a local File/Blob reference and key string in pure browser memory (never sent over
 * network), emits progress percentages, and returns the HmacComputeOutcome.
 */

import { computeHmacFile } from "./engine.ts";
import type {
  HmacAlgorithmSelection,
  HmacComputeOutcome,
  HmacInputEncoding,
} from "./types.ts";

export interface HmacWorkerRequest {
  taskId: number;
  file: Blob;
  key: string;
  keyEncoding: HmacInputEncoding;
  algorithm: HmacAlgorithmSelection;
  maxKeyBytes?: number;
  maxFileBytes?: number;
}

export type HmacWorkerResponse =
  | { type: "progress"; taskId: number; percent: number }
  | { type: "done"; taskId: number; outcome: HmacComputeOutcome };

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<HmacWorkerRequest>) => void) | null;
  postMessage: (message: HmacWorkerResponse) => void;
};

workerScope.onmessage = async (event: MessageEvent<HmacWorkerRequest>) => {
  const { taskId, file, key, keyEncoding, algorithm, maxKeyBytes, maxFileBytes } =
    event.data;
  const outcome = await computeHmacFile(file, key, {
    algorithm,
    keyEncoding,
    maxKeyBytes,
    maxFileBytes,
    onProgress: (percent) => {
      workerScope.postMessage({ type: "progress", taskId, percent });
    },
  });
  workerScope.postMessage({ type: "done", taskId, outcome });
};
