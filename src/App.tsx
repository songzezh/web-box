/**
 * @file Application shell and routing; metadata depends on the registry and translated
 * catalog.
 *
 * 应用路由与页面壳；路由元数据依赖 registry 和国际化目录适配层。
 */
import "./i18n/index";
import { useCatalogTranslation } from "./i18n/useCatalogTranslation";
import { useTranslation } from "react-i18next";
import { lazy, Suspense, useEffect } from "react";
import {
  Navigate,
  Link,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import {
  getCategoryPath,
  getToolById,
  projectUrl,
  externalResourceCategories,
  getResourceCategoryPath,
} from "./registry";
import Header from "./components/Header";
import {
  getRouteTool,
  getRouteCategory,
  getRouteResourceCategory,
} from "./navigation";
import { ToolPageLayout } from "./components/Tools";
import Breadcrumbs from "./components/Breadcrumbs";
import HomePage from "./pages/HomePage";
import CategoryPage from "./pages/CategoryPage";
import NotFound from "./pages/NotFoundPage";
import "./App.css";
// Keep searchable datasets and feature dependencies behind their routes; Home stays synchronous.
// 将可搜索数据及功能依赖保留在对应路由边界内；首页保持同步，避免额外请求。
const PromptSkill = lazy(() => import("./features/prompt-skill"));
const DesignMdGenerator = lazy(() => import("./features/design-md"));
const ColorPalettePage = lazy(
  () => import("./features/color-palette/ColorPalettePage"),
);
const GradientStudioPage = lazy(
  () => import("./features/gradient-studio/GradientStudioPage"),
);
const TypographyPage = lazy(
  () => import("./features/typography/TypographyPage"),
);
const FontStudioPage = lazy(
  () => import("./features/font-studio/FontStudioPage"),
);
const DesignSystemsPage = lazy(
  () => import("./features/design-systems/DesignSystemsPage"),
);
const ResourcesPage = lazy(() => import("./pages/ResourcesPage"));
const CommandCheatSheet = lazy(
  () => import("./features/command-cheatsheet/CommandCheatSheet"),
);
const KeyboardShortcuts = lazy(
  () => import("./features/keyboard-shortcuts/KeyboardShortcuts"),
);
const ApiClientPage = lazy(() => import("./features/api-client/ApiClientPage"));
const FrontendSpecsPage = lazy(
  () => import("./features/frontend-specs/FrontendSpecsPage"),
);
const TextStatisticsPage = lazy(
  () => import("./features/text-statistics/TextStatisticsPage"),
);
const MarkdownPreviewPage = lazy(
  () => import("./features/markdown-preview/MarkdownPreviewPage"),
);
const TextDiffPage = lazy(() => import("./features/text-diff/TextDiffPage"));
const LineDedupeSortPage = lazy(
  () => import("./features/line-dedupe-sort/LineDedupeSortPage"),
);
const WhitespaceCleanerPage = lazy(
  () => import("./features/whitespace-cleaner/WhitespaceCleanerPage"),
);
const NamingConverterPage = lazy(
  () => import("./features/naming-converter/NamingConverterPage"),
);
const MarkdownTableTocPage = lazy(
  () => import("./features/markdown-table-toc/MarkdownTableTocPage"),
);
const FindReplacePage = lazy(
  () => import("./features/find-replace/FindReplacePage"),
);
const JsonFormatterPage = lazy(
  () => import("./features/json-formatter/JsonFormatterPage"),
);
const CsvJsonConverterPage = lazy(
  () => import("./features/csv-json/CsvJsonConverterPage"),
);
const YamlJsonConverterPage = lazy(
  () => import("./features/yaml-json/YamlJsonConverterPage"),
);
const XmlFormatterPage = lazy(
  () => import("./features/xml-formatter/XmlFormatterPage"),
);
const JsonSchemaValidatorPage = lazy(
  () => import("./features/json-schema-validator/JsonSchemaValidatorPage"),
);
const JsonPathQueryPage = lazy(
  () => import("./features/jsonpath-query/JsonPathQueryPage"),
);
const SqlFormatterPage = lazy(
  () => import("./features/sql-formatter/SqlFormatterPage"),
);
const HtmlFormatterPage = lazy(
  () => import("./features/html-formatter/HtmlFormatterPage"),
);
const NdjsonConverterPage = lazy(
  () => import("./features/ndjson-converter/NdjsonConverterPage"),
);
const Base64Page = lazy(() => import("./features/base64/Base64Page"));
const UrlCodecPage = lazy(() => import("./features/url-codec/UrlCodecPage"));
const BaseConverterPage = lazy(
  () => import("./features/base-converter/BaseConverterPage"),
);
const UnicodeEscapePage = lazy(
  () => import("./features/unicode-escape/UnicodeEscapePage"),
);
const HtmlEntityPage = lazy(
  () => import("./features/html-entity/HtmlEntityPage"),
);
const Base32Base58Page = lazy(
  () => import("./features/base32-base58/Base32Base58Page"),
);
const HashCalculatorPage = lazy(
  () => import("./features/hash-calculator/HashCalculatorPage"),
);
const IdGeneratorPage = lazy(
  () => import("./features/uuid-generator/IdGeneratorPage"),
);
const PasswordGeneratorPage = lazy(
  () => import("./features/password-generator/PasswordGeneratorPage"),
);
const RandomDataGeneratorPage = lazy(
  () => import("./features/random-data/RandomDataGeneratorPage"),
);
const HmacCalculatorPage = lazy(
  () => import("./features/hmac-calculator/HmacCalculatorPage"),
);
const FileChecksumPage = lazy(
  () => import("./features/file-checksum/FileChecksumPage"),
);
const PassphraseGeneratorPage = lazy(
  () => import("./features/passphrase-generator/PassphraseGeneratorPage"),
);
const PasswordStrengthPage = lazy(
  () => import("./features/password-strength/PasswordStrengthPage"),
);
const HashComparePage = lazy(
  () => import("./features/hash-compare/HashComparePage"),
);
const RandomStringGeneratorPage = lazy(
  () => import("./features/random-string/RandomStringGeneratorPage"),
);
const LoremIpsumPage = lazy(
  () => import("./features/lorem-ipsum/LoremIpsumPage"),
);
const UserAgentParserPage = lazy(
  () => import("./features/user-agent-parser/UserAgentParserPage"),
);
const WorldClockPage = lazy(
  () => import("./features/world-clock/WorldClockPage"),
);
const UnixTimestampPage = lazy(
  () => import("./features/unix-timestamp/UnixTimestampPage"),
);
const CronParserPage = lazy(
  () => import("./features/cron-parser/CronParserPage"),
);
const DateDiffPage = lazy(
  () => import("./features/date-diff/DateDiffPage"),
);
const Iso8601ParserPage = lazy(
  () => import("./features/iso8601-parser/Iso8601ParserPage"),
);
const DateFormatterPage = lazy(
  () => import("./features/date-formatter/DateFormatterPage"),
);
const QrCodeGeneratorPage = lazy(
  () => import("./features/qr-code/QrCodeGeneratorPage"),
);
const RegexTesterPage = lazy(
  () => import("./features/regex-tester/RegexTesterPage"),
);
const HelpCenterPage = lazy(() => import("./pages/HelpCenterPage"));

/**
 * Dispatch implemented tools by route ID; registered placeholders and unknown IDs have
 * separate fallbacks.
 *
 * 根据路由 toolId 分发两个已实现工具；其他已登记工具展示规划占位，未知 ID 展示未找到页。
 */
function ToolPage() {
  const copy = useCatalogTranslation();
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const { toolId = "" } = useParams();
  const tool = getToolById(toolId);
  if (!tool) return <NotFound />;
  if (tool.path !== `/tools/${tool.id}`)
    return <Navigate to={tool.path} replace />;
  if (tool.id === "command-cheatsheet") return <CommandCheatSheet />;
  if (tool.id === "keyboard-shortcuts") return <KeyboardShortcuts />;
  if (tool.id === "text-statistics") return <TextStatisticsPage />;
  if (tool.id === "markdown-preview") return <MarkdownPreviewPage />;
  if (tool.id === "text-diff") return <TextDiffPage />;
  if (tool.id === "line-dedupe-sort") return <LineDedupeSortPage />;
  if (tool.id === "whitespace-cleaner") return <WhitespaceCleanerPage />;
  if (tool.id === "naming-converter") return <NamingConverterPage />;
  if (tool.id === "markdown-table-toc") return <MarkdownTableTocPage />;
  if (tool.id === "find-replace") return <FindReplacePage />;
  if (tool.id === "json-formatter") return <JsonFormatterPage />;
  if (tool.id === "csv-json") return <CsvJsonConverterPage />;
  if (tool.id === "yaml-json") return <YamlJsonConverterPage />;
  if (tool.id === "xml-formatter") return <XmlFormatterPage />;
  if (tool.id === "json-schema-validator") return <JsonSchemaValidatorPage />;
  if (tool.id === "jsonpath-query") return <JsonPathQueryPage />;
  if (tool.id === "sql-formatter") return <SqlFormatterPage />;
  if (tool.id === "code-formatter") return <HtmlFormatterPage />;
  if (tool.id === "ndjson-converter") return <NdjsonConverterPage />;
  if (tool.id === "base64") return <Base64Page />;
  if (tool.id === "url-codec") return <UrlCodecPage />;
  if (tool.id === "base-converter") return <BaseConverterPage />;
  if (tool.id === "unicode-escape") return <UnicodeEscapePage />;
  if (tool.id === "html-entity") return <HtmlEntityPage />;
  if (tool.id === "base32-base58") return <Base32Base58Page />;
  if (tool.id === "hash-calculator") return <HashCalculatorPage />;
  if (tool.id === "uuid-generator") return <IdGeneratorPage />;
  if (tool.id === "password-generator") return <PasswordGeneratorPage />;
  if (tool.id === "random-data") return <RandomDataGeneratorPage />;
  if (tool.id === "hmac-calculator") return <HmacCalculatorPage />;
  if (tool.id === "file-checksum") return <FileChecksumPage />;
  if (tool.id === "passphrase-generator") return <PassphraseGeneratorPage />;
  if (tool.id === "password-strength") return <PasswordStrengthPage />;
  if (tool.id === "hash-compare") return <HashComparePage />;
  if (tool.id === "random-string") return <RandomStringGeneratorPage />;
  if (tool.id === "unix-timestamp") return <UnixTimestampPage />;
  if (tool.id === "cron-parser") return <CronParserPage />;
  if (tool.id === "date-diff") return <DateDiffPage />;
  if (tool.id === "iso8601-parser") return <Iso8601ParserPage />;
  if (tool.id === "date-formatter") return <DateFormatterPage />;
  if (tool.id === "qr-code") return <QrCodeGeneratorPage />;
  if (tool.id === "regex-tester") return <RegexTesterPage />;
  if (tool.id === "lorem-ipsum") return <LoremIpsumPage />;
  if (tool.id === "user-agent-parser") return <UserAgentParserPage />;
  return (
    <ToolPageLayout
      title={copy.tool(tool.id, "name")}
      description={copy.tool(tool.id, "description")}
    >
      <div className="empty-state">
        <div>
          <span className="tag">{t("common:comingSoon")}</span>
          <h2>
            {copy.tool(tool.id, "name")} — {t("common:plannedTitle")}
          </h2>
          <p>{copy.tool(tool.id, "description")}</p>
          <p>{t("common:plannedDescription")}</p>
          <Link to={getCategoryPath(tool.categoryId)}>
            {t("common:backCategory", { name: copy.category(tool.categoryId) })}
          </Link>
        </div>
      </div>
    </ToolPageLayout>
  );
}
/**
 * Synchronize translated metadata and reset scroll/main focus on location changes.
 *
 * 根据当前路径与语言同步文档元信息，并在 location 变化后复位滚动和主内容焦点。
 */
function RouteEffects() {
  const copy = useCatalogTranslation();
  const { t, i18n } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const location = useLocation();
  const resourceCategory = getRouteResourceCategory(location.pathname);
  const category = getRouteCategory(location.pathname);
  const tool =
    getRouteTool(location.pathname) ??
    (location.pathname.replace(/\/$/, "") === "/prompt-skill"
      ? getToolById("prompt-skill")
      : location.pathname.startsWith("/tools/")
        ? getToolById(location.pathname.split("/")[2])
        : undefined);
  const helpMatch = location.pathname.match(/^\/help(?:\/([^/]+))?\/?$/);
  const helpTool = helpMatch?.[1]
    ? getToolById(decodeURIComponent(helpMatch[1]))
    : undefined;
  const title = resourceCategory
    ? copy.resourceCategory(resourceCategory.id)
    : helpMatch
      ? helpTool
        ? `${copy.tool(helpTool.id)} — ${t("navigation:help")}`
        : t("navigation:help")
      : tool
        ? copy.tool(tool.id)
        : category
          ? copy.category(category.id)
          : ({
              "/": t("common:homeTitle"),
              "/about": t("navigation:about"),
              "/privacy": t("navigation:privacy"),
              "/help": t("navigation:help"),
              "/resources": t("resources:lib.title"),
              "/prompt-skill": copy.tool("prompt-skill"),
            }[location.pathname] ??
            (/^\/resource(?:\/|$)/.test(location.pathname)
              ? t("resources:lib.title")
              : t("common:notFoundTitle")));
  /*
   * Update browser title, HTML lang and existing description when title or language changes.
   *
   * 标题或语言变化时同步浏览器标题、HTML lang 和已有 description meta。
   */
  useEffect(() => {
    document.title = `${title} — Web Box`;
    document.documentElement.lang = i18n.resolvedLanguage ?? "en";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", t("common:metaDescription"));
  }, [title, t, i18n, i18n.resolvedLanguage]);
  /*
   * Run on Router location changes, including query/history changes; language-only
   * rerenders do not reset page focus.
   * 在 Router location 变化（含查询及历史变化）时执行；仅语言重渲染不重置页面焦点。
   */
  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [location]);
  return null;
}
/**
 * Compose Header, breadcrumbs, routes inside HashRouter and footer; registry drives
 * category/resource routes while ToolPage selects tool implementations.
 *
 * 全站页面壳：组合 Header、面包屑、HashRouter 内的路由内容与页脚。
 * 分类和资源路由由 registry 驱动；工具组件由 ToolPage 显式分发。
 */
