/**
 * @file Flat ESLint configuration scoped to TypeScript source; checks do not enable
 * automatic fixes.
 *
 * 面向 TypeScript 源代码的扁平 ESLint 配置；检查不启用自动修复。
 */
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

/**
 * Apply recommended TypeScript/TSX, Hooks and Fast Refresh rules; ignore dist output.
 *
 * 仅对 TypeScript/TSX 启用推荐规则、React Hooks 与 Fast Refresh 检查；忽略 dist 构建产物。
 */
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
])
