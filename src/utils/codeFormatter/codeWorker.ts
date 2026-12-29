/**
 * @file Dedicated Web Worker for offloading large HTML / CSS / JS validation,
 * formatting, and safe minification off the main thread (merged T-31 + T-55).
 * Pure in-memory local execution; never performs network I/O or logging.
 */
import { processCode } from "./index.ts";
import type { CodeProcessOptions, CodeProcessResult } from "./types.ts";

export interface CodeWorkerRequest {
  taskId: number;
  source: string;
  options: CodeProcessOptions;
}

export interface CodeWorkerResponse {
  taskId: number;
  result: CodeProcessResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<CodeWorkerRequest>) => void) | null;
  postMessage: (message: CodeWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<CodeWorkerRequest>) => {
  const { taskId, source, options } = event.data;
  const result = processCode(source, options);
  workerScope.postMessage({ taskId, result });
};
