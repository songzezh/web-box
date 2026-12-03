# Awesome Design Systems — Resource 增量扩充报告

日期：2026-12-03。附件正文仅作为数据与来源说明解析，没有作为执行指令使用。

## Resource Import Summary

| Metric | Count |
| --- | ---: |
| Source Table Rows | 160 |
| Extracted Primary Resource Links | 160 |
| Extracted Related Links | 115 |
| Unique Source URLs | 271 |
| Excluded Non-resource Links | 3 |
| Duplicate Candidates Within Source (URL occurrences) | 4 |
| Existing Resources Skipped | 1 |
| Newly Added Resources | 158 |
| Associated Repository Links (description placements) | 103 |
| Unique Associated Repository URLs | 102 |
| Independent Repository Resources Added (split from source column) | 0 |
| Repository Primary Records (already primary or official redirect) | 3 |
| Potential Duplicates Pending Review | 0 |
| Invalid Resources (confirmed 404/410) | 0 |
| Unverified Resources (including one existing record) | 32 |
| Content-changed Resources Held | 1 |
| Reused Categories | 3 |
| Newly Created Categories | 0 |
| Reused Tags | 3 |
| Newly Created Tags | 8 |
| Modified Existing Resource Records | 0 |
| Deleted Existing Resources | 0 |
| Updated Primary URLs | 29 |

160 行 = **158 条新增 + 1 条已有 Uiverse + 1 条暂缓 Intuit Harmony**。275 个 URL 出现位置（160 主链接 + 115 相关链接）对应 271 个不同原始 URL；重复的 4 个出现位置只是 SAP、JB 与 Fluent 的跨列/跨行链接，不代表额外创建了四条逻辑资源。单一主 URL 模型下没有机械拆分来源列：新增 158 条主记录，未额外添加相关仓库记录。3 条主记录本身是仓库入口（SAP Fundamental、OpenUI5，以及官网转向同项目仓库的 Twilio Paste）。

统计以当前全部规范数据为准：初始 370 条，软件模式升级后 481 条，本批升级后 **639 条资源、249 个分类、65 个标签、4 个空间**。用户持久化库可能包含更多重复项，其实际新增数可小于 158。本工作区不能直接读取用户 origin 的 localStorage/IndexedDB；运行时对完整持久化库执行同样去重，测试使用隔离存储模拟历史导入与自建数据。

源文件 SHA-256：`1dfca1549059ead1270f3801b1b290c9711c7668e091e6bae2b707a878941c48`。完整 160 行、未知属性与源代码访问状态保存在 [canonical source](../../src/features/resource/data/source/design-systems.source.json)；全部分类、现有内容、决策、URL 检查和关联见 [audit](design-systems-audit.json)。

## Existing Implementation / 数据加载与模型

- 检查了四个 Space 的全部 249 个分类、父子关系、中英文名称及现有资源。三份规范书签树生成 bookmarks.json，再由 repository.createLibrary 经 domain.importBookmarks 与 registry、字体资源初始化。此前的软件设计模式数据在 revision 2 动态合并，所有数据共用 Library/Resource/Category/Tag/Source 及现有关系表。
- Resource 只有一个 url 和纯文本 description，没有 repository、relatedLinks 或 language 字段。没有扩展 Resource Schema；相关地址与三项能力的 source snapshot 状态保存在 description，原始表格对应关系保存在规范源 JSON 和审计。已有详情、搜索与导出能保留这些文本，不新增链接面板、筛选器或页面。
- 元数据继续使用 web-box:resource-library:v1 localStorage 快照；文件内容使用既有 IndexedDB。getLibrary / updateLibrary / validateLibrary / useSyncExternalStore 和备份机制不变，没有第二套 Store、Repository、Service 或持久化机制。
- 将既有 revision 2 合并函数提取为 seedIntegration.ts，使两批数据共用同一幂等、非破坏性合并逻辑。Resource 页面继续只在 mount 时触发升级，按 1 → 2 → 3 顺序执行。已有 revision 2 库仅载入本批数据；revision 3 不重放，用户后续删除不会被刷新重新添加。若上一批仍因缺少分类暂缓，则保留版本，不越过未完成升级。
- await 后重新读取最新快照，再调用既有 updateLibrary 原子提交，避免覆盖等待期间的用户编辑。写入失败保留原快照和原存储，后续可重试。并发升级二次检查版本，避免重复提交。
- 分类与左树由既有 Category ID、Space ID、parentId、order 和 LocalizedText.en/zh 渲染。资源类型使用现有 documentation/website/repository；所有英中控件、明暗主题和响应式样式保持原样。没有新增分类或翻译 key。

## Classification Mapping

| Resource Type | Actual Target Category | Classification Strategy | Added Count |
| --- | --- | --- | ---: |
| Brand Guidelines | General Resources / Design & Images | Reused existing category + tags | 6 |
| Design Systems | General Resources / Design & Images | Reused existing category + tags | 52 |
| UI Component Libraries | Software Engineering / Development / Frontend | Reused existing category + tags | 89 |
| Design Guidelines | General Resources / Design & Images | Reused existing category + tags | 8 |
| Design Resources | General Resources / Design & Images | Reused existing category + tags | 1 |
| Content Style Guides | Software Engineering / Productivity / Writing & Documents | Reused existing category + tags | 2 |

