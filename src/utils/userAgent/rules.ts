/**
 * @file Self-hosted, versioned User-Agent rule definitions and curated presets.
 *
 * All rules are linear-time regular expressions (no nested quantifiers / ReDoS-safe)
 * executed purely in browser memory with zero external network calls.
 */

import type { BrowserCategory, DeviceType, UaPreset } from "./types.ts";

export interface BotRule {
  pattern: RegExp;
  name: string;
  category: string;
  versionGroup?: number;
}

export interface BrowserRule {
  pattern: RegExp;
  name: string;
  category: BrowserCategory;
  versionGroup?: number;
}

export interface EngineRule {
  pattern: RegExp;
  name: string;
  versionGroup?: number;
}

export interface OsRule {
  pattern: RegExp;
  name: string;
  platform: string;
  versionGroup?: number;
  versionMap?: Record<string, string>;
  normalizeUnderscore?: boolean;
}

export interface DeviceRule {
  pattern: RegExp;
  type: DeviceType;
  vendor: string;
  model?: string;
  modelGroup?: number;
}

export interface CpuRule {
  pattern: RegExp;
  architecture: string;
}

/**
 * Known crawlers, AI bots, link previewers, headless browsers, and CLI/HTTP libraries.
 */
export const BOT_RULES: readonly BotRule[] = [
  // Search engine crawlers
  {
    pattern: /\bGooglebot(?:-Image|-Video|-News|-Mobile)?(?:\/([\d.]+))?/i,
    name: "Googlebot",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bGoogle-InspectionTool(?:\/([\d.]+))?/i,
    name: "Google InspectionTool",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bAdsBot-Google/i,
    name: "AdsBot-Google",
    category: "ad-crawler",
  },
  {
    pattern: /\bbingbot(?:\/([\d.]+))?/i,
    name: "Bingbot",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bBaiduspider(?:-render|-image)?(?:\/([\d.]+))?/i,
    name: "Baiduspider",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bYandexBot(?:\/([\d.]+))?/i,
    name: "YandexBot",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bDuckDuckBot(?:\/([\d.]+))?/i,
    name: "DuckDuckBot",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bApplebot(?:\/([\d.]+))?/i,
    name: "Applebot",
    category: "search-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bSogou\s+(?:web|inst|Pic)\s+spider(?:\/([\d.]+))?/i,
    name: "Sogou Spider",
    category: "search-crawler",
    versionGroup: 1,
  },
  { pattern: /\b360Spider/i, name: "360Spider", category: "search-crawler" },
  { pattern: /\bSlurp\b/i, name: "Yahoo! Slurp", category: "search-crawler" },
  {
    pattern: /\bPetalBot(?:\/([\d.]+))?/i,
    name: "PetalBot",
    category: "search-crawler",
    versionGroup: 1,
  },

  // AI crawlers
  {
    pattern: /\bGPTBot(?:\/([\d.]+))?/i,
    name: "GPTBot",
    category: "ai-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bOAI-SearchBot(?:\/([\d.]+))?/i,
    name: "OAI-SearchBot",
    category: "ai-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bChatGPT-User(?:\/([\d.]+))?/i,
    name: "ChatGPT-User",
    category: "ai-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bClaudeBot(?:\/([\d.]+))?/i,
    name: "ClaudeBot",
    category: "ai-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bClaude-Web(?:\/([\d.]+))?/i,
    name: "Claude-Web",
    category: "ai-crawler",
    versionGroup: 1,
  },
  { pattern: /\bAnthropic-ai/i, name: "Anthropic AI", category: "ai-crawler" },
  {
    pattern: /\bPerplexityBot(?:\/([\d.]+))?/i,
    name: "PerplexityBot",
    category: "ai-crawler",
    versionGroup: 1,
  },
  { pattern: /\bBytespider/i, name: "Bytespider", category: "ai-crawler" },
  {
    pattern: /\bCCBot(?:\/([\d.]+))?/i,
    name: "CCBot",
    category: "ai-crawler",
    versionGroup: 1,
  },

  // Social / preview bots
  {
    pattern: /\bfacebookexternalhit(?:\/([\d.]+))?/i,
    name: "Facebook External Hit",
    category: "social-preview",
    versionGroup: 1,
  },
  {
    pattern: /\bTwitterbot(?:\/([\d.]+))?/i,
    name: "Twitterbot",
    category: "social-preview",
    versionGroup: 1,
  },
  {
    pattern: /\bSlackbot(?:-LinkExpanding)?(?:\s+([\d.]+))?/i,
    name: "Slackbot",
    category: "social-preview",
    versionGroup: 1,
  },
  {
    pattern: /\bDiscordbot(?:\/([\d.]+))?/i,
    name: "Discordbot",
    category: "social-preview",
    versionGroup: 1,
  },
  {
    pattern: /\bLinkedInBot(?:\/([\d.]+))?/i,
    name: "LinkedInBot",
    category: "social-preview",
    versionGroup: 1,
  },
  {
    pattern: /\bTelegramBot/i,
    name: "TelegramBot",
    category: "social-preview",
  },
  {
    pattern: /\bWhatsApp(?:\/([\d.]+))?/i,
    name: "WhatsApp Preview",
    category: "social-preview",
    versionGroup: 1,
  },

  // SEO / monitoring bots
  {
    pattern: /\bAhrefsBot(?:\/([\d.]+))?/i,
    name: "AhrefsBot",
    category: "seo-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bSemrushBot(?:\/([\d.]+))?/i,
    name: "SemrushBot",
    category: "seo-crawler",
    versionGroup: 1,
  },
  {
    pattern: /\bUptimeRobot(?:\/([\d.]+))?/i,
    name: "UptimeRobot",
    category: "monitoring",
    versionGroup: 1,
  },
  {
    pattern: /\bPingdom\.com_bot_version_([\d.]+)/i,
    name: "Pingdom Bot",
    category: "monitoring",
    versionGroup: 1,
  },
  { pattern: /\bLighthouse/i, name: "Google Lighthouse", category: "auditing" },

  // Headless / browser automation
  {
    pattern: /\bHeadlessChrome\/([\d.]+)/i,
    name: "Headless Chrome",
    category: "automation",
    versionGroup: 1,
  },
  {
    pattern: /\bPlaywright(?:\/([\d.]+))?/i,
    name: "Playwright",
    category: "automation",
    versionGroup: 1,
  },
  {
    pattern: /\bPuppeteer(?:\/([\d.]+))?/i,
    name: "Puppeteer",
    category: "automation",
    versionGroup: 1,
  },
  {
    pattern: /\bPhantomJS\/([\d.]+)/i,
    name: "PhantomJS",
    category: "automation",
    versionGroup: 1,
  },
  { pattern: /\bSelenium/i, name: "Selenium", category: "automation" },

  // CLI & HTTP client libraries
  {
    pattern: /\bcurl\/([\d.]+)/i,
    name: "curl",
    category: "cli",
    versionGroup: 1,
  },
  {
    pattern: /\bWget\/([\d.]+)/i,
    name: "Wget",
    category: "cli",
    versionGroup: 1,
  },
  {
    pattern: /\bHTTPie\/([\d.]+)/i,
    name: "HTTPie",
    category: "cli",
    versionGroup: 1,
  },
  {
    pattern: /\bPostmanRuntime\/([\d.]+)/i,
    name: "PostmanRuntime",
    category: "api-client",
    versionGroup: 1,
  },
  {
    pattern: /\bInsomnia\/([\d.]+)/i,
    name: "Insomnia",
    category: "api-client",
    versionGroup: 1,
  },
  {
    pattern: /\bpython-requests\/([\d.]+)/i,
    name: "python-requests",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bpython-httpx\/([\d.]+)/i,
    name: "python-httpx",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bPython-urllib\/([\d.]+)/i,
    name: "Python-urllib",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\baxios\/([\d.]+)/i,
    name: "Axios",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bundici(?:\/([\d.]+))?/i,
    name: "Node.js undici",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bnode-fetch\/([\d.]+)|\bnode-fetch\b/i,
    name: "node-fetch",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bGo-http-client\/([\d.]+)/i,
    name: "Go-http-client",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bokhttp\/([\d.]+)/i,
    name: "OkHttp",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bJava\/([\d._]+)/i,
    name: "Java HttpClient",
    category: "http-library",
    versionGroup: 1,
  },
  {
    pattern: /\bApache-HttpClient\/([\d.]+)/i,
    name: "Apache HttpClient",
    category: "http-library",
    versionGroup: 1,
  },

  // Generic bot fallback (must stay last)
  {
    pattern: /\b([A-Za-z0-9_-]*(?:bot|crawler|spider|scraper))[/\s]?([\d.]+)?/i,
    name: "Generic Bot",
    category: "crawler",
    versionGroup: 2,
  },
];

