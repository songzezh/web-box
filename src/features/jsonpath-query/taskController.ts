/**
 * @file Pure monotonic taskId coordinator for JSONPath query operations.
 * Ensures that editing JSON/expression, clearing, unmounting, or starting a newer
 * query immediately invalidates and discards stale results.
 *
 * 单调递增 taskId 防竞态控制器。
 */
import {
  queryJsonPath,
  type JsonPathQueryOptions,
  type JsonPathQueryResult,
} from "../../utils/jsonPathTool/index.ts";

export interface JsonPathTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: JsonPathQueryResult) => void;
}

export type TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class JsonPathTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private readonly scheduler: TaskScheduler;

  constructor(scheduler: TaskScheduler = defaultScheduler) {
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

  submit(
    jsonSource: string,
    expression: string,
    options: JsonPathQueryOptions,
    callbacks: JsonPathTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = queryJsonPath(jsonSource, expression, options);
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
