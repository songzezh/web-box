/**
 * @file Vite plugins, source alias and deployment base; Pages uses an explicit CLI base
 * override.
 *
 * Vite 插件、源代码别名及部署基础路径；Pages 通过命令行显式覆盖 base。
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/*
 * https://vite.dev/config/
 *
 * Vite 配置参考。
 */
/**
 * React/Tailwind plugins transform source, @ resolves to src, and VITE_BASE_PATH
 * overrides the default root deployment base.
 *
 * 构建配置：React 与 Tailwind 插件处理源代码，@ 映射 src；部署基础路径优先取 VITE_BASE_PATH。
 */
export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});