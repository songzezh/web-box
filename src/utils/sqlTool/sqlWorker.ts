/**
 * @file Dedicated Web Worker for offloading large SQL validation, formatting,
 * and minification off the main thread (T-30).
 * Pure in-memory local execution; never performs network I/O or logging.
 */
import { processSql } from "./index.ts";
import type { SqlProcessOptions, SqlProcessResult } from "./types.ts";

export interface SqlWorkerRequest {
  taskId: number;
  source: string;
  options: SqlProcessOptions;
}

export interface SqlWorkerResponse {
  taskId: number;
  result: SqlProcessResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<SqlWorkerRequest>) => void) | null;
  postMessage: (message: SqlWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<SqlWorkerRequest>) => {
  const { taskId, source, options } = event.data;
  const result = processSql(source, options);
  workerScope.postMessage({ taskId, result });
};
