/**
 * Shared theme preference and resolved page colors.
 * 共享主题偏好与页面实际配色。
 */
import { useSyncExternalStore } from 'react'

export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
const themeKey = 'web-box-theme'
const systemQuery = '(prefers-color-scheme: dark)'

function readPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(themeKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* Fall back to system. 回退到系统主题。 */ }
  return 'system'
}

let preference: ThemePreference = 'system'
let initialized = false
const listeners = new Set<() => void>()
let media: MediaQueryList | undefined
let snapshot: { preference: ThemePreference; resolvedTheme: ResolvedTheme } | undefined

function getSnapshot() {
  // Read on first use so preferences saved before mounting are honored.
  // 首次使用时读取，确保挂载前保存的偏好生效。
  if (!initialized) {
    preference = readPreference()
    initialized = true
  }
  const resolvedTheme: ResolvedTheme = preference === 'system'
    ? ((media ?? matchMedia(systemQuery)).matches ? 'dark' : 'light')
    : preference
  if (!snapshot || snapshot.preference !== preference || snapshot.resolvedTheme !== resolvedTheme) {
    snapshot = { preference, resolvedTheme }
  }
  return snapshot
}

function updateTheme() {
  document.documentElement.dataset.theme = getSnapshot().resolvedTheme
  for (const listener of listeners) listener()
}

function syncSystemListener() {
  media?.removeEventListener('change', updateTheme)
  media = undefined
  if (listeners.size && preference === 'system') {
    media = matchMedia(systemQuery)
    media.addEventListener('change', updateTheme)
  }
}

function onStorage(event: StorageEvent) {
  if (event.key !== themeKey && event.key !== null) return
  preference = readPreference()
  syncSystemListener()
  updateTheme()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage)
    syncSystemListener()
    updateTheme()
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) {
      window.removeEventListener('storage', onStorage)
      syncSystemListener()
    }
  }
}

function toggleTheme() {
  preference = preference === 'light' ? 'dark' : preference === 'dark' ? 'system' : 'light'
  try { localStorage.setItem(themeKey, preference) } catch { /* Keep shared memory state. 保留共享内存状态。 */ }
  syncSystemListener()
  updateTheme()
}

/** Single subscription for every consumer, including when storage is unavailable.
 * 所有使用方共享订阅与状态，存储不可用时仍保持同步。
 */
export function useTheme() {
  const state = useSyncExternalStore(subscribe, getSnapshot)
  return { ...state, toggleTheme }
}