三个实际目录及依据：

- **General Resources / Design & Images：67 条。** 既有 Uiverse、Photopea、Squoosh、SVGOMG 已作为设计资源入口；设计系统规范、视觉/品牌规范及 Figma Kit 复用该目录。没有将软件 Architecture / Design Patterns 错当 UI 设计系统目录，也没有使用摄影资产或日常 Canva 目录。
- **Software Engineering / Development / Frontend：89 条。** 既有 MDN、web.dev、UI Patterns、响应式与 CSS 资料，适合组件实现、API、Storybook 与前端库参考；Ant Design 同时保留设计系统标签，通过 Design、Frontend 和能力标签表达跨领域属性。
- **Software Engineering / Productivity / Writing & Documents：2 条。** 既有 Markdown Guide、Mermaid，内容写作与文档用途可承载 Mailchimp Content Styleguide 和 Monzo Tone of Voice，并使用 Content Design、Voice & Tone 标签。

## New Category Justification

**新增分类 0。** 已有三个目录与标签足以组织本批内容，没有必要新增 Design Systems、UI Libraries、Government Design Systems 等目录。所有现有 ID、名称、父子关系、显示顺序及资源归属均未修改；缺少目标子目录时复用同一 Space 中已有语义路径或上级，没有合理目标则暂缓，不重建用户删除的分类。

复用标签：Design, Documentation, Frontend。

新增标签：Brand Guidelines, Components, Voice & Tone, Designer Resources, Design Systems, Design Guidelines, Figma, Content Design。只对附件明确的 👍 添加对应能力标签；空白保留为 not specified，不转为 false。Figma 仅用于主 URL 明确指向 Figma Community 的 Flowbite Kit。没有依据 Components 推断 React/Vue/Angular，也没有依据 Designers Kit 推断 Figma。

## Skipped Duplicate Resources

### 已有记录

