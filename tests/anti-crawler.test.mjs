/**
 * @file Regression coverage: production-only anti-crawler guard, env toggles, and built
 * HTML / robots.txt anti-indexing artifacts.
 *
 * 回归覆盖：生产环境前端反爬虫守卫、环境变量开关，以及构建产物中的 HTML 防收录声明与
 * robots.txt 文件。
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { JSDOM } from "jsdom";
import { build } from "vite";
import {
  guardAgainstCrawler,
  isCrawlerEnvironment,
  shouldEnableAntiCrawler,
} from "../src/utils/antiCrawler.ts";

test("anti-crawler guard is enabled only in production unless disabled by env", () => {
  assert.equal(shouldEnableAntiCrawler({ PROD: false }), false);
  assert.equal(shouldEnableAntiCrawler({ PROD: true }), true);
  assert.equal(
    shouldEnableAntiCrawler({ PROD: true, VITE_DISABLE_ANTI_CRAWLER: "0" }),
    true,
  );
  assert.equal(
    shouldEnableAntiCrawler({ PROD: true, VITE_DISABLE_ANTI_CRAWLER: "1" }),
    false,
  );
});

test("guard allows mainstream desktop and mobile browsers without modifying the DOM", () => {
  const normalUserAgents = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ];

  for (const userAgent of normalUserAgents) {
    const dom = new JSDOM(
      '<!doctype html><html><head><title>Web Box</title></head><body><div id="root"></div></body></html>',
    );
    const root = dom.window.document.getElementById("root");
    assert.equal(isCrawlerEnvironment({ webdriver: false, userAgent }), false);
    assert.equal(
      guardAgainstCrawler({
        root,
        doc: dom.window.document,
        navigator: { webdriver: false, userAgent },
        env: { PROD: true },
      }),
      false,
    );
    assert.equal(root?.innerHTML, "");
    assert.equal(dom.window.document.title, "Web Box");
  }
});

test("guard blocks webdriver sessions and replaces root with restricted notice", () => {
  const dom = new JSDOM(
    '<!doctype html><html><head><title>Web Box</title></head><body><div id="root"><p>secret</p></div></body></html>',
  );
  const root = dom.window.document.getElementById("root");

  const blocked = guardAgainstCrawler({
    root,
    doc: dom.window.document,
    navigator: {
      webdriver: true,
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    },
    env: { PROD: true },
  });

  assert.equal(blocked, true);
  assert.equal(dom.window.document.title, "Access Restricted");
  assert.ok(root?.querySelector('[data-crawler-blocked="true"]'));
  assert.ok(!root?.textContent?.includes("secret"));
});

test("guard blocks known headless, CLI scraper, search engine and AI bot user agents", () => {
  const crawlerUserAgents = [
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
    "Playwright/1.48.0",
    "Puppeteer/23.0.0",
    "Scrapy/2.11.2 (+https://scrapy.org)",
    "curl/8.7.1",
    "python-requests/2.32.3",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; Baiduspider/2.0; +http://www.baidu.com/search/spider.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2",
    "ClaudeBot/1.0",
    "CCBot/2.0",
    "Bytespider",
  ];

  for (const userAgent of crawlerUserAgents) {
    assert.equal(isCrawlerEnvironment({ webdriver: false, userAgent }), true);
    assert.equal(
      guardAgainstCrawler({
        navigator: { webdriver: false, userAgent },
        env: { PROD: false },
      }),
      false,
    );
    assert.equal(
      guardAgainstCrawler({
        navigator: { webdriver: false, userAgent },
        env: { PROD: true, VITE_DISABLE_ANTI_CRAWLER: "1" },
      }),
      false,
    );
  }
});

test("production build injects robots meta tags, noscript fallback, and emits robots.txt", async () => {
  const outDir = mkdtempSync(path.join(os.tmpdir(), "web-box-anti-crawler-"));
  try {
    await build({
      logLevel: "silent",
      build: {
        outDir,
        emptyOutDir: true,
      },
    });

    const htmlPath = path.join(outDir, "index.html");
    const robotsPath = path.join(outDir, "robots.txt");

    assert.equal(existsSync(htmlPath), true);
    assert.equal(existsSync(robotsPath), true);

    const html = readFileSync(htmlPath, "utf8");
    const directive = "noindex, nofollow, noarchive, nosnippet, noimageindex";
    for (const target of [
      "robots",
      "googlebot",
      "bingbot",
      "Baiduspider",
      "GPTBot",
    ]) {
      assert.ok(
        html.includes(`name="${target}" content="${directive}"`),
        `expected meta tag for ${target}`,
      );
    }
    assert.ok(html.includes("<noscript>"));
    assert.ok(html.includes("JavaScript Required"));

    const robotsTxt = readFileSync(robotsPath, "utf8");
    assert.ok(robotsTxt.includes("User-agent: *\nDisallow: /"));
    for (const bot of [
      "Googlebot",
      "Google-Extended",
      "Bingbot",
      "Baiduspider",
      "GPTBot",
      "ClaudeBot",
      "CCBot",
      "Bytespider",
    ]) {
      assert.ok(
        robotsTxt.includes(`User-agent: ${bot}\nDisallow: /`),
        `expected robots.txt rule for ${bot}`,
      );
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});
