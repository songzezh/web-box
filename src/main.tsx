/**
 * @file Initialize i18n before mounting App in StrictMode/HashRouter; hash routing needs
 * no server path fallback.
 *
 * 应用启动入口：先初始化国际化，再以 StrictMode 与 HashRouter 挂载 App；hash 路由不依赖服务端路径回退。
 */
import './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.tsx'
import { guardAgainstCrawler } from './utils/antiCrawler.ts'

const rootElement = document.getElementById('root')
if (
  rootElement &&
  !guardAgainstCrawler({
    root: rootElement,
    env: {
      PROD: import.meta.env.PROD,
      VITE_DISABLE_ANTI_CRAWLER: String(import.meta.env.VITE_DISABLE_ANTI_CRAWLER ?? ''),
    },
  })
) {
  createRoot(rootElement).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>)
}
