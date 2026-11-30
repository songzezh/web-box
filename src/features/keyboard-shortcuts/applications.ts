/**
 * @file Application IDs, translated title keys and icons shared by sidebar and page state.
 *
 * 侧栏与页面状态共用的应用 ID、翻译标题键及图标。
 */
import { Keyboard, Terminal } from 'lucide-react'

/**
 * Single application-sidebar catalog; IDs constrain parent state and nameKey targets the
 * tools namespace.
 *
 * 应用侧栏的唯一数据源；ID 同时约束父级 State，nameKey 指向 tools namespace。
 */
export const applications = [
  { id: 'general', nameKey: 'shortcuts.general', icon: Keyboard },
  { id: 'vim', nameKey: 'shortcuts.vim', icon: Terminal },
] as const

/**
 * Application IDs derived from the sidebar catalog; add new applications there before
 * using them in controlled state.
 *
 * 从侧栏目录推导的应用 ID；新增应用须先登记目录，再用于受控状态。
 */
export type ApplicationId = typeof applications[number]['id']
/**
 * Resolve title keys for registered apps; ApplicationId constrains types, so callers must
 * also ensure runtime IDs are valid.
 *
 * 返回已登记应用的标题键；参数受 ApplicationId 限制，调用方应保证运行时 ID 同样有效。
 */
export const applicationNameKey = (id: ApplicationId) => applications.find(app => app.id === id)!.nameKey

