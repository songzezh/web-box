/**
 * @file Dedicated Web Worker for offloading large Base32 / Base58 operations
 * off the main thread (T-38 / FEAT-T-38).
 * Pure in-memory local execution; zero network I/O, zero storage, zero logging.
 */
import { processBase32Base58 } from "./engine.ts";
import type {
  Base32Base58Options,
  Base32Base58Outcome,
  CodecDirection,
} from "./types.ts";

export interface Base32Base58WorkerRequest {
  taskId: number;
  source: string;
  direction: CodecDirection;
  options: Base32Base58Options;
}

export interface Base32Base58WorkerResponse {
  taskId: number;
  result: Base32Base58Outcome;
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<Base32Base58WorkerRequest>) => void) | null;
  postMessage: (message: Base32Base58WorkerResponse) => void;
};

workerScope.onmessage = (event: MessageEvent<Base32Base58WorkerRequest>) => {
  const { taskId, source, direction, options } = event.data;
  const result = processBase32Base58(source, direction, options);
  workerScope.postMessage({ taskId, result });
};