export default function App() {
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          window.scrollTo(0, 0);
          document
            .getElementById("main-content")
            ?.focus({ preventScroll: true });
        }}
      >
        {t("common:skipContent")}
      </a>
      <Header />
      <RouteEffects />
      <main id="main-content" tabIndex={-1}>
        <Breadcrumbs />
        {/* Canonical and legacy entries share components; the final wildcard handles unknown paths.
            规范入口与旧入口共用组件，末尾通配路由处理未知路径。 */}
        {/* Reuse existing loading copy and empty-state styling; keep the shell visible.
            复用已有加载文案和空状态样式，加载期间保留页面壳。 */}
        <Suspense
          fallback={
            <div className="empty-state" role="status">
              {t("common:loading")}
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/image-prompts"
              element={<Navigate to="/design/prompt-skill" replace />}
            />
            <Route
              path="/tools/image-prompts"
              element={<Navigate to="/design/prompt-skill" replace />}
            />
            <Route
              path="/prompt-skill"
              element={<Navigate to="/design/prompt-skill" replace />}
            />
            <Route
              path="/image-design/prompt-skill"
              element={<Navigate to="/design/prompt-skill" replace />}
            />
            <Route
              path="/design/prompt-skill"
              element={<PromptSkill domain="design" />}
            />
            <Route path="/design/design-md" element={<DesignMdGenerator />} />
            <Route
              path="/design/color-palette"
              element={<ColorPalettePage />}
            />
            <Route
              path="/design/gradient-studio"
              element={<GradientStudioPage />}
            />
            <Route path="/design/typography" element={<TypographyPage />} />
            <Route path="/design/font-studio" element={<FontStudioPage />} />
            <Route
              path="/design/design-systems"
              element={<DesignSystemsPage />}
            />
            <Route
              path="/development/prompt-skill"
              element={<PromptSkill domain="development" />}
            />
            <Route path="/dev/api-client" element={<ApiClientPage />} />
            <Route path="/dev/frontend-specs" element={<FrontendSpecsPage />} />
            <Route path="/time/world-clock" element={<WorldClockPage />} />
            <Route
              path="/tools/html-formatter"
              element={<Navigate to="/tools/code-formatter" replace />}
            />
            <Route
              path="/tools/prompt-skill"
              element={<Navigate to="/design/prompt-skill" replace />}
            />
            <Route
              path="/image-design"
              element={<Navigate to="/design" replace />}
            />
            <Route
              path="/category/image-design"
              element={<Navigate to="/design" replace />}
            />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/resource/*" element={<ResourcesPage />} />
            {externalResourceCategories.map((category) => (
              <Route
                key={category.id}
                path={getResourceCategoryPath(category.id)}
                element={<ResourcesPage resourceCategoryId={category.id} />}
              />
            ))}
            <Route path="/help" element={<HelpCenterPage />} />
            <Route path="/help/:toolId" element={<HelpCenterPage />} />
            <Route path="/category/:categoryId" element={<CategoryPage />} />
            <Route path="/:categoryId" element={<CategoryPage />} />
            <Route path="/tools/:toolId" element={<ToolPage />} />
            <Route
              path="/about"
              element={
                <ToolPageLayout
                  title={t("common:aboutTitle")}
                  description={t("common:aboutDescription")}
                  className="info-page"
                >
                  <div className="compact-toolbar">
                    <span className="compact-toolbar-title">
                      {t("common:aboutTitle")}
                    </span>
                    <span className="compact-toolbar-meta">
                      {t("common:aboutDescription")}
                    </span>
                  </div>
                  <h2>{t("common:aboutProgressTitle")}</h2>
                  <p>{t("common:aboutProgress")}</p>
                  <h2>{t("common:aboutBrowserTitle")}</h2>
                  <p>{t("common:aboutBrowser")}</p>
                </ToolPageLayout>
              }
            />
            <Route
              path="/privacy"
              element={
                <ToolPageLayout
                  title={t("common:privacyTitle")}
                  description={t("common:privacyDescription")}
                  className="info-page"
                >
                  <div className="compact-toolbar">
                    <span className="compact-toolbar-title">
                      {t("common:privacyTitle")}
                    </span>
                    <span className="compact-toolbar-meta">
                      {t("common:privacyDescription")}
                    </span>
                  </div>
                  <h2>{t("common:storageTitle")}</h2>
                  <p>{t("common:storageDescription")}</p>
                  <h2>{t("common:choiceTitle")}</h2>
                  <p>{t("common:choiceDescription")}</p>
                  <h2>{t("common:networkTitle")}</h2>
                  <p>{t("common:networkDescription")}</p>
                </ToolPageLayout>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <footer>
        <div className="page-grid footer-inner">
          <div>
            <Link className="footer-brand" to="/">
              Web Box
            </Link>
            <p>{t("common:footerDescription")}</p>
          </div>
          <nav aria-label={t("navigation:footer")}>
            <Link to="/help">{t("navigation:help")}</Link>
            <Link to="/about">{t("navigation:about")}</Link>
            <Link to="/privacy">{t("navigation:privacy")}</Link>
            <a href={projectUrl} target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight size={16} aria-hidden="true" />
              <span className="sr-only">{t("common:newTab")}</span>
            </a>
          </nav>
          <span className="footer-caption">{t("common:footerCaption")}</span>
        </div>
      </footer>
    </>
  );
}
