/**
 * @file Dedicated Web Worker for offloading large HTML validation, formatting,
 * and minification off the main thread (T-31).
 * Pure in-memory local execution; never performs network I/O or logging.
 */
import { processHtml } from "./index.ts";
import type { HtmlProcessOptions, HtmlProcessResult } from "./types.ts";

export interface HtmlWorkerRequest {
  taskId: number;
  source: string;
  options: HtmlProcessOptions;
}

export interface HtmlWorkerResponse {
  taskId: number;
  result: HtmlProcessResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<HtmlWorkerRequest>) => void) | null;
  postMessage: (message: HtmlWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<HtmlWorkerRequest>) => {
  const { taskId, source, options } = event.data;
  const result = processHtml(source, options);
  workerScope.postMessage({ taskId, result });
};
