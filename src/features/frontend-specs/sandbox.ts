/**
 * @file Pure helpers for iframe srcdoc assembly, spec filtering, DESIGN.md export,
 * and structured Copy-for-AI prompt generation.
 *
 * 沙盒 HTML 组装、条目检索、DESIGN.md 规范片段导出与 Copy for AI 提示词生成纯函数。
 */
import type {
  FrontendSpecItem,
  SpecCategory,
  SpecPlatform,
} from "../../data/frontendSpecs/index.ts";

const PLATFORM_LABELS: Record<SpecPlatform, string> = {
  web: "Web 页面 (Web Page)",
  desktop: "PC 端应用 (Desktop App)",
  mobile: "移动端 APP (Mobile App)",
};

/**
 * Filter Frontend Specs by category, target platform scenario, and multi-term search
 * across English term, Chinese title, aliases, tags, platforms, and summaries.
 */
export function filterFrontendSpecs(
  items: readonly FrontendSpecItem[],
  category: "all" | SpecCategory,
  search: string,
  platform: "all" | SpecPlatform = "all",
): FrontendSpecItem[] {
  const terms = search.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);

  return items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (platform !== "all" && !item.platforms.includes(platform)) return false;
    if (terms.length === 0) return true;
    const haystack = [
      item.id,
      item.term,
      item.title,
      ...(item.aliases ?? []),
      ...item.tags,
      ...item.platforms.map((p) => PLATFORM_LABELS[p]),
      item.summary,
      item.summaryEn,
    ]
      .join(" ")
      .toLocaleLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * Escape closing script tags inside inline script strings to prevent premature tag termination.
 */
function escapeInlineScript(js: string): string {
  return js.replace(/<\/script/gi, "<\\/script");
}

export const SANDBOX_TOKEN_MESSAGE_TYPE = "webbox:fs:update-tokens";

export interface SandboxViewportOptions {
  isMobileFrame?: boolean;
  isMobileOnly?: boolean;
  isFullPage?: boolean;
}

/**
 * Build a complete isolated HTML document for `<iframe srcdoc="..." sandbox="allow-scripts">`.
 * Injects the active `:root` CSS variables without polluting the host page.
 */
export function buildSandboxSrcdoc(
  item: FrontendSpecItem,
  cssVars: string,
  options: SandboxViewportOptions | boolean = {},
): string {
  const opts: SandboxViewportOptions =
    typeof options === "boolean"
      ? { isMobileFrame: options, isMobileOnly: options }
      : options;
  const bodyPadding = opts.isFullPage
    ? opts.isMobileFrame
      ? "20px 0 0"
      : "0"
    : opts.isMobileFrame
      ? opts.isMobileOnly
        ? "0"
        : "32px 12px 16px"
      : "20px 24px";
  const safeJs = item.files.js ? escapeInlineScript(item.files.js) : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style id="fs-tokens">
    ${cssVars}
  </style>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      min-height: 100%;
      background: var(--color-bg, #ffffff);
      color: var(--color-text, #0f172a);
      font-family: var(--font-sans, system-ui, -apple-system, sans-serif);
      font-size: var(--font-size-base, 14px);
      line-height: var(--line-height-base, 1.6);
      -webkit-font-smoothing: antialiased;
    }
    body {
      padding: ${bodyPadding};
    }
    ${item.files.css}
  </style>
</head>
<body>
  ${item.files.html}
  <script>
    (function () {
      window.addEventListener("message", function (event) {
        var data = event && event.data;
        if (data && data.type === "${SANDBOX_TOKEN_MESSAGE_TYPE}" && typeof data.cssVars === "string") {
          var el = document.getElementById("fs-tokens");
          if (el) el.textContent = data.cssVars;
        }
      });
    })();
  </script>
  ${
    safeJs
      ? `<script>
    (function () {
      try {
        ${safeJs}
      } catch (err) {
        console.error("[FrontendSpecs Sandbox]", err);
      }
    })();
  </script>`
      : ""
  }
</body>
</html>`;
}

/**
 * Format a FrontendSpecItem into a standardized DESIGN.md section snippet.
 */
export function formatDesignMdSnippet(item: FrontendSpecItem): string {
  const lines: string[] = [
    `### ${item.term} (${item.title})`,
    "",
    `- **Summary**: ${item.summary}`,
  ];
  if (item.platforms.length > 0) {
    lines.push(
      `- **Target Scenarios**: ${item.platforms.map((p) => PLATFORM_LABELS[p]).join(" / ")}`,
    );
  }
  if (item.browserSupport) {
    lines.push(`- **Browser Support**: ${item.browserSupport}`);
  }
  if (item.tags.length > 0) {
    lines.push(`- **Tags**: ${item.tags.join(", ")}`);
  }

  if (item.specs.states?.length) {
    lines.push("", "#### Interaction States");
    for (const s of item.specs.states) {
      lines.push(`- ${s}`);
    }
  }

  if (item.specs.accessibility?.length) {
    lines.push("", "#### Accessibility & Keyboard");
    for (const a of item.specs.accessibility) {
      lines.push(`- ${a}`);
    }
  }

  if (item.specs.antiPatterns?.length) {
    lines.push("", "#### Anti-Patterns (Don'ts)");
    for (const ap of item.specs.antiPatterns) {
      lines.push(`- ${ap}`);
    }
  }

  return lines.join("\n");
}

/**
 * Build a structured Copy-for-AI prompt bundling the active CSS design tokens,
 * native HTML/CSS/JS reference implementation, and interaction/accessibility constraints.
 */
export function formatCopyForAi(
  item: FrontendSpecItem,
  cssVars: string,
  themeName: string,
): string {
  const isScenario = item.category === "scenario";
  const sections: string[] = [
    `# Implement "${item.term}" (${item.title})`,
    "",
    `> Reference ${isScenario ? "full-page system scenario starter template" : "specification"} exported from Web Box · Frontend Specs (Active Theme: ${themeName}).`,
    `> Please preserve all semantic CSS variables, responsive breakpoints (Desktop / 768px Tablet / 375px Mobile), keyboard/ARIA accessibility rules, and anti-pattern constraints below. Adapt to the target framework (React / Vue / Vanilla) without breaking behavior.`,
    "",
    "## 1. Active Design Tokens (CSS Variables)",
    "```css",
    cssVars,
    "```",
    "",
    "## 2. Interaction, Accessibility & Anti-Pattern Spec",
    formatDesignMdSnippet(item),
    "",
    "## 3. Native HTML Reference",
    "```html",
    item.files.html.trim(),
    "```",
    "",
    "## 4. Native CSS Reference",
    "```css",
    item.files.css.trim(),
    "```",
  ];

  if (item.files.js?.trim()) {
    sections.push(
      "",
      "## 5. Native JavaScript Reference",
      "```js",
      item.files.js.trim(),
      "```",
    );
  }

  return sections.join("\n");
}
