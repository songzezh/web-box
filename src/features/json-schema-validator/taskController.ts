/**
 * @file Pure monotonic taskId coordinator for JSON Schema validation operations.
 * Ensures that editing schema/data, changing draft/format options, clearing, or
 * triggering a newer validation immediately invalidates and discards stale results.
 *
 * 单调递增 taskId 防竞态控制器。
 */
import {
  validateJsonSchema,
  type SchemaValidationOptions,
  type SchemaValidationResult,
} from "../../utils/jsonSchemaTool/index.ts";

export interface JsonSchemaTaskCallbacks {
  onStart?: (taskId: number) => void;
  onComplete: (taskId: number, result: SchemaValidationResult) => void;
}

export type TaskScheduler = (fn: () => void) => () => void;

const defaultScheduler: TaskScheduler = (fn) => {
  const timerId = setTimeout(fn, 0);
  return () => clearTimeout(timerId);
};

export class JsonSchemaTaskController {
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
    schemaSource: string,
    dataSource: string,
    options: SchemaValidationOptions,
    callbacks: JsonSchemaTaskCallbacks,
  ): number {
    const taskId = this.invalidate();
    callbacks.onStart?.(taskId);

    const cancel = this.scheduler(() => {
      if (taskId !== this.currentTaskId) {
        return;
      }
      this.cancelPending = null;
      const result = validateJsonSchema(schemaSource, dataSource, options);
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