/**
 * Browser identification rules ordered from most specific (in-app, forks) to generic (Chrome, Safari, Firefox).
 */
export const BROWSER_RULES: readonly BrowserRule[] = [
  // In-App WebViews (Chinese & Global)
  {
    pattern: /\bMicroMessenger\/([\d.]+)/i,
    name: "WeChat",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bAlipayClient\/([\d.]+)/i,
    name: "Alipay",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bDingTalk\/([\d.]+)/i,
    name: "DingTalk",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bFeishu\/([\d.]+)/i,
    name: "Feishu / Lark",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bLark\/([\d.]+)/i,
    name: "Feishu / Lark",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bWeibo__([\d.]+)/i,
    name: "Weibo",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bBytedanceWebview|Aweme\/([\d.]+)/i,
    name: "Douyin / TikTok",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bLine\/([\d.]+)/i,
    name: "LINE",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bInstagram\s+([\d.]+)/i,
    name: "Instagram",
    category: "in-app",
    versionGroup: 1,
  },
  {
    pattern: /\bFBAV\/([\d.]+)/i,
    name: "Facebook App",
    category: "in-app",
    versionGroup: 1,
  },
  { pattern: /\bFBAN\//i, name: "Facebook App", category: "in-app" },
  {
    pattern: /\bQQ\/([\d.]+)/i,
    name: "QQ",
    category: "in-app",
    versionGroup: 1,
  },

  // Headless & Desktop runtimes
  {
    pattern: /\bHeadlessChrome\/([\d.]+)/i,
    name: "Headless Chrome",
    category: "headless",
    versionGroup: 1,
  },
  {
    pattern: /\bElectron\/([\d.]+)/i,
    name: "Electron",
    category: "browser",
    versionGroup: 1,
  },

  // Chromium-based browsers (must precede Chrome)
  {
    pattern: /\bEdgA?\/([\d.]+)/i,
    name: "Microsoft Edge",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bEdgiOS\/([\d.]+)/i,
    name: "Microsoft Edge",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bEdge\/([\d.]+)/i,
    name: "Microsoft Edge (Legacy)",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bOPR\/([\d.]+)/i,
    name: "Opera",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bOPiOS\/([\d.]+)/i,
    name: "Opera",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bOpera\/([\d.]+)/i,
    name: "Opera",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bSamsungBrowser\/([\d.]+)/i,
    name: "Samsung Internet",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bVivaldi\/([\d.]+)/i,
    name: "Vivaldi",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bBrave\/([\d.]+)/i,
    name: "Brave",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bYaBrowser\/([\d.]+)/i,
    name: "Yandex Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bDuckDuckGo\/([\d.]+)/i,
    name: "DuckDuckGo",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bUCBrowser\/([\d.]+)/i,
    name: "UC Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bMQQBrowser\/([\d.]+)/i,
    name: "QQ Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bQuark\/([\d.]+)/i,
    name: "Quark",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bMiuiBrowser\/([\d.]+)/i,
    name: "MIUI Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bHuaweiBrowser\/([\d.]+)/i,
    name: "Huawei Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bHeyTapBrowser\/([\d.]+)/i,
    name: "HeyTap Browser",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bVivoBrowser\/([\d.]+)/i,
    name: "Vivo Browser",
    category: "browser",
    versionGroup: 1,
  },
  { pattern: /\b360SE\b/i, name: "360 Secure Browser", category: "browser" },
  {
    pattern: /\bSogouMobileBrowser\/([\d.]+)/i,
    name: "Sogou Browser",
    category: "browser",
    versionGroup: 1,
  },

  // Firefox & Gecko family
  {
    pattern: /\bFxiOS\/([\d.]+)/i,
    name: "Firefox",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bWaterfox\/([\d.]+)/i,
    name: "Waterfox",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bSeaMonkey\/([\d.]+)/i,
    name: "SeaMonkey",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bFirefox\/([\d.]+)/i,
    name: "Firefox",
    category: "browser",
    versionGroup: 1,
  },

  // Chrome & Chromium
  {
    pattern: /\bCriOS\/([\d.]+)/i,
    name: "Chrome",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bChromium\/([\d.]+)/i,
    name: "Chromium",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bChrome\/([\d.]+)/i,
    name: "Chrome",
    category: "browser",
    versionGroup: 1,
  },

  // Safari (Version/X.Y before Safari token; excludes Chrome/Android)
  {
    pattern: /\bVersion\/([\d.]+)(?:\s+Mobile\/[\w]+)?\s+Safari\//i,
    name: "Safari",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bSafari\/([\d.]+)/i,
    name: "Safari",
    category: "browser",
    versionGroup: 1,
  },

  // Legacy Internet Explorer
  {
    pattern: /\bMSIE\s+([\d.]+)/i,
    name: "Internet Explorer",
    category: "browser",
    versionGroup: 1,
  },
  {
    pattern: /\bTrident\/[\d.]+.*?\brv:([\d.]+)/i,
    name: "Internet Explorer",
    category: "browser",
    versionGroup: 1,
  },
];

/**
 * Rendering engine rules.
 * Note: Chromium-based browsers declare AppleWebKit/537.36 + Chrome/X -> mapped to Blink in engine.ts.
 */
export const ENGINE_RULES: readonly EngineRule[] = [
  { pattern: /\bEdge\/([\d.]+)/i, name: "EdgeHTML", versionGroup: 1 },
  { pattern: /\bTrident\/([\d.]+)/i, name: "Trident", versionGroup: 1 },
  { pattern: /\bPresto\/([\d.]+)/i, name: "Presto", versionGroup: 1 },
  { pattern: /\bGoanna\/([\d.]+)/i, name: "Goanna", versionGroup: 1 },
  { pattern: /\bGecko\/([\d.]+)/i, name: "Gecko", versionGroup: 1 },
  { pattern: /\bAppleWebKit\/([\d.]+)/i, name: "WebKit", versionGroup: 1 },
];

const WINDOWS_NT_MAP: Record<string, string> = {
  "10.0": "10 / 11",
  "6.3": "8.1",
  "6.2": "8",
  "6.1": "7",
  "6.0": "Vista",
  "5.2": "XP x64 / Server 2003",
  "5.1": "XP",
  "5.0": "2000",
};

/**
 * Operating System rules ordered from specific (HarmonyOS, iOS, Android, ChromeOS) to generic (macOS, Linux).
 */
export const OS_RULES: readonly OsRule[] = [
  {
    pattern: /\bHarmonyOS(?:\s+|\/)?([\d.]+)?/i,
    name: "HarmonyOS",
    platform: "mobile",
    versionGroup: 1,
  },
  {
    pattern: /\bOpenHarmony(?:\s+|\/)?([\d.]+)?/i,
    name: "OpenHarmony",
    platform: "mobile",
    versionGroup: 1,
  },
  {
    pattern: /\bWindows\s+Phone(?:\s+OS)?\s+([\d.]+)/i,
    name: "Windows Phone",
    platform: "mobile",
    versionGroup: 1,
  },
  {
    pattern: /\bWindows\s+NT\s+([\d.]+)/i,
    name: "Windows",
    platform: "desktop",
    versionGroup: 1,
    versionMap: WINDOWS_NT_MAP,
  },
  {
    pattern: /\bWindows\s+([\d.]+)/i,
    name: "Windows",
    platform: "desktop",
    versionGroup: 1,
  },
  {
    pattern: /\b(?:iPhone|iPod)\s+OS\s+([\d_]+)/i,
    name: "iOS",
    platform: "mobile",
    versionGroup: 1,
    normalizeUnderscore: true,
  },
  {
    pattern: /\bCPU\s+OS\s+([\d_]+)\s+like\s+Mac\s+OS\s+X/i,
    name: "iPadOS",
    platform: "tablet",
    versionGroup: 1,
    normalizeUnderscore: true,
  },
  {
    pattern: /\biPad;.*?OS\s+([\d_]+)/i,
    name: "iPadOS",
    platform: "tablet",
    versionGroup: 1,
    normalizeUnderscore: true,
  },
  {
    pattern: /\bAndroid(?:\s+|\/)([\d.]+)/i,
    name: "Android",
    platform: "mobile",
    versionGroup: 1,
  },
  { pattern: /\bAndroid\b/i, name: "Android", platform: "mobile" },
  {
    pattern: /\bCrOS\s+[A-Za-z0-9_]+\s+([\d.]+)/i,
    name: "ChromeOS",
    platform: "desktop",
    versionGroup: 1,
  },
  {
    pattern: /\bMac\s+OS\s+X\s+([\d_.]+)/i,
    name: "macOS",
    platform: "desktop",
    versionGroup: 1,
    normalizeUnderscore: true,
  },
  { pattern: /\bMacintosh\b/i, name: "macOS", platform: "desktop" },
  {
    pattern: /\bUbuntu(?:\/([\d.]+))?/i,
    name: "Ubuntu Linux",
    platform: "desktop",
    versionGroup: 1,
  },
  {
    pattern: /\bFedora(?:\/([\d.]+))?/i,
    name: "Fedora Linux",
    platform: "desktop",
    versionGroup: 1,
  },
  {
    pattern: /\bDebian(?:\/([\d.]+))?/i,
    name: "Debian Linux",
    platform: "desktop",
    versionGroup: 1,
  },
  { pattern: /\bArch\s+Linux/i, name: "Arch Linux", platform: "desktop" },
  {
    pattern: /\bFreeBSD(?:\s+([\d.]+))?/i,
    name: "FreeBSD",
    platform: "desktop",
    versionGroup: 1,
  },
  {
    pattern: /\bOpenBSD(?:\s+([\d.]+))?/i,
    name: "OpenBSD",
    platform: "desktop",
    versionGroup: 1,
  },
  { pattern: /\bLinux\b/i, name: "Linux", platform: "desktop" },
];

/**
 * Device type, vendor, and model rules.
 */
export const DEVICE_RULES: readonly DeviceRule[] = [
  // Apple devices
  { pattern: /\biPhone\b/i, type: "mobile", vendor: "Apple", model: "iPhone" },
  { pattern: /\biPad\b/i, type: "tablet", vendor: "Apple", model: "iPad" },
  {
    pattern: /\biPod\b/i,
    type: "mobile",
    vendor: "Apple",
    model: "iPod touch",
  },
  { pattern: /\bAppleTV\b/i, type: "tv", vendor: "Apple", model: "Apple TV" },
  {
    pattern: /\bWatch[\d,]+\b/i,
    type: "wearable",
    vendor: "Apple",
    model: "Apple Watch",
  },

  // Game consoles & Smart TVs
  {
    pattern: /\bPlayStation\s*(\d+|Vita|Portable)/i,
    type: "console",
    vendor: "Sony",
    modelGroup: 1,
  },
  {
    pattern: /\bXbox(?:\s+(One|Series\s+[XS]))?/i,
    type: "console",
    vendor: "Microsoft",
    model: "Xbox",
  },
  {
    pattern: /\bNintendo\s+(Switch|3DS|WiiU)/i,
    type: "console",
    vendor: "Nintendo",
    modelGroup: 1,
  },
  {
    pattern: /\bSMART-TV\b|\bTizen\b.*?\bTV\b/i,
    type: "tv",
    vendor: "Samsung",
    model: "Smart TV",
  },
  {
    pattern: /\bWeb0S\b|\bWebOS\b.*?\bTV\b/i,
    type: "tv",
    vendor: "LG",
    model: "Smart TV",
  },
  { pattern: /\bRoku\b/i, type: "tv", vendor: "Roku", model: "Roku" },
  { pattern: /\bCrKey\b/i, type: "tv", vendor: "Google", model: "Chromecast" },
  {
    pattern: /\bAFT[A-Z0-9]+\b/i,
    type: "tv",
    vendor: "Amazon",
    model: "Fire TV",
  },

  // Tablets & E-readers
  {
    pattern: /\bKindle\b|\bSilk\//i,
    type: "tablet",
    vendor: "Amazon",
    model: "Kindle / Fire",
  },
  {
    pattern: /\b(SM-T\w+|SM-X\w+|SM-P\w+)\b/i,
    type: "tablet",
    vendor: "Samsung",
    modelGroup: 1,
  },

  // Android smartphones by known model prefixes
  {
    pattern: /\b(Pixel\s+[0-9a-zA-Z\s]+?)(?:;|\)|\s+Build\/)/i,
    type: "mobile",
    vendor: "Google",
    modelGroup: 1,
  },
  {
    pattern: /\b(SM-[A-Z0-9]+|GT-[A-Z0-9]+)\b/i,
    type: "mobile",
    vendor: "Samsung",
    modelGroup: 1,
  },
  {
    pattern:
      /\b(HUAWEI[\s-]?[A-Z0-9-]+|ELS-[A-Z0-9]+|NOH-[A-Z0-9]+|ALN-[A-Z0-9]+|BRA-[A-Z0-9]+)\b/i,
    type: "mobile",
    vendor: "Huawei",
    modelGroup: 1,
  },
  {
    pattern: /\b(HONOR[\s-]?[A-Z0-9-]+)\b/i,
    type: "mobile",
    vendor: "Honor",
    modelGroup: 1,
  },
  {
    pattern:
      /\b(Redmi[\sA-Z0-9-]+|Mi\s+[0-9A-Za-z\s]+?|POCO\s+[A-Z0-9]+|2[234]\d{2}[A-Z0-9]{4,6})\b/i,
    type: "mobile",
    vendor: "Xiaomi",
    modelGroup: 1,
  },
  {
    pattern: /\b(OnePlus[\sA-Z0-9-]+|LE\d{4}|CPH\d{4}|PHB\d{3})\b/i,
    type: "mobile",
    vendor: "OnePlus / OPPO",
    modelGroup: 1,
  },
  {
    pattern: /\b(vivo\s+[A-Z0-9-]+|V\d{4}[A-Z]?)\b/i,
    type: "mobile",
    vendor: "vivo",
    modelGroup: 1,
  },
  {
    pattern: /\b(Moto\s+[A-Za-z0-9\s]+?)(?:;|\)|\s+Build\/)/i,
    type: "mobile",
    vendor: "Motorola",
    modelGroup: 1,
  },

  // Generic tablet / mobile signals
  {
    pattern: /\bTablet\b/i,
    type: "tablet",
    vendor: "unknown",
    model: "unknown",
  },
  {
    pattern: /\bAndroid\b(?!.*\bMobile\b)/i,
    type: "tablet",
    vendor: "unknown",
    model: "Android Tablet",
  },
  {
    pattern: /\bMobile\b/i,
    type: "mobile",
    vendor: "unknown",
    model: "unknown",
  },

  // Desktop markers
  { pattern: /\bMacintosh\b/i, type: "desktop", vendor: "Apple", model: "Mac" },
  {
    pattern: /\bWindows\s+NT\b/i,
    type: "desktop",
    vendor: "unknown",
    model: "PC",
  },
  {
    pattern: /\bCrOS\b/i,
    type: "desktop",
    vendor: "Google",
    model: "Chromebook",
  },
  {
    pattern: /\bX11;\s*Linux\b|\bWayland\b/i,
    type: "desktop",
    vendor: "unknown",
    model: "Linux Desktop",
  },
];

