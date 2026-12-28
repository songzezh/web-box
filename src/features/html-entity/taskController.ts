/**
 * @file Monotonic taskId race-protection controller for T-35 HTML Entity Encode / Decode.
 * Ensures that input edits, option changes, Clear actions, or newer executions
 * immediately invalidate and discard any stale task results.
 */

export type HtmlEntityTaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: HtmlEntityTaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class HtmlEntityTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private readonly scheduler: HtmlEntityTaskScheduler;

  constructor(scheduler: HtmlEntityTaskScheduler = defaultScheduler) {
    this.scheduler = scheduler;
  }

  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  invalidate(): number {
    this.currentTaskId += 1;
    if (this.cancelPending) {
      this.cancelPending();
      this.cancelPending = null;
    }
    return this.currentTaskId;
  }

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
