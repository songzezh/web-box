/**
 * @file Shortcut model and pure display conversion for ShortcutSequence; no system
 * shortcuts are registered/executed.
 *
 * 快捷键数据模型与纯转换函数；输出由 ShortcutSequence 消费，不注册或执行系统快捷键。
 */
import type { ShortcutSequenceStep } from '../../components/shortcuts'

/**
 * Vim mode labels used both as data constraints and filter choices.
 *
 * 用于数据约束与筛选选项的 Vim 模式标签。
 */
export const modes = ['Normal', 'Insert', 'Visual', 'Visual Block', 'Replace', 'Command-line'] as const
/**
 * Stable shortcut-category IDs; relatedCategories uses this same set.
 *
 * 稳定快捷键分类 ID，relatedCategories 复用同一集合。
 */
export const categories = ['modes', 'navigation', 'editing', 'clipboard', 'search', 'files', 'windows', 'formatting', 'marks'] as const
/**
 * Allowed mode derived from the mode catalog.
 *
 * 从模式目录推导的允许模式。
 */
export type Mode = typeof modes[number]
/**
 * Vim shortcut contract; mode/compatibility/category drive filters while kind describes
 * input.
 *
 * Vim 快捷键数据契约；模式、兼容性与分类用于筛选，kind 用于解释输入方式。
 */
export interface Shortcut {
  /**
   * Unique row ID and parent expansion key.
   *
   * 列表唯一标识及父级展开项标识。
   */
  id: string
  /**
   * Raw key string for display/step parsing.
   *
   * 用于显示和步骤解析的原始键串。
   */
  keys: string
  /**
   * Primary category constrained by this module categories.
   *
   * 主分类，必须属于本模块 categories。
   */
  category: typeof categories[number]
  /**
   * Optional related categories; omission matches only the primary category.
   *
   * 可选关联分类；未提供时只按主分类命中。
   */
  relatedCategories?: (typeof categories[number])[]
  /**
   * English/Simplified Chinese operation names.
   *
   * 英文与简体中文操作名称。
   */
  name: { en: string; 'zh-CN': string }
  /**
   * Applicable Vim modes.
   *
   * 适用的 Vim 模式集合。
   */
  modes: Mode[]
  /**
   * Optional target mode; omission hides the arrow and adds no target-mode filter match.
   *
   * 可选切换目标模式；缺省时不展示模式箭头，也不额外命中模式筛选。
   */
  targetMode?: Mode
  /**
   * Vi/Vim common, Vim-only or environment-dependent compatibility.
   *
   * Vi/Vim 共通、Vim 特有或取决于环境的条件支持标签。
   */
  compatibility: 'vi-vim' | 'vim' | 'conditional'
  /**
   * Input kind: chord, sequence or command requiring submission.
   *
   * 输入方式：组合键、顺序按键或需要提交的命令。
   */
  kind: 'chord' | 'sequence' | 'command'
}
/**
 * Alias of the shared presentation step so parsing and rendering use one contract.
 *
 * 共享展示步骤的别名，使解析与渲染复用同一契约。
 */
export type KeyStep = ShortcutSequenceStep

/*
 * ANSI physical keys, independent of the selected operating system.
 *
 * 采用 ANSI 物理按键，与选定操作系统无关。
 */
/**
 * Map one character to ANSI physical keys; uppercase/shifted symbols include ShiftLeft.
 * Unsupported characters yield an empty array without OS remapping.
 *
 * 将单字符映射为 ANSI 物理按键；大写字母与移位符号包含 ShiftLeft。
 * @param character - Single character to map.
 *
 * 待映射的单字符
 * @returns Physical-key identifiers; unsupported input yields an empty array without OS
 * remapping.
 *
 * 物理键标识；不支持的字符返回空数组，不做系统键位转换
 */
