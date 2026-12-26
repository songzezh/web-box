/**
 * @file Monotonic taskId race-protection controller for T-01 Text Statistics & Case Converter.
 * Ensures input edits, mode switches, Clear actions, or newer executions immediately
 * invalidate and discard any stale conversion results.
 */

export type TextTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: TextTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class TextTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private readonly scheduler: TextTaskScheduler;

  constructor(scheduler: TextTaskScheduler = defaultScheduler) {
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

  dispose(): void {
    this.invalidate();
  }
}