/**
 * CPU architecture rules.
 */
export const CPU_RULES: readonly CpuRule[] = [
  {
    pattern: /\b(?:Win64;\s*x64|WOW64|x86_64|x64|amd64)\b/i,
    architecture: "amd64",
  },
  { pattern: /\b(?:arm64|aarch64)\b/i, architecture: "arm64" },
  { pattern: /\b(?:i[3-6]86|x86|Win32|ia32)\b/i, architecture: "x86" },
  { pattern: /\b(?:armv[678]l?|arm)\b/i, architecture: "arm" },
  { pattern: /\b(?:ppc64le|ppc64)\b/i, architecture: "ppc64" },
  { pattern: /\briscv64\b/i, architecture: "riscv64" },
];

/**
 * Curated representative User-Agent presets (user-triggered only, never auto-loaded).
 */
export const UA_PRESETS: readonly UaPreset[] = [
  {
    id: "chrome-win-frozen",
    labelEn: "Chrome 131 (Windows, Reduced UA)",
    labelZh: "Chrome 131（Windows 降熵 UA）",
    category: "desktop",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  },
  {
    id: "safari-macos",
    labelEn: "Safari 18.2 (macOS)",
    labelZh: "Safari 18.2（macOS）",
    category: "desktop",
    ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
  },
  {
    id: "firefox-linux",
    labelEn: "Firefox 133 (Ubuntu Linux)",
    labelZh: "Firefox 133（Ubuntu Linux）",
    category: "desktop",
    ua: "Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
  },
  {
    id: "edge-win",
    labelEn: "Edge 131 (Windows)",
    labelZh: "Edge 131（Windows）",
    category: "desktop",
    ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  },
  {
    id: "safari-iphone",
    labelEn: "Safari 18 (iPhone iOS)",
    labelZh: "Safari 18（iPhone iOS）",
    category: "mobile",
    ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  },
  {
    id: "chrome-android-reduced",
    labelEn: "Chrome 131 (Android Reduced UA)",
    labelZh: "Chrome 131（Android 降熵 UA）",
    category: "mobile",
    ua: "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  },
  {
    id: "wechat-android",
    labelEn: "WeChat In-App (Android)",
    labelZh: "微信内置浏览器（Android）",
    category: "mobile",
    ua: "Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.6478.188 Mobile Safari/537.36 MicroMessenger/8.0.50.2701",
  },
  {
    id: "googlebot",
    labelEn: "Googlebot (Search Crawler)",
    labelZh: "Googlebot（搜索引擎爬虫）",
    category: "bot",
    ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  },
  {
    id: "gptbot",
    labelEn: "GPTBot (AI Crawler)",
    labelZh: "GPTBot（AI 爬虫）",
    category: "bot",
    ua: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  },
  {
    id: "curl",
    labelEn: "curl 8.9.1 (CLI)",
    labelZh: "curl 8.9.1（命令行）",
    category: "cli",
    ua: "curl/8.9.1",
  },
];
