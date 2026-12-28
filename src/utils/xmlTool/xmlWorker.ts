/**
 * @file Dedicated Web Worker for offloading large XML validation, formatting,
 * and minification off the main thread.
 * Pure in-memory local execution; never performs network I/O or logging.
 */
import { processXml } from "./index.ts";
import type { XmlProcessOptions, XmlProcessResult } from "./types.ts";

export interface XmlWorkerRequest {
  taskId: number;
  source: string;
  options: XmlProcessOptions;
}

export interface XmlWorkerResponse {
  taskId: number;
  result: XmlProcessResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<XmlWorkerRequest>) => void) | null;
  postMessage: (message: XmlWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<XmlWorkerRequest>) => {
  const { taskId, source, options } = event.data;
  const result = processXml(source, options);
  workerScope.postMessage({ taskId, result });
};
