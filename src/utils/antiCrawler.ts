/**
 * @file Lightweight production-only client-side crawler and headless browser guard.
 * Zero external requests, no intrusive traps, and disabled in dev/test or via
 * VITE_DISABLE_ANTI_CRAWLER=1.
 *
 * 轻量级生产环境前端反爬虫与无头浏览器守卫。零外部请求、无侵入式陷阱，在开发与测试
 * 环境或设置 VITE_DISABLE_ANTI_CRAWLER=1 时自动关闭。
 */

export interface CrawlerNavigatorLike {
  webdriver?: boolean;
  userAgent?: string;
}

export interface AntiCrawlerEnvLike {
  PROD?: boolean;
  VITE_DISABLE_ANTI_CRAWLER?: string;
}

export interface AntiCrawlerGuardOptions {
  root?: HTMLElement | null;
  navigator?: CrawlerNavigatorLike | null;
  env?: AntiCrawlerEnvLike;
  doc?: Document | null;
}

/**
 * Known automation tools, CLI scrapers, search engine bots and AI crawlers.
 * Scoped conservatively so mainstream desktop/mobile browsers and assistive tools are not matched.
 *
 * 常见自动化框架、命令行抓取工具、搜索引擎及 AI 爬虫 UA 特征。
 * 保持保守匹配，避免误伤主流桌面/移动端浏览器及无障碍工具。
 */
export const CRAWLER_USER_AGENT_PATTERN =
  /HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|WebDriver|Scrapy|\bcurl\/|\bWget\/|python-requests|python-urllib|aiohttp|httpx|Go-http-client|Apache-HttpClient|Googlebot|Google-Extended|Bingbot|Baiduspider|YandexBot|DuckDuckBot|Sogou|360Spider|YisouSpider|Applebot|GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|Claude-Web|anthropic-ai|CCBot|Bytespider|PerplexityBot|Amazonbot|meta-externalagent|AhrefsBot|SemrushBot|MJ12bot|DotBot|PetalBot|DataForSeoBot/i;

/**
 * Enable the client guard only in production builds unless explicitly disabled via env.
 * 仅在生产构建中启用前端守卫，可通过环境变量显式关闭。
 */
export function shouldEnableAntiCrawler(env?: AntiCrawlerEnvLike): boolean {
  return Boolean(env?.PROD) && env?.VITE_DISABLE_ANTI_CRAWLER !== "1";
}

/**
 * Detect automated browsers and crawler user agents without relying on fragile browser fingerprints.
 * 基于标准 webdriver 标记与常见爬虫 UA 进行检测，不依赖易误判的浏览器指纹。
 */
export function isCrawlerEnvironment(
  nav?: CrawlerNavigatorLike | null,
): boolean {
  if (!nav) {
    return false;
  }
  if (nav.webdriver === true) {
    return true;
  }
  const userAgent = typeof nav.userAgent === "string" ? nav.userAgent : "";
  return CRAWLER_USER_AGENT_PATTERN.test(userAgent);
}

/**
 * Replace the mount target with a minimal restricted-access notice exposing no application data.
 * 使用极简限制访问提示替换挂载节点，不暴露任何业务内容。
 */
export function renderBlockedNotice(
  root: HTMLElement | null | undefined,
  doc?: Document | null,
): void {
  const targetDoc = doc ?? (typeof document !== "undefined" ? document : null);
  if (targetDoc) {
    targetDoc.title = "Access Restricted";
  }
  if (!root || !targetDoc) {
    return;
  }

  root.replaceChildren();
  const main = targetDoc.createElement("main");
  main.setAttribute("role", "main");
  main.setAttribute("data-crawler-blocked", "true");
  main.style.maxWidth = "40rem";
  main.style.margin = "4rem auto";
  main.style.padding = "0 1.5rem";
  main.style.fontFamily = "system-ui, -apple-system, sans-serif";

  const heading = targetDoc.createElement("h1");
  heading.textContent = "Access Restricted";

  const message = targetDoc.createElement("p");
  message.textContent = "Automated access to this page is not permitted.";

  main.append(heading, message);
  root.append(main);
}

/**
 * Run the anti-crawler check before mounting React. Returns true when access is blocked.
 * 在 React 挂载前执行反爬虫检查；命中拦截时返回 true。
 */
export function guardAgainstCrawler(
  options: AntiCrawlerGuardOptions = {},
): boolean {
  if (!shouldEnableAntiCrawler(options.env)) {
    return false;
  }

  const nav =
    options.navigator !== undefined
      ? options.navigator
      : typeof navigator !== "undefined"
        ? navigator
        : null;

  if (!isCrawlerEnvironment(nav)) {
    return false;
  }

  renderBlockedNotice(options.root, options.doc);
  return true;
}
