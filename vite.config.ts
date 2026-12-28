/**
 * @file Vite plugins, source alias and deployment base; Pages uses an explicit CLI base
 * override.
 *
 * Vite 插件、源代码别名及部署基础路径；Pages 通过命令行显式覆盖 base。
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { mkdirSync, writeFileSync } from "node:fs";
import { resourceDevWriterPlugin } from "./scripts/viteResourceDevWriter.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROBOTS_DIRECTIVE = "noindex, nofollow, noarchive, nosnippet, noimageindex";

const ROBOTS_META_TARGETS = [
  "robots",
  "googlebot",
  "bingbot",
  "Baiduspider",
  "GPTBot",
] as const;

const ROBOTS_TXT_CONTENT = `# Disallow all search engines and AI crawlers from indexing or scraping this site.
# Static hosting note:
# - When deployed under a subpath (e.g. /web-box/ via npm run build:pages on GitHub Pages),
#   crawlers only auto-discover /robots.txt at the domain root; per-page HTML <meta name="robots">
#   tags act as the primary anti-indexing directive.
# - GitHub Pages does not support custom HTTP response headers. On platforms that support custom
#   headers (Cloudflare Pages, Netlify, Nginx), also configure:
#   X-Robots-Tag: noindex, nofollow, noarchive, nosnippet

User-agent: Googlebot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: Bingbot
Disallow: /

User-agent: Baiduspider
Disallow: /

User-agent: GPTBot
Disallow: /

User-agent: ChatGPT-User
Disallow: /

User-agent: OAI-SearchBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: anthropic-ai
Disallow: /

User-agent: CCBot
Disallow: /

User-agent: Bytespider
Disallow: /

User-agent: PerplexityBot
Disallow: /

User-agent: Amazonbot
Disallow: /

User-agent: Applebot-Extended
Disallow: /

User-agent: *
Disallow: /
`;

/**
 * Production-only anti-indexing plugin: injects robots meta tags and a minimal <noscript>
 * fallback into built HTML, and emits dist/robots.txt. Development and test servers stay untouched.
 *
 * 仅在生产构建生效的防收录插件：向构建产物 HTML 注入 robots 元标签与极简 <noscript> 提示，
 * 并输出 dist/robots.txt；开发与测试服务器不受影响。
 */
function antiIndexingBuildPlugin(): Plugin {
  return {
    name: "anti-indexing-build",
    apply: "build",
    transformIndexHtml() {
      return [
        ...ROBOTS_META_TARGETS.map((name) => ({
          tag: "meta",
          attrs: { name, content: ROBOTS_DIRECTIVE },
          injectTo: "head-prepend" as const,
        })),
        {
          tag: "noscript",
          children:
            '<main style="max-width:40rem;margin:4rem auto;padding:0 1.5rem;font-family:system-ui,-apple-system,sans-serif"><h1>JavaScript Required</h1><p>Please enable JavaScript in a supported browser to continue.</p></main>',
          injectTo: "body" as const,
        },
      ];
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: ROBOTS_TXT_CONTENT,
      });
    },
  };
}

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
  plugins: [
    react(),
    tailwindcss(),
    resourceDevWriterPlugin({
      resourcesDir: path.resolve(__dirname, "./src/data/resources"),
    }),
    antiIndexingBuildPlugin(),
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
