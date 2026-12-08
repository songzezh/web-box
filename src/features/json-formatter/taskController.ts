/**
 * @file Pure monotonic taskId coordinator for JSON tool operations.
 * Guarantees that editing input, changing options, clearing, or triggering a newer
 * operation immediately invalidates and discards any in-flight older task result.
 *
 * 单调递增 taskId 防竞态控制器：输入/配置变更、清空或重复/交替触发操作时，
 * 立即作废并丢弃旧任务结果，仅允许最新任务更新界面。
 */
import {
  processJson,
  type JsonProcessOptions,
  type JsonProcessResult,
} from "../../utils/jsonTool/index.ts";

export interface JsonTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: JsonProcessResult) => void;
}

export type TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class JsonTaskController {
  private currentTaskId = 0;
  private cancelPending: (() => void) | null = null;
  private readonly scheduler: TaskScheduler;

  constructor(scheduler: TaskScheduler = defaultScheduler) {
    this.scheduler = scheduler;
  }

  /** Return the latest issued task ID (useful for diagnostics/testing). */
  getLatestTaskId(): number {
    return this.currentTaskId;
  }

  /**
   * Invalidate any currently queued or in-flight task so it can never commit stale output.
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
   * Submit a new JSON operation snapshot. Supersedes any earlier task immediately.
   */
  submit(
    source: string,
    options: JsonProcessOptions,
    callbacks: JsonTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = processJson(source, options);
      if (taskId !== this.currentTaskId) {
        return;
      }
      callbacks.onComplete(taskId, result);
    });

    this.cancelPending = cancel;
    return taskId;
  }

  /** Release pending timers on unmount. */
  dispose(): void {
    this.invalidate();
  }
}