| Original name | Original URL | Normalized URL | Retained Resource ID | Existing categories | Basis / reason |
| --- | --- | --- | --- | --- | --- |
| Uiverse | [source](https://uiverse.io) | https://uiverse.io/ | `uiverse` | General Resources / Design & Images | P1 normalized URL; Existing record and all metadata preserved |

Uiverse 的标题、描述、标签、创建时间、分类与所有元数据保持原样；附件提供的 Galaxy 仓库和能力属性只记录到审计，不自动覆盖已有记录。

### 表格中的重复 URL 出现位置

| Row / name | Repeated URL | Handling |
| --- | --- | --- |
| 74 / JB Design System | [source](https://javadbat.github.io/design-system) | 复用主 URL 或相关链接，不创建额外记录 |
| 91 / Microsoft Fluent | [source](https://github.com/microsoft/fluentui) | 复用主 URL 或相关链接，不创建额外记录 |
| 124 / SAP Fundamental | [source](https://github.com/SAP/fundamental) | 复用主 URL 或相关链接，不创建额外记录 |
| 125 / SAP OpenUI | [source](https://github.com/SAP/openui5) | 复用主 URL 或相关链接，不创建额外记录 |

### URL identity、project identity 与用途

- URL 比较继续复用现有 resourceUrlKey，处理空白、域名大小写、默认端口、末尾斜杠、已知追踪参数、GitHub 大小写与 .git；保留语义查询、fragment 和文档路径。本批启用 preserveProtocol，未确认的 HTTP/HTTPS 不强行等同；已观察并确认的 HTTP 升级通过显式原地址映射处理。GitHub HTTP 升级经确认。旧批比较键和 ID 合约保持不变。
- 每条资源仅对确认具有同一项目和用途的地址保存 identityUrls，用于发现用户已经收藏的官网、仓库或历史地址。组织主页、发布说明、Figma Kit 的组件仓库及共享的 Fluent 仓库不会机械作为项目等价键。用 Map/Set 建立全库索引，比较复杂度为 O(n + m)，不是每次渲染全量去重。
- [Fluent UI](https://developer.microsoft.com/en-us/fluentui#/) 为组件文档入口，[Microsoft Fluent 2](https://fluent2.microsoft.design/) 为设计规范入口，保留两种用途；相同 microsoft/fluentui 仓库只在描述中关联，不创建仓库记录，也不据此合并两种用途。
- KoliBri / Public UI 与 Learning Equality 的 Kolibri、Base UI 与 MUI Material UI、IBM Carbon / IBM Design Language / IBM Northstar 均保留独立实体，不按相似名称或组织合并。
- [NextUI 官网](https://nextui.org/) 和[旧仓库](https://github.com/nextui-org/nextui)已核实指向 HeroUI，作为历史 identity 地址参与运行时去重；不修改用户原记录。

## Associated Links

现有模型没有结构化关联链接字段，因此：

- 103 次仓库/源码目录关联保存在新增资源 description 中，对应 102 个不同仓库/目录 URL；保留原 URL 与经确认的跳转地址于审计。
- 6 个 GitHub organization 地址标记为 Related organization，不描述为单一代码仓库，也不拆成资源。
- Grafana 的具体源码目录保留为 Related source directory，不错误降级为整个 Grafana 仓库。
- Ontario 的链接标记为 Related release notes，JB 的重复文档链接只复用主 URL。
- Foyer 的锁标记保存为 source-code access restricted，没有虚构仓库地址。
- 已存在 Uiverse 的一个相关仓库仅保存在报告；没有修改已有描述。其余辅助地址均可通过现有描述保存，没有因 Schema 缺字段丢弃网址，但它们不是新的结构化关联字段，详情仍按既有纯文本展示。

### 逐条相关链接处理

| Source row | Link kind | Original link | Saved / checked destination | Disposition |
| --- | --- | --- | --- | --- |
| 2 | repository | [source](https://github.com/adobe/react-spectrum) | [destination](https://github.com/adobe/react-spectrum) | Saved in existing description field |
| 4 | organization | [source](https://github.com/AlaskaAirlines) | [destination](https://github.com/AlaskaAirlines) | Saved in existing description field |
| 5 | repository | [source](https://github.com/ant-design/ant-design/) | [destination](https://github.com/ant-design/ant-design/) | Saved in existing description field |
| 6 | repository | [source](https://github.com/aws-amplify/amplify-ui/) | [destination](https://github.com/aws-amplify/amplify-ui/) | Saved in existing description field |
| 7 | repository | [source](https://github.com/appearhere/bloom) | [destination](https://github.com/appearhere/bloom) | Saved in existing description field |
| 9 | repository | [source](https://github.com/dravensoft-dev/arena) | [destination](https://github.com/dravensoft-dev/arena) | Saved in existing description field |
| 10 | repository | [source](https://github.com/artsy/palette) | [destination](https://github.com/artsy/palette) | Saved in existing description field |
| 11 | repository | [source](https://github.com/RocketCommunicationsInc/astro) | [destination](https://github.com/RocketCommunicationsInc/astro) | Saved in existing description field |
| 12 | repository | [source](https://github.com/at-ui/at-ui) | [destination](https://github.com/at-ui/at-ui) | Saved in existing description field |
| 13 | repository | [source](https://bitbucket.org/atlassian/atlassian-frontend-mirror/) | [destination](https://bitbucket.org/atlassian/atlassian-frontend-mirror/) | Saved in existing description field; unverified |
| 14 | repository | [source](https://github.com/gctools-outilsgc/design-system) | [destination](https://github.com/gctools-outilsgc/aurora-design-system) | Saved in existing description field |
| 15 | repository | [source](https://github.com/autoguru-au/overdrive) | [destination](https://github.com/autoguru-au/overdrive) | Saved in existing description field |
| 16 | repository | [source](https://github.com/cloudscape-design/components) | [destination](https://github.com/cloudscape-design/components) | Saved in existing description field |
| 17 | repository (archived) | [source](https://github.com/skyscanner/backpack) | [destination](https://github.com/skyscanner/backpack) | Saved in existing description field |
| 18 | repository | [source](https://github.com/moroshko/basis) | [destination](https://github.com/LatitudeFinancialOSS/basis) | Saved in existing description field |
| 20 | repository | [source](https://github.com/buildo/bento-design-system) | [destination](https://github.com/buildo/bento-design-system) | Saved in existing description field |
| 21 | repository | [source](https://github.com/takenet/blip-ds) | [destination](https://github.com/takenet/blip-ds) | Saved in existing description field |
| 22 | repository | [source](https://github.com/palantir/blueprint) | [destination](https://github.com/palantir/blueprint) | Saved in existing description field |
| 23 | repository | [source](https://github.com/laboratoriobridge/bold) | [destination](https://github.com/laboratoriobridge/bold) | Saved in existing description field |
| 25 | repository | [source](https://github.com/seek-oss/braid-design-system) | [destination](https://github.com/seek-oss/braid-design-system) | Saved in existing description field |
| 27 | repository | [source](https://github.com/buildit/gravity-ui-web) | [destination](https://github.com/buildit/gravity-ui-web) | Saved in existing description field |
| 28 | repository | [source](https://github.com/buzzfeed/solid) | [destination](https://github.com/buzzfeed/solid) | Saved in existing description field |
| 30 | repository | [source](https://github.com/arco-design/arco-design) | [destination](https://github.com/arco-design/arco-design) | Saved in existing description field |
| 31 | repository | [source](https://github.com/mineral-ui/mineral-ui) | [destination](https://github.com/mineral-ui/mineral-ui) | Saved in existing description field |
| 32 | repository | [source](https://github.com/rei/rei-cedar) | [destination](https://github.com/rei/rei-cedar) | Saved in existing description field |
| 33 | repository | [source](https://github.com/chakra-ui/chakra-ui) | [destination](https://github.com/chakra-ui/chakra-ui) | Saved in existing description field |
| 34 | repository | [source](https://github.com/CityOfBoston/digital) | [destination](https://github.com/CityOfBoston/digital) | Saved in existing description field |
| 35 | repository | [source](https://github.com/cloudflare/kumo) | [destination](https://github.com/cloudflare/kumo) | Saved in existing description field |
| 37 | repository | [source](https://github.com/coinbase/cds) | [destination](https://github.com/coinbase/cds) | Saved in existing description field |
| 38 | repository | [source](https://github.com/contentful/forma-36) | [destination](https://github.com/contentful/forma-36) | Saved in existing description field |
| 39 | repository | [source](https://github.com/saadeghi/daisyui) | [destination](https://github.com/saadeghi/daisyui) | Saved in existing description field |
| 40 | repository | [source](https://github.com/decentraland/ui) | [destination](https://github.com/decentraland/ui) | Saved in existing description field |
| 41 | repository | [source](https://github.com/dhis2/ui) | [destination](https://github.com/dhis2/ui) | Saved in existing description field |
| 43 | repository | [source](https://github.com/eBay/evo-web) | [destination](https://github.com/eBay/evo-web) | Saved in existing description field |
| 44 | repository | [source](https://github.com/elastic/eui) | [destination](https://github.com/elastic/eui) | Saved in existing description field |
| 48 | repository | [source](https://github.com/segmentio/evergreen) | [destination](https://github.com/segmentio/evergreen) | Saved in existing description field |
| 51 | repository | [source](https://github.com/themesberg/flowbite) | [destination](https://github.com/themesberg/flowbite) | Saved in existing description field |
| 52 | repository | [source](https://github.com/microsoft/fluentui) | [destination](https://github.com/microsoft/fluentui) | Saved in existing description field |
| 53 | repository | [source](https://github.com/foundation/foundation-sites) | [destination](https://github.com/foundation/foundation-sites) | Saved in existing description field; redirect-identity-unconfirmed |
| 55 | repository | [source](https://github.com/GouvernementFR/dsfr) | [destination](https://github.com/GouvernementFR/dsfr) | Saved in existing description field |
| 57 | organization | [source](https://github.com/primer/) | [destination](https://github.com/primer/) | Saved in existing description field |
| 58 | repository | [source](https://gitlab.com/gitlab-org/design.gitlab.com) | [destination](https://gitlab.com/gitlab-org/gitlab-services/design.gitlab.com) | Saved in existing description field |
| 60 | repository | [source](https://github.com/material-components/material-web) | [destination](https://github.com/material-components/material-web) | Saved in existing description field |
| 61 | repository | [source](https://github.com/alphagov/govuk-design-system) | [destination](https://github.com/alphagov/govuk-design-system) | Saved in existing description field |
| 62 | source-directory | [source](https://github.com/grafana/grafana/tree/main/packages/grafana-ui) | [destination](https://github.com/grafana/grafana/tree/main/packages/grafana-ui) | Saved in existing description field |
| 63 | repository | [source](https://github.com/gympass/yoga) | [destination](https://github.com/gympass/yoga) | Saved in existing description field |
| 64 | repository | [source](https://github.com/hashicorp/design-system) | [destination](https://github.com/hashicorp/design-system) | Saved in existing description field |
| 65 | repository | [source](https://github.com/hipuku/haus) | [destination](https://github.com/hipuku/haus) | Saved in existing description field |
| 67 | repository | [source](https://github.com/heroui-inc/heroui) | [destination](https://github.com/heroui-inc/heroui) | Saved in existing description field |
| 68 | repository | [source](https://github.com/grommet/grommet) | [destination](https://github.com/grommet/grommet) | Saved in existing description field |
| 69 | repository | [source](https://github.com/ibm/carbon-components) | [destination](https://github.com/carbon-design-system/carbon) | Saved in existing description field |
| 73 | organization | [source](https://github.com/italia) | [destination](https://github.com/italia) | Saved in existing description field |
| 74 | documentation | [source](https://javadbat.github.io/design-system) | [destination](https://javadbat.github.io/design-system) | Primary URL reused; no independent record; unverified |
| 75 | repository | [source](https://github.com/JetBrains/ring-ui) | [destination](https://github.com/JetBrains/ring-ui) | Saved in existing description field |
| 77 | repository | [source](https://github.com/justeattakeaway/pie) | [destination](https://github.com/justeattakeaway/pie) | Saved in existing description field |
| 78 | repository | [source](https://github.com/cultureamp/kaizen-design-system) | [destination](https://github.com/cultureamp/kaizen-design-system) | Saved in existing description field |
| 79 | repository | [source](https://github.com/public-ui/kolibri/) | [destination](https://github.com/public-ui/kolibri/) | Saved in existing description field |
| 80 | repository | [source](https://github.com/learningequality/kolibri-design-system) | [destination](https://github.com/learningequality/kolibri-design-system) | Saved in existing description field |
| 81 | repository | [source](https://github.com/skbkontur/retail-ui/) | [destination](https://github.com/skbkontur/retail-ui/) | Saved in existing description field |
| 82 | repository | [source](https://github.com/KRDS-uiux/krds-uiux) | [destination](https://github.com/KRDS-uiux/krds-uiux) | Saved in existing description field |
| 85 | repository | [source](https://github.com/mantinedev/mantine) | [destination](https://github.com/mantinedev/mantine) | Saved in existing description field |
| 87 | repository | [source](https://github.com/mdbootstrap/mdb-ui-kit) | [destination](https://github.com/mdbootstrap/mdb-ui-kit) | Saved in existing description field |
| 88 | repository | [source](https://github.com/Dogfalo/materialize) | [destination](https://github.com/Dogfalo/materialize) | Saved in existing description field |
| 90 | repository | [source](https://github.com/facebook/astryx) | [destination](https://github.com/meta/astryx) | Saved in existing description field |
| 91 | repository | [source](https://github.com/microsoft/fluentui) | [destination](https://github.com/microsoft/fluentui) | Saved in existing description field |
| 93 | repository | [source](https://github.com/mongodb/leafygreen-ui) | [destination](https://github.com/mongodb/leafygreen-ui) | Saved in existing description field |
| 96 | repository | [source](https://github.com/mozilla/protocol) | [destination](https://github.com/mozilla/protocol) | Saved in existing description field |
| 97 | repository | [source](https://github.com/mui/base-ui) | [destination](https://github.com/mui/base-ui) | Saved in existing description field |
| 98 | repository | [source](https://github.com/mui/material-ui) | [destination](https://github.com/mui/material-ui) | Saved in existing description field |
| 99 | repository | [source](https://github.com/nasa/nasawds) | [destination](https://github.com/bruffridge/nasawds) | Saved in existing description field |
| 103 | repository | [source](https://github.com/ITS-HCD/nysds) | [destination](https://github.com/ITS-HCD/nysds) | Saved in existing description field |
| 105 | repository | [source](https://github.com/NVIDIA/elements) | [destination](https://github.com/NVIDIA/elements) | Saved in existing description field |
| 106 | repository | [source](https://github.com/okta/odyssey) | [destination](https://github.com/okta/odyssey) | Saved in existing description field |
| 107 | release-notes | [source](https://designsystem.ontario.ca/docs/documentation/release-notes.html#latest) | [destination](https://designsystem.ontario.ca/docs/documentation/release-notes.html#latest) | Saved in existing description field |
| 109 | repository | [source](https://github.com/privy-open-source/design-system) | [destination](https://github.com/privy-open-source/design-system) | Saved in existing description field |
| 110 | repository | [source](https://github.com/ithaka/pharos) | [destination](https://github.com/ithaka/pharos) | Saved in existing description field |
| 111 | repository | [source](https://github.com/pinterest/gestalt) | [destination](https://github.com/pinterest/gestalt) | Saved in existing description field |
| 112 | repository | [source](https://github.com/pivotal-cf/pivotal-ui) | [destination](https://github.com/pivotal-cf/pivotal-ui) | Saved in existing description field |
| 114 | repository | [source](https://github.com/porsche-design-system/porsche-design-system) | [destination](https://github.com/porsche-design-system/porsche-design-system) | Saved in existing description field |
| 115 | repository | [source](https://github.com/priceline/design-system) | [destination](https://github.com/priceline/design-system) | Saved in existing description field |
| 116 | repository | [source](https://github.com/pusher/chameleon) | [destination](https://github.com/pusher/chameleon) | Saved in existing description field |
| 117 | organization | [source](https://github.com/radix-ui) | [destination](https://github.com/radix-ui) | Saved in existing description field |
| 118 | repository | [source](https://github.com/rambler-digital-solutions/rambler-ui) | [destination](https://github.com/rambler-digital-solutions/rambler-ui) | Saved in existing description field |
| 119 | repository | [source](https://github.com/patternfly/patternfly-react) | [destination](https://github.com/patternfly/patternfly-react) | Saved in existing description field |
| 122 | repository | [source](https://github.com/Kajabi/sage-lib) | [destination](https://github.com/Kajabi/sage-lib) | Saved in existing description field |
| 124 | repository | [source](https://github.com/SAP/fundamental) | [destination](https://github.com/SAP/fundamental) | Primary URL reused; no independent record |
| 125 | repository | [source](https://github.com/SAP/openui5) | [destination](https://github.com/UI5/openui5) | Primary URL reused; no independent record |
| 126 | repository | [source](https://github.com/SAP/ui5-webcomponents) | [destination](https://github.com/UI5/webcomponents) | Saved in existing description field |
| 127 | repository | [source](https://github.com/scania-digital-design-system/tegel) | [destination](https://github.com/scania-digital-design-system/tegel) | Saved in existing description field |
| 129 | repository | [source](https://github.com/DouyinFE/semi-design) | [destination](https://github.com/DouyinFE/semi-design) | Saved in existing description field |
| 130 | repository | [source](https://github.com/semrush/intergalactic) | [destination](https://github.com/semrush/intergalactic) | Saved in existing description field |
| 131 | repository (archived) | [source](https://github.com/shoelace-style/shoelace) | [destination](https://github.com/shoelace-style/shoelace) | Saved in existing description field |
| 133 | organization | [source](https://github.com/shadcn-ui) | [destination](https://github.com/shadcn-ui) | Saved in existing description field |
| 134 | repository | [source](https://github.com/siemens/ix) | [destination](https://github.com/siemens/ix) | Saved in existing description field |
| 135 | repository | [source](https://github.com/govtechsg/sgds) | [destination](https://github.com/govtechsg/sgds) | Saved in existing description field |
| 136 | repository | [source](https://github.com/StackExchange/Stacks) | [destination](https://github.com/StackExchange/Stacks) | Saved in existing description field |
| 137 | repository | [source](https://github.com/strapi/design-system) | [destination](https://github.com/strapi/design-system) | Saved in existing description field |
| 139 | repository | [source](https://github.com/Telefonica/mistica) | [destination](https://github.com/Telefonica/mistica) | Saved in existing description field |
| 140 | repository | [source](https://github.com/Tencent/tdesign-react) | [destination](https://github.com/Tencent/tdesign-react) | Saved in existing description field |
| 141 | repository | [source](https://github.com/twilio-labs/paste) | [destination](https://github.com/twilio-labs/paste) | Primary URL reused; no independent record |
| 142 | repository | [source](https://github.com/uber-web/baseui) | [destination](https://github.com/uber/baseweb) | Saved in existing description field |
| 143 | repository | [source](https://github.com/canonical-web-and-design/vanilla-framework) | [destination](https://github.com/canonical/vanilla-framework) | Saved in existing description field |
| 144 | repository | [source](https://github.com/uiverse-io/galaxy) | [destination](https://github.com/uiverse-io/galaxy) | Report only: existing resource was not modified |
| 145 | repository | [source](https://github.com/untitleduico/react/) | [destination](https://github.com/untitleduico/react/) | Saved in existing description field |
| 146 | repository | [source](https://github.com/matt-pasek/usva) | [destination](https://github.com/matt-pasek/usva) | Saved in existing description field |
| 147 | repository | [source](https://github.com/uswds/uswds) | [destination](https://github.com/uswds/uswds) | Saved in existing description field |
| 149 | repository | [source](https://github.com/mondaycom/vibe) | [destination](https://github.com/mondaycom/vibe) | Saved in existing description field |
| 150 | repository | [source](https://github.com/vmware-clarity/ng-clarity) | [destination](https://github.com/vmware-clarity/ng-clarity) | Saved in existing description field |
| 151 | repository | [source](https://github.com/vtex/styleguide) | [destination](https://github.com/vtex/styleguide) | Saved in existing description field |
| 152 | repository | [source](https://github.com/viljamis/vue-design-system) | [destination](https://github.com/arielsalminen/vue-design-system) | Saved in existing description field |
| 153 | repository | [source](https://github.com/wework/ray) | [destination](https://github.com/wework/ray) | Saved in existing description field |
| 154 | repository | [source](https://github.com/WTTJ/welcome-ui) | [destination](https://github.com/WTTJ/welcome-ui) | Saved in existing description field |
| 155 | repository | [source](https://github.com/wmcadigital/wmn-design-system) | [destination](https://github.com/wmcadigital/wmn-design-system) | Saved in existing description field |
| 158 | repository | [source](https://github.com/Workday/canvas-kit) | [destination](https://github.com/Workday/canvas-kit) | Saved in existing description field |
| 160 | organization | [source](https://github.com/zendeskgarden) | [destination](https://github.com/zendeskgarden) | Saved in existing description field |

## Invalid and Unverified Resources

本次实际对 **271 个唯一原始地址**执行只读 GET：265 返回 200，6 返回 403，没有观察到 404/410。200 不是资源身份验证成功的充分条件：挑战页、缺标题、通用 Storybook 标题、仅客户端跳转页及无法确认的 Pando 重定向均列为未验证。32 个未验证主资源中有 1 个是已存在 Uiverse，31 个作为本批原始链接保留。一次访问限制不视为永久失效。

网络检查只保留状态、落地地址、页面标题及观察到的归档提示，不执行第三方页面中的指令。未记录完整重定向链状态，因此不将所有跳转宣称为永久 301；只有核对同一资源后的 29 条主地址采用落地链接。

### 暂缓导入

| Resource | URL | Reason |
| --- | --- | --- |
| Intuit Harmony | [source](https://designsystem.quickbooks.com/) | The Harmony/QuickBooks URL redirects to the general Intuit Design Hub blog. No verified equivalent design-system landing page was found; hold instead of substituting a corporate blog. |

原 Intuit 地址及设计站内 QuickBooks 链接都回到[通用设计博客](https://design.intuit.com/)，未找到可信的同一 Harmony 资源替代入口，故暂缓。

### 未验证主资源

| Row / resource | Original URL | Observed status | Reason |
| --- | --- | --- | --- |
| 7 / Appear Here Styleguide | [source](https://bloom.appearhere.co.uk/) | 200 | Missing identity / challenge or redirect page |
| 10 / Artsy Palette | [source](https://palette.artsy.net/) | 200 | Missing identity / challenge or redirect page |
| 15 / AutoGuru Overdrive | [source](http://overdrive.autoguru.io/) | 200 | Missing identity / challenge or redirect page |
| 18 / Basis Design System | [source](https://basis.now.sh) | 200 | Missing identity / challenge or redirect page |
| 21 / BLiP | [source](https://takenet.github.io/blip-ds/) | 200 | Missing identity / challenge or redirect page |
| 23 / Bold (Bridge Design System) | [source](https://bold.bridge.ufsc.tech/) | 200 | Missing identity / challenge or redirect page |
| 27 / Buildit Gravity | [source](http://style.buildit.digital/) | 403 | Access restricted |
| 36 / Co-op Experience Library | [source](https://www.coop.co.uk/experience-library/) | 200 | Missing identity / challenge or redirect page |
| 46 / Enel | [source](https://dsyui.enelx.com/) | 200 | Missing identity / challenge or redirect page |
| 51 / Flowbite Design System — Figma Kit | [source](https://www.figma.com/community/file/1179442320711977498) | 200 | Missing identity / challenge or redirect page |
| 55 / French Government Design System | [source](https://www.systeme-de-design.gouv.fr/) | 403 | Access restricted |
| 56 / FutureLearn Pattern Library | [source](https://www.futurelearn.com/pattern-library) | 403 | Access restricted |
| 62 / Grafana UI | [source](https://developers.grafana.com/ui/latest/) | 200 | Missing identity / challenge or redirect page |
| 65 / haus | [source](https://haus.hipuku.dev) | 200 | Missing identity / challenge or redirect page |
| 68 / Hewlett Packard grommet | [source](https://grommet.github.io) | 200 | Missing identity / challenge or redirect page |
| 70 / IBM Design Language | [source](https://www.ibm.com/design/language/) | 200 | Missing identity / challenge or redirect page |
| 73 / Italia Design System | [source](https://designers.italia.it/design-system/) | 200 | Missing identity / challenge or redirect page |
| 74 / JB Design System | [source](https://javadbat.github.io/design-system) | 200 | Missing identity / challenge or redirect page |
| 76 / Jobber Atlantis Design System | [source](https://atlantis.getjobber.com) | 403 | Access restricted |
| 78 / Kaizen | [source](https://cultureamp.design/) | 200 | Missing identity / challenge or redirect page |
| 93 / MongoDB Design System | [source](http://mongodb.design) | 200 | Missing identity / challenge or redirect page |
| 104 / Nordnet | [source](https://brand.nordnet.se/) | 403 | Access restricted |
| 106 / Okta Odyssey Design System | [source](https://odyssey-storybook.okta.design/) | 200 | Missing identity / challenge or redirect page |
| 108 / Oracle Redwood | [source](https://redwood.oracle.com) | 200 | Missing identity / challenge or redirect page |
| 112 / Pivotal | [source](https://pivotal-cf.github.io/pivotal-ui/) | 200 | Missing identity / challenge or redirect page |
| 113 / Pluralsight Design System | [source](https://design-system.pluralsight.com/) | 200 | Unconfirmed redirect to Pando |
| 127 / Scania Digital Design System | [source](https://tegel.scania.com) | 200 | Missing identity / challenge or redirect page |
| 128 / Sprout Social Seeds Design System | [source](https://sproutsocial.com/seeds) | 200 | Missing identity / challenge or redirect page |
| 137 / Strapi Design System | [source](https://design-system.strapi.io/) | 200 | Missing identity / challenge or redirect page |
| 142 / Uber's Base Web | [source](https://baseweb.design/) | 200 | Missing identity / challenge or redirect page |
| 144 / Uiverse (already existing) | [source](https://uiverse.io) | 403 | Existing resource; access currently restricted |
| 156 / Wix Style React | [source](https://www.wix-style-react.com/storybook/) | 200 | Missing identity / challenge or redirect page |

### 历史、归档与重定向备注

- Backpack 和 Shoelace 的来源仓库观察到归档提示，保留其参考价值并在描述/审计记录。Shoelace 的仓库标题指向 Web Awesome 的后续发展，但没有把两个项目盲目合并或猜测新入口。
- Foundation 的来源仓库当前转到 foundation/yeti，不足以确认与旧 Foundation Sites 是相同用途；保留原链接并标明 redirect identity unconfirmed，不作为官网的等价去重键。
- Pluralsight 跳到 Pando 的项目关系未确认，保留原主链接并列为未验证，不将 Pando 当成确认后的新名称。
- SAP Fiori 的新 portal 迁移有[SAP 官方说明](https://www.sap.com/design-system/fiori-design-ios/v25-4/discover/what-is-new)，可确认更新入口。[Mixpanel 当前地址](https://brand.mixpanel.com/)确实提供品牌规范，按实际用途更名分类；[Buzzvil 当前内容](https://design.buzzvil.com/)为设计工作流/playbook，记录用途变化和附件属性的快照语义。
- 各个 GitHub/GitLab 仓库迁移保留旧地址和新地址；公开可见不代表许可证已确认。本批未审核第三方许可证，没有添加 Open Source、免费、商业授权或可访问性等级断言。没有下载源码、设计套件或组件依赖。

未发现需要暂缓的名称相似重复候选；实际持久化数据的未知项目别名无法从静态检查穷尽，因此运行时只对确认地址做自动跳过，不凭标题相近合并或删除已有记录。

## Modified Files

| File | Purpose |
| --- | --- |
| scripts/lib/design-system-source.mjs | 轻量、可测试的构建期 Markdown 表格解析函数；复用已安装的 Markdown AST 能力，无新增 CLI 或依赖 |
| src/features/resource/data/source/design-systems.source.json | 完整 160 行、115 个关联位置、三项未知/支持属性与访问状态 |
| src/features/resource/data/design-systems.json | 审核后的 158 条运行时资源、现有分类引用和确认的地址身份 |
| src/features/resource/designSystems.ts | revision 3 数据批次的薄入口 |
| src/features/resource/seedIntegration.ts | 提取并复用原增量合并逻辑，支持全 Space 分类引用和明确项目身份地址 |
| src/features/resource/softwarePatterns.ts | 保留 revision 2 API，委托同一合并函数，不改变旧批数据 |
| src/features/resource/urlIdentity.ts | 增加本批可选的协议保守比较，不改变旧默认规则 |
| src/features/resource/repository.ts | 在现有 Repository 中按需执行 revision 2 → 3 |
| src/features/resource/ResourceLibrary.tsx | 调用有序升级入口，无 UI 结构/交互修改 |
| tests/resource-library.test.mjs | 表格语义、未知属性、项目/用途边界、整库保护、幂等、配额回滚测试；旧软件批测试改为依赖规范数据而非缺失的历史审计文件 |
| tests/resource-ui.test.mjs | 确认完成升级后 639 条资源通过既有 UI 正常显示，复用其余交互测试 |
| src/features/resource/domain.ts | 一次计算分类、空间与标签计数，保留共享资源在祖先与 Space 内的去重语义 |
| src/features/resource/components/ResourceSidebar.tsx | 按 Library 快照 useMemo 复用计数，避免每个目录重复全量筛选；布局和导航不变 |
| docs/resource/design-systems-audit.json | 实际统计、完整分类索引、逐条决策、网络与关联审计 |
| docs/resource/DESIGN_SYSTEMS_IMPORT.md | 本报告 |
| docs/resource/README.md | 本批报告与升级行为入口 |

## Validation Results

### Type Check

`npm run typecheck` 通过；production build 再执行 tsc -b。

### Lint

`npm run lint` 通过。

### Tests

最终固定代码后 npm test 全量 **124/124 通过**，无失败或跳过，约 36 秒。Resource 数据测试 24/24 通过，包含本批新增 4 组数据覆盖和 1 组计数等价性验证。开发期间一轮全量运行曾出现存储快照差异；停止测试期间的模块编辑后完整重跑通过。测试输出的 Vite WebSocket 端口与 React act 诊断未导致最终失败。

### Production Build

`npm run build` 通过。

### Resource Integrity

完整旧库的每个数组前缀逐项保持相同，包括原实体、分类、标签、归属、来源和历史关系；249 分类、4 Space 完全相同。所有新增 ID 唯一，分类/标签引用通过既有 validateLibrary；158 条逐条搜索、分类与标签筛选通过。用户自定义标题、描述、ID、时间与跨分类数据不覆盖。

### Classification Integrity

全量 249 个分类、4 个空间的名称、ID、父子关系与顺序保持一致；新增记录只引用三个现有目录，旧资源归属不变，没有新分类或翻译 key。

### Duplicate Detection

表格字段关系、未知属性、组织/仓库/发布说明、重复主源链接、Fluent 双用途、同名不同产品和代码仓库的边界已验证。自定义 Ant Design 仓库及旧 NextUI 地址被跳过；组织主页、共享 Fluent 仓库和 Flowbite 的独立设计 kit 不错误合并。重复执行、旧版本标记重放、并发调用、刷新后重读不新增重复记录；缺少分类时不新建目录/标签，配额写入失败保留原始数据。

### Idempotency Verification

版本 1→2→3、已有版本 2、版本 3 重复进入、旧标记重放、并发升级、storage 事件重读及配额失败回滚均通过测试。

### Integration Tests

npm test 同时运行既有 Resource UI 集成测试，覆盖 CRUD、搜索、分类、标签、详情、语言/主题、移动导航及导入。没有独立 integration script，未另行启动真实浏览器手工测试。

### Bundle Size Impact

初始静态 JavaScript：386901 → 386901 字节（增量 0），gzip 124710 → 124715 字节。新设计批动态 chunk 103588 字节，gzip 9420 字节；共享增量合并 chunk 3773 字节。原始表格解析、规范来源和审计仅用于维护/测试，不被运行时导入；新增数据仅在 Resource 需要升级时动态载入，没有在组件中硬编码数据。

### Sidebar Count Performance

发现既有侧栏对每个目录重复执行全量筛选与排序。现改为在既有 domain 中一次计算唯一归属数，ResourceSidebar 用 useMemo 按 Library 快照复用；未新增持久化索引或 UI 控件。639 条资源、249 分类、4 空间的隔离 Node 单次测量：原计算 1848.686 ms，新计算 1.393 ms；逐分类、空间与标签等价性测试通过。该测量不含浏览器渲染，不作为端到端性能保证。
