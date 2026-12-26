/**
 * @file Monotonic taskId race-protection controller for T-03 Base64 Tool.
 * Ensures that input edits, config changes, mode switches, Clear actions, or newer
 * operations immediately invalidate and discard any in-flight older task results.
 */

export type Base64TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: Base64TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class Base64TaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private readonly scheduler: Base64TaskScheduler;

  constructor(scheduler: Base64TaskScheduler = defaultScheduler) {
    this.scheduler = scheduler;
  }

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  /**
   * Immediately invalidate any queued or in-flight task.
   */
  invalidate(): number {
    this.currentTaskId += 1;
    if (this.cancelPending) {
      this.cancelPending();
      this.cancelPending = null;
    }
    return this.currentTaskId;
  }

  /**
   * Schedule a synchronous compute task with monotonic taskId race protection.
   */
  submitSync<T>(
    runner: () => T,
    callbacks: {
      onStart?: (taskId: number) => void;
      onComplete: (taskId: number, result: T) => void;
    },
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = runner();
      if (taskId !== this.currentTaskId) {
        return;
      }
      callbacks.onComplete(taskId, result);
    });

    this.cancelPending = cancel;
    return taskId;
  }

  /**
   * Execute an async task (e.g. local File.arrayBuffer() read + encode) with monotonic taskId protection.
   */
  submitAsync<T>(
    runner: () => Promise<T>,
    callbacks: {
      onStart?: (taskId: number) => void;
      onComplete: (taskId: number, result: T) => void;
      onError?: (taskId: number) => void;
    },
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    void Promise.resolve()
      .then(() => runner())
      .then(
        (result) => {
          if (taskId !== this.currentTaskId) {
            return;
          }
          callbacks.onComplete(taskId, result);
        },
        () => {
          if (taskId !== this.currentTaskId) {
            return;
          }
          callbacks.onError?.(taskId);
        },
      );

    return taskId;
  }

  dispose(): void {
    this.invalidate();
  }
}
