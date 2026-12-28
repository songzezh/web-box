/**
 * @file Monotonic taskId anti-race controller with optional Web Worker offloading
 * for T-38 Base32 / Base58 Encode & Decode (FEAT-T-38).
 *
 * Guarantees:
 * - Editing input, changing options, clearing, unmounting, or starting a newer
 *   operation immediately invalidates any in-flight task and terminates any active Worker.
 * - Stale results can NEVER commit to the UI.
 */
import {
  BASE32_BASE58_LIMITS,
  processBase32Base58,
  type Base32Base58Options,
  type Base32Base58Outcome,
  type CodecDirection,
} from "../../utils/base32Base58/index.ts";
import type { Base32Base58WorkerResponse } from "../../utils/base32Base58/base32Base58Worker.ts";

export interface Base32Base58TaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: Base32Base58Outcome) => void;
}

export type Base32Base58TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: Base32Base58TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class Base32Base58TaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private activeWorker: Worker | null = null;
  private readonly scheduler: Base32Base58TaskScheduler;
  private readonly allowWorker: boolean;

  constructor(
    scheduler: Base32Base58TaskScheduler = defaultScheduler,
    allowWorker = true,
  ) {
    this.scheduler = scheduler;
    this.allowWorker = allowWorker;
  }

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  private terminateWorker(): void {
    if (this.activeWorker) {
      this.activeWorker.terminate();
      this.activeWorker = null;
    }
  }

  invalidate(): number {
    this.currentTaskId += 1;
    if (this.cancelPending) {
      this.cancelPending();
      this.cancelPending = null;
    }
    this.terminateWorker();
    return this.currentTaskId;
  }

  submit(
    source: string,
    direction: CodecDirection,
    options: Base32Base58Options,
    callbacks: Base32Base58TaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const threshold =
      options.algorithm === "base58"
        ? BASE32_BASE58_LIMITS.base58WorkerThresholdBytes
        : BASE32_BASE58_LIMITS.base32WorkerThresholdBytes;

    const canUseWorker =
      this.allowWorker &&
      source.length >= threshold &&
      typeof Worker === "function" &&
      typeof window !== "undefined";

    if (canUseWorker) {
      try {
        const worker = new Worker(
          new URL(
            "../../utils/base32Base58/base32Base58Worker.ts",
            import.meta.url,
          ),
          { type: "module" },
        );
        this.activeWorker = worker;
        worker.onmessage = (
          event: MessageEvent<Base32Base58WorkerResponse>,
        ) => {
          if (
            event.data.taskId !== this.currentTaskId ||
            taskId !== this.currentTaskId
          ) {
            return;
          }
          this.terminateWorker();
          callbacks.onComplete(taskId, event.data.result);
        };
        worker.onerror = () => {
          if (taskId !== this.currentTaskId) {
            return;
          }
          this.terminateWorker();
          const fallbackResult = processBase32Base58(
            source,
            direction,
            options,
          );
          if (taskId === this.currentTaskId) {
            callbacks.onComplete(taskId, fallbackResult);
          }
        };
        worker.postMessage({ taskId, source, direction, options });
        return taskId;
      } catch {
        this.terminateWorker();
      }
    }

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = processBase32Base58(source, direction, options);
      if (taskId !== this.currentTaskId) {
        return;
      }
      callbacks.onComplete(taskId, result);
    });

    this.cancelPending = cancel;
    return taskId;
  }

  dispose(): void {
    this.invalidate();
  }
}
