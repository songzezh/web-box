/**
 * @file Pure monotonic taskId race-protection controller for T-26 YAML/JSON operations.
 * Editing input, changing options, clearing, or triggering a newer conversion
 * immediately invalidates any in-flight older task so stale results can never commit.
 *
 * T-26 单调递增 taskId 防竞态控制器：输入/配置变更、清空或新任务提交时立即作废旧任务。
 */
import type { YamlJsonOutcome } from "../../utils/yamlJson/index.ts";

export interface YamlJsonTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, outcome: YamlJsonOutcome) => void;
}

export type TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class YamlJsonTaskController {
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
    runner: () => YamlJsonOutcome,
    callbacks: YamlJsonTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const outcome = runner();
      if (taskId !== this.currentTaskId) {
        return;
      }
      callbacks.onComplete(taskId, outcome);
    });

    this.cancelPending = cancel;
    return taskId;
  }

  dispose(): void {
    this.invalidate();
  }
}
