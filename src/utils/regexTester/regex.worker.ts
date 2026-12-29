/**
 * @file Same-origin Vite module Web Worker for T-06 Regular Expression Tester.
 * Executes `executeRegexTest` off the main thread so catastrophic backtracking
 * (ReDoS) can be terminated cleanly via `worker.terminate()`.
 *
 * Zero network requests, zero storage writes, zero console logging.
 */
import { executeRegexTest } from "./engine.ts";
import type { RegexTestInput, RegexTestResult } from "./types.ts";

export interface RegexWorkerRequest {
  taskId: number;
  input: RegexTestInput;
}

export interface RegexWorkerResponse {
  taskId: number;
  result: RegexTestResult;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<RegexWorkerRequest>) => void) | null;
  postMessage: (message: RegexWorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<RegexWorkerRequest>) => {
  const { taskId, input } = event.data;
  const result = executeRegexTest(input);
  workerScope.postMessage({ taskId, result });
};
