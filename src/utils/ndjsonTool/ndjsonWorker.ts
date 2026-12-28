/**
 * @file Dedicated Web Worker for offloading large NDJSON / JSON Array conversion
 * and validation off the main thread (T-32 / FEAT-T-32).
 * Pure in-memory local execution; zero network I/O, zero storage, zero logging.
 */
import { processNdjson } from "./engine.ts";
import type { NdjsonProcessOptions, NdjsonProcessResult } from "./types.ts";

export interface NdjsonWorkerRequest {
  taskId: number;
  source: string;
  options: NdjsonProcessOptions;
}

export interface NdjsonWorkerResponse {
  taskId: number;
  result: NdjsonProcessResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<NdjsonWorkerRequest>) => void) | null;
  postMessage: (message: NdjsonWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<NdjsonWorkerRequest>) => {
  const { taskId, source, options } = event.data;
  const result = processNdjson(source, options);
  workerScope.postMessage({ taskId, result });
};