export function characterKeys(character: string): string[] {
  if (/^[a-z]$/i.test(character)) return [...(character === character.toUpperCase() ? ['ShiftLeft'] : []), `Key${character.toUpperCase()}`]
  if (/^[0-9]$/.test(character)) return [`Digit${character}`]
  const plain: Record<string, string> = { ' ': 'Space', '`': 'Backquote', '-': 'Minus', '=': 'Equal', '[': 'BracketLeft', ']': 'BracketRight', '\\': 'Backslash', ';': 'Semicolon', "'": 'Quote', ',': 'Comma', '.': 'Period', '/': 'Slash' }
  const shifted: Record<string, string> = { '~': 'Backquote', '!': 'Digit1', '@': 'Digit2', '#': 'Digit3', '$': 'Digit4', '%': 'Digit5', '^': 'Digit6', '&': 'Digit7', '*': 'Digit8', '(': 'Digit9', ')': 'Digit0', '_': 'Minus', '+': 'Equal', '{': 'BracketLeft', '}': 'BracketRight', '|': 'Backslash', ':': 'Semicolon', '"': 'Quote', '<': 'Comma', '>': 'Period', '?': 'Slash' }
  return shifted[character] ? ['ShiftLeft', shifted[character]] : plain[character] ? [plain[character]] : []
}
/**
 * Convert keys/kind into display steps: special-case Esc, parse modifier chords, then
 * append character steps. Non-modifier commands append Enter; unknown characters retain
 * labels.
 *
 * 将显示键串转换为顺序步骤；Esc 特判，修饰键前缀先解析组合，再按字符追加后续步骤。
 * @param shortcut - Original keys and input kind.
 *
 * 原始 keys 与输入种类 kind
 * @returns Display steps; non-modifier commands append Enter and unknown characters
 * retain labels.
 *
 * 展示用步骤；非修饰键分支的 command 末尾附加 Enter，未知字符仍保留 label
 */
export function shortcutSteps(shortcut: Pick<Shortcut, 'keys' | 'kind'>): KeyStep[] {
  if (shortcut.keys === 'Esc') return [{ label: 'Esc', codes: ['Escape'] }]
  if (/^(Ctrl|Shift|Alt|Cmd|Meta)\+/.test(shortcut.keys)) {
    const [chord, ...rest] = shortcut.keys.split(' ')
    const parts = chord.split('+')
    const character = parts.pop() ?? ''
    const modifiers: Record<string, string> = { Ctrl: 'ControlLeft', Shift: 'ShiftLeft', Alt: 'AltLeft', Cmd: 'MetaLeft', Meta: 'MetaLeft' }
    const codes = [...new Set([...parts.map(part => modifiers[part]).filter(Boolean), ...characterKeys(character)])]
    return [{ label: chord, codes }, ...rest.flatMap(value => [...value].map(label => ({ label, codes: characterKeys(label) }))) ]
  }
  const steps = [...shortcut.keys].map(label => ({ label, codes: characterKeys(label) }))
  if (shortcut.kind === 'command') steps.push({ label: 'Enter', codes: ['Enter'] })
  return steps
}
/**
 * Case-insensitive search of joined keys/bilingual names/modes/compatibility, excluding
 * categories. Trim query; empty queries match all.
 *
 * 对键串、中英文名称、模式及兼容性执行不区分大小写的子串搜索；不搜索分类字段。
 * @param shortcut - Entry to inspect.
 *
 * 待检查条目
 * @param query - Trimmed query; empty matches every entry.
 *
 * 去首尾空白的查询；空串匹配所有条目
 * @returns Whether any joined field matches.
 *
 * 是否命中任一合并字段
 */
export function matchesShortcut(shortcut: Shortcut, query: string): boolean {
  return [shortcut.keys, shortcut.name.en, shortcut.name['zh-CN'], ...shortcut.modes, shortcut.targetMode ?? '', shortcut.compatibility].join(' ').toLowerCase().includes(query.trim().toLowerCase())
}
