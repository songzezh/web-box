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
import { mkdirSync, writeFileSync } from "node:fs";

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
  plugins: [react(), tailwindcss(),
    // Opt-in module attribution stays outside dist. / 按需生成模块归属报告，不进入部署目录。
    process.env.ANALYZE_BUILD === "1" && {
      name: "build-module-report",
      apply: "build" as const,
      generateBundle(_options, bundle) {
        const report = Object.values(bundle).filter(item => item.type === "chunk").map(chunk => ({
          file: chunk.fileName,
          imports: chunk.imports,
          dynamicImports: chunk.dynamicImports,
          modules: Object.entries(chunk.modules).map(([id, info]) => ({ id: id.replace(/\\/g, "/"), bytes: info.renderedLength })).sort((a, b) => b.bytes - a.bytes),
        }));
        mkdirSync(".build-analysis", { recursive: true });
        writeFileSync(".build-analysis/modules.json", JSON.stringify(report, null, 2));
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
