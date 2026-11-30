/**
 * @file Public keycap exports keep consumers independent of implementation-file paths.
 *
 * 公开键帽导出，使消费者不依赖具体实现文件路径。
 */
export { KeyboardKey } from "./KeyboardKey";
export type {
  KeyboardKeyProps,
  KeyboardKeySize,
  KeyboardKeyState,
} from "./KeyboardKey";
