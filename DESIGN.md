---
name: IBM
description:
  Carbon Design System aesthetic — white canvas with single IBM Blue accent,
  rectangular zero-radius components, IBM Plex Sans at light weight, and flat
  background-layered depth.
originalFonts:
  primary: "IBM Plex Sans"
  mono: "IBM Plex Mono"
  fallbacks:
    - "Helvetica Neue"
    - "Arial"
    - "sans-serif"
colors:
  blue-60: "#0f62fe"
  blue-70: "#0043ce"
  blue-80: "#002d9c"
  blue-10: "#edf5ff"
  white: "#ffffff"
  gray-100: "#161616"
  gray-90: "#262626"
  gray-80: "#393939"
  gray-70: "#525252"
  gray-60: "#6f6f6f"
  gray-50: "#8d8d8d"
  gray-30: "#c6c6c6"
  gray-20: "#e0e0e0"
  gray-10: "#f4f4f4"
  gray-10-hover: "#e8e8e8"
  red-60: "#da1e28"
  green-50: "#24a148"
  yellow-30: "#f1c21b"
  background: "#ffffff"
  surface: "#f4f4f4"
  ink: "#161616"
  ink-muted: "#525252"
  accent: "#0f62fe"
  accent-alt: "#0043ce"
  border: "#c6c6c6"
  link: "#0f62fe"
typography:
  h1:
    family: "IBM Plex Sans"
    size: "3.75rem"
    weight: 300
    lineHeight: 1.17
  h2:
    family: "IBM Plex Sans"
    size: "3rem"
    weight: 300
    lineHeight: 1.17
  h3:
    family: "IBM Plex Sans"
    size: "2.625rem"
    weight: 300
    lineHeight: 1.19
  h4:
    family: "IBM Plex Sans"
    size: "2rem"
    weight: 400
    lineHeight: 1.25
  body:
    family: "IBM Plex Sans"
    size: "1rem"
    weight: 400
    lineHeight: 1.5
  caption:
    family: "IBM Plex Sans"
    size: "0.875rem"
    weight: 400
    lineHeight: 1.29
    letterSpacing: "0.16px"
  code:
    family: "IBM Plex Mono"
    size: "0.875rem"
    lineHeight: 1.43
    letterSpacing: "0.16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "32px"
  xl: "48px"
rounded:
  sm: "0px"
  md: "0px"
  lg: "0px"
  xl: "24px"
shadows:
  sm: "none"
  md: "0 2px 6px rgba(0,0,0,0.3)"
components:
  button-primary:
    background: "{colors.blue-60}"
    color: "#ffffff"
    border: "1px solid transparent"
    radius: "0px"
    padding: "14px 63px 14px 15px"
  button-secondary:
    background: "{colors.gray-80}"
    color: "#ffffff"
    border: "none"
    radius: "0px"
    padding: "14px 63px 14px 15px"
  card:
    background: "{colors.gray-10}"
    border: "none"
    radius: "0px"
    padding: "16px"
  input:
    background: "{colors.gray-10}"
    color: "{colors.gray-100}"
    border: "0 0 2px 0 solid transparent"
    radius: "0px"
    padding: "0px 16px"
---

<!-- source: VoltAgent/awesome-design-md @ 80bbbc2 (MIT) — see ATTRIBUTION.md -->

# Design System Inspiration of IBM

## 1. Visual Theme & Atmosphere

IBM's website is the digital embodiment of enterprise authority built on the
Carbon Design System — a design language so methodically structured it reads
like an engineering specification rendered as a webpage. The page operates on a
stark duality: a bright white (`#ffffff`) canvas with near-black (`#161616`)
text, punctuated by a single, unwavering accent — IBM Blue 60 (`#0f62fe`). This
isn't playful tech-startup minimalism; it's corporate precision distilled into
pixels. Every element exists within Carbon's rigid 2x grid, every color maps to
a semantic token, every spacing value snaps to the 8px base unit.

The IBM Plex type family is the system's backbone. IBM Plex Sans at light weight
(300) for display headlines creates an unexpectedly airy, almost delicate
quality at large sizes — a deliberate counterpoint to IBM's corporate gravity.
At body sizes, regular weight (400) with 0.16px letter-spacing on 14px captions
introduces the meticulous micro-tracking that makes Carbon text feel engineered
rather than designed. IBM Plex Mono serves code, data, and technical labels,
completing the family trinity alongside the rarely-surfaced IBM Plex Serif.

What defines IBM's visual identity beyond monochrome-plus-blue is the reliance
on Carbon's component token system. Every interactive state maps to a CSS custom
property prefixed with `--cds-` (Carbon Design System). Buttons don't have
hardcoded colors; they reference `--cds-button-primary`,
`--cds-button-primary-hover`, `--cds-button-primary-active`. This tokenized
architecture means the entire visual layer is a thin skin over a deeply
systematic foundation — the design equivalent of a well-typed API.

**Key Characteristics:**

- IBM Plex Sans at weight 300 (Light) for display — corporate gravitas through
  typographic restraint
- IBM Plex Mono for code and technical content with consistent 0.16px
  letter-spacing at small sizes
- Single accent color: IBM Blue 60 (`#0f62fe`) — every interactive element,
  every CTA, every link
- Carbon token system (`--cds-*`) driving all semantic colors, enabling
  theme-switching at the variable level
- 8px spacing grid with strict adherence — no arbitrary values, everything
  aligns
- Flat, borderless cards on `#f4f4f4` Gray 10 surface — depth through
  background-color layering, not shadows
- Bottom-border inputs (not boxed) — the signature Carbon form pattern
- 0px border-radius on primary buttons — unapologetically rectangular, no
  softening

## 2. Color Palette & Roles

### Primary

- **IBM Blue 60** (`#0f62fe`): The singular interactive color. Primary buttons,
  links, focus states, active indicators. This is the only chromatic hue in the
  core UI palette.
- **White** (`#ffffff`): Page background, card surfaces, button text on blue,
  `--cds-background`.
- **Gray 100** (`#161616`): Primary text, headings, dark surface backgrounds,
  nav bar, footer. `--cds-text-primary`.

### Neutral Scale (Gray Family)

- **Gray 100** (`#161616`): Primary text, headings, dark UI chrome, footer
  background.
- **Gray 90** (`#262626`): Secondary dark surfaces, hover states on dark
  backgrounds.
- **Gray 80** (`#393939`): Tertiary dark, active states.
- **Gray 70** (`#525252`): Secondary text, helper text, descriptions.
  `--cds-text-secondary`.
- **Gray 60** (`#6f6f6f`): Placeholder text, disabled text.
- **Gray 50** (`#8d8d8d`): Disabled icons, muted labels.
- **Gray 30** (`#c6c6c6`): Borders, divider lines, input bottom-borders.
  `--cds-border-subtle`.
- **Gray 20** (`#e0e0e0`): Subtle borders, card outlines.
- **Gray 10** (`#f4f4f4`): Secondary surface background, card fills, alternating
  rows. `--cds-layer-01`.
- **Gray 10 Hover** (`#e8e8e8`): Hover state for Gray 10 surfaces.

### Interactive

- **Blue 60** (`#0f62fe`): Primary interactive — buttons, links, focus.
  `--cds-link-primary`, `--cds-button-primary`.
- **Blue 70** (`#0043ce`): Link hover state. `--cds-link-primary-hover`.
- **Blue 80** (`#002d9c`): Active/pressed state for blue elements.
- **Blue 10** (`#edf5ff`): Blue tint surface, selected row background.
- **Focus Blue** (`#0f62fe`): `--cds-focus` — 2px inset border on focused
  elements.
- **Focus Inset** (`#ffffff`): `--cds-focus-inset` — white inner ring for focus
  on dark backgrounds.

### Support & Status

- **Red 60** (`#da1e28`): Error, danger. `--cds-support-error`.
- **Green 50** (`#24a148`): Success. `--cds-support-success`.
- **Yellow 30** (`#f1c21b`): Warning. `--cds-support-warning`.
- **Blue 60** (`#0f62fe`): Informational. `--cds-support-info`.

### Dark Theme (Gray 100 Theme)

- **Background**: Gray 100 (`#161616`). `--cds-background`.
- **Layer 01**: Gray 90 (`#262626`). Card and container surfaces.
- **Layer 02**: Gray 80 (`#393939`). Elevated surfaces.
- **Text Primary**: Gray 10 (`#f4f4f4`). `--cds-text-primary`.
- **Text Secondary**: Gray 30 (`#c6c6c6`). `--cds-text-secondary`.
- **Border Subtle**: Gray 80 (`#393939`). `--cds-border-subtle`.
- **Interactive**: Blue 40 (`#78a9ff`). Links and interactive elements shift
  lighter for contrast.

## 3. Typography Rules

### Font Family

- **Primary**: `IBM Plex Sans`, with fallbacks:
  `Helvetica Neue, Arial, sans-serif`
- **Monospace**: `IBM Plex Mono`, with fallbacks: `Menlo, Courier, monospace`
- **Serif** (limited use): `IBM Plex Serif`, for editorial/expressive contexts
- **Icon Font**: `ibm_icons` — proprietary icon glyphs at 20px

### Hierarchy

| Role          | Font          | Size           | Weight         | Line Height | Letter Spacing | Notes                                     |
| ------------- | ------------- | -------------- | -------------- | ----------- | -------------- | ----------------------------------------- |
| Display 01    | IBM Plex Sans | 60px (3.75rem) | 300 (Light)    | 1.17 (70px) | 0              | Maximum impact, light weight for elegance |
| Display 02    | IBM Plex Sans | 48px (3.00rem) | 300 (Light)    | 1.17 (56px) | 0              | Secondary hero, responsive fallback       |
| Heading 01    | IBM Plex Sans | 42px (2.63rem) | 300 (Light)    | 1.19 (50px) | 0              | Expressive heading                        |
| Heading 02    | IBM Plex Sans | 32px (2.00rem) | 400 (Regular)  | 1.25 (40px) | 0              | Section headings                          |
| Heading 03    | IBM Plex Sans | 24px (1.50rem) | 400 (Regular)  | 1.33 (32px) | 0              | Sub-section titles                        |
| Heading 04    | IBM Plex Sans | 20px (1.25rem) | 600 (Semibold) | 1.40 (28px) | 0              | Card titles, feature headers              |
| Heading 05    | IBM Plex Sans | 20px (1.25rem) | 400 (Regular)  | 1.40 (28px) | 0              | Lighter card headings                     |
| Body Long 01  | IBM Plex Sans | 16px (1.00rem) | 400 (Regular)  | 1.50 (24px) | 0              | Standard reading text                     |
| Body Long 02  | IBM Plex Sans | 16px (1.00rem) | 600 (Semibold) | 1.50 (24px) | 0              | Emphasized body, labels                   |
| Body Short 01 | IBM Plex Sans | 14px (0.88rem) | 400 (Regular)  | 1.29 (18px) | 0.16px         | Compact body, captions                    |
| Body Short 02 | IBM Plex Sans | 14px (0.88rem) | 600 (Semibold) | 1.29 (18px) | 0.16px         | Bold captions, nav items                  |
| Caption 01    | IBM Plex Sans | 12px (0.75rem) | 400 (Regular)  | 1.33 (16px) | 0.32px         | Metadata, timestamps                      |
| Code 01       | IBM Plex Mono | 14px (0.88rem) | 400 (Regular)  | 1.43 (20px) | 0.16px         | Inline code, terminal                     |
| Code 02       | IBM Plex Mono | 16px (1.00rem) | 400 (Regular)  | 1.50 (24px) | 0              | Code blocks                               |
| Mono Display  | IBM Plex Mono | 42px (2.63rem) | 400 (Regular)  | 1.19 (50px) | 0              | Hero mono decorative                      |

### Principles

- **Light weight at display sizes**: Carbon's expressive type set uses weight
  300 (Light) at 42px+. This creates a distinctive tension — the content speaks
  with corporate authority while the letterforms whisper with typographic
  lightness.
- **Micro-tracking at small sizes**: 0.16px letter-spacing at 14px and 0.32px at
  12px. These seemingly negligible values are Carbon's secret weapon for
  readability at compact sizes — they open up the tight IBM Plex letterforms
  just enough.
- **Three functional weights**: 300 (display/expressive), 400 (body/reading),
  600 (emphasis/UI labels). Weight 700 is intentionally absent from the
  production type scale.
- **Productive vs. Expressive**: Productive sets use tighter line-heights (1.29)
  for dense UI. Expressive sets breathe more (1.40-1.50) for marketing and
  editorial content.

## 4. Component Stylings

### Buttons

**Primary Button (Blue)**

- Background: `#0f62fe` (Blue 60) → `--cds-button-primary`
- Text: `#ffffff` (White)
- Padding: 14px 63px 14px 15px (asymmetric — room for trailing icon)
- Border: 1px solid transparent
- Border-radius: 0px (sharp rectangle — the Carbon signature)
- Height: 48px (default), 40px (compact), 64px (expressive)
- Hover: `#0353e9` (Blue 60 Hover) → `--cds-button-primary-hover`
- Active: `#002d9c` (Blue 80) → `--cds-button-primary-active`
- Focus: `2px solid #0f62fe` inset + `1px solid #ffffff` inner

**Secondary Button (Gray)**

- Background: `#393939` (Gray 80)
- Text: `#ffffff`
- Hover: `#4c4c4c` (Gray 70)
- Active: `#6f6f6f` (Gray 60)
- Same padding/radius as primary

**Tertiary Button (Ghost Blue)**

- Background: transparent
- Text: `#0f62fe` (Blue 60)
- Border: 1px solid `#0f62fe`
- Hover: `#0353e9` text + Blue 10 background tint
- Border-radius: 0px

**Ghost Button**

- Background: transparent
- Text: `#0f62fe` (Blue 60)
- Padding: 14px 16px
- Border: none
- Hover: `#e8e8e8` background tint

**Danger Button**

- Background: `#da1e28` (Red 60)
- Text: `#ffffff`
- Hover: `#b81921` (Red 70)

### Cards & Containers

- Background: `#ffffff` on white theme, `#f4f4f4` (Gray 10) for elevated cards
- Border: none (flat design — no border or shadow on most cards)
- Border-radius: 0px (matching the rectangular button aesthetic)
- Hover: background shifts to `#e8e8e8` (Gray 10 Hover) for clickable cards
- Content padding: 16px
- Separation: background-color layering (white → gray 10 → white) rather than
  shadows

### Inputs & Forms

- Background: `#f4f4f4` (Gray 10) — `--cds-field`
- Text: `#161616` (Gray 100)
- Padding: 0px 16px (horizontal only)
- Height: 40px (default), 48px (large)
- Border: none on sides/top — `2px solid transparent` bottom
- Bottom-border active: `2px solid #161616` (Gray 100)
- Focus: `2px solid #0f62fe` (Blue 60) bottom-border — `--cds-focus`
- Error: `2px solid #da1e28` (Red 60) bottom-border
- Label: 12px IBM Plex Sans, 0.32px letter-spacing, Gray 70
- Helper text: 12px, Gray 60
- Placeholder: Gray 60 (`#6f6f6f`)
- Border-radius: 0px (top) — inputs are sharp-cornered

### Navigation

- Background: `#161616` (Gray 100) — full-width dark masthead
- Height: 48px
- Logo: IBM 8-bar logo, white on dark, left-aligned
- Links: 14px IBM Plex Sans, weight 400, `#c6c6c6` (Gray 30) default
- Link hover: `#ffffff` text
- Active link: `#ffffff` with bottom-border indicator
- Platform switcher: left-aligned horizontal tabs
- Search: icon-triggered slide-out search field
- Mobile: hamburger with left-sliding panel

### Links

- Default: `#0f62fe` (Blue 60) with no underline
- Hover: `#0043ce` (Blue 70) with underline
- Visited: remains Blue 60 (no visited state change)
- Inline links: underlined by default in body copy

### Distinctive Components

**Content Block (Hero/Feature)**

- Full-width alternating white/gray-10 background bands
- Headline left-aligned with 60px or 48px display type
- CTA as blue primary button with arrow icon
- Image/illustration right-aligned or below on mobile

**Tile (Clickable Card)**

- Background: `#f4f4f4` or `#ffffff`
- Full-width bottom-border or background-shift hover
- Arrow icon bottom-right on hover
- No shadow — flatness is the identity

**Tag / Label**

- Background: contextual color at 10% opacity (e.g., Blue 10, Red 10)
- Text: corresponding 60-grade color
- Padding: 4px 8px
- Border-radius: 24px (pill — exception to the 0px rule)
- Font: 12px weight 400

**Notification Banner**

- Full-width bar, typically Blue 60 or Gray 100 background
- White text, 14px
- Close/dismiss icon right-aligned

## 5. Layout Principles

### Spacing System

- Base unit: 8px (Carbon 2x grid)
- Component spacing scale: 2px, 4px, 8px, 12px, 16px, 24px, 32px, 40px, 48px
- Layout spacing scale: 16px, 24px, 32px, 48px, 64px, 80px, 96px, 160px
- Mini unit: 8px (smallest usable spacing)
- Padding within components: typically 16px
- Gap between cards/tiles: 1px (hairline) or 16px (standard)

### Grid & Container

- 16-column grid (Carbon's 2x grid system)
- Max content width: 1584px (max breakpoint)
- Column gutters: 32px (16px on mobile)
- Margin: 16px (mobile), 32px (tablet+)
- Content typically spans 8-12 columns for readable line lengths
- Full-bleed sections alternate with contained content

### Page Layout & Viewport Priority (Content-First / Viewport-First)

For utility and workbench web applications (such as Web Box), **content-first viewport priority overrides marketing hero patterns**:

1. **Core Principle (Content-First / Viewport-First)**
   - The primary goal of a tool-oriented web application is high-efficiency task execution. **Above-the-fold browser viewport space must be yielded to the core workspace and active content**, minimizing dead whitespace and unnecessary vertical scrolling.
2. **Prohibited Patterns (Anti-Patterns)**
   - **Never** place oversized page titles (e.g., large visual `h1`, Hero Banners, `text-2xl`/`text-3xl`+ display headings, or tall module/tool title blocks) at the top of any module or tool page.
   - **Never** keep multi-line tool descriptions, decorative subtitles, or excessive top `padding`/`margin` permanently stacked above the workspace.
3. **Recommended Alternatives**
   - **Page Identity**: Communicate the current module and tool consistently through the top global navigation bar active state, compact breadcrumb (`Breadcrumb`), sidebar active item, and browser tab `<title>`, plus an accessible `sr-only` `<h1>` / `aria-label` — never repeat a large visual heading inside the content canvas.
   - **Compact In-Tool Toolbar**: When a page needs a local heading, mode switch, filter, or primary actions, merge them into a **single-row Compact Toolbar** with disciplined height (recommended `≤ 40px–48px`) and body-aligned label typography (`14px–16px`).
   - **On-Demand Help Disclosure**: Fold tool usage guides, keyboard shortcuts, and feature descriptions into a `?` help icon button (Tooltip / Popover / Dialog) aligned to the right side of the toolbar so users inspect it on demand without consuming default viewport height.

### Modal & Dialog Layout Standards (Fixed Dimensions / Zero Layout Shift)

All complex dialogs—especially those containing **multiple tabs, view switches, multi-step flows, or rich previews**—must enforce constant outer geometry:

1. **Core Principle (Fixed Dimensions / Zero Layout Shift)**
   - While a multi-tab, multi-view, step-flow, or complex preview modal is open, its outer **width, height, and centered viewport position must remain strictly constant**. Switching views must never cause the dialog frame to resize, expand, collapse, or jump vertically/horizontally.
2. **Prohibited Patterns (Anti-Patterns)**
   - **Never** set only `max-height` without an explicit `height` on multi-tab or multi-view modals, allowing the outer frame to grow or shrink with tab content.
   - **Never** let scrollbars appearing or disappearing cause horizontal layout shift of modal content.
   - **Never** nest double scrollbars (an outer scrolling dialog wrapping another independently scrolling body container).
3. **Standard Implementation Constraints**
   - **Locked Outer Frame**: Declare explicit responsive viewport dimensions on desktop and mobile (e.g., desktop `width: min(768px–860px, 90vw); height: min(720px–760px, 80vh–84vh)` with `dvh` enhancement; mobile `width: 95vw; height: 88vh` + `88dvh` override).
   - **Flex Internal Scroll Skeleton**:
     - Outer dialog: `display: flex; flex-direction: column; overflow: hidden;`
     - Fixed chrome (header, sub-header/tab bar, and optional footer): `flex-shrink: 0;`
     - Scrollable body: `flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden;` so all height variance between views is absorbed internally.
   - **Anti-Jitter & Anti-Overflow**: Apply `scrollbar-gutter: stable` to the scroll container; constrain direct children with `min-width: 0; max-width: 100%`; reset body `scrollTop = 0` whenever the active tab or view changes.
4. **Exception Boundary**
   - Only lightweight confirmation dialogs (Alert / Confirm) or ultra-simple single-step input modals may use content-adaptive height. All other interactive or multi-view dialogs must obey this fixed-dimension standard.

### Tool Usage Guides & Help System Standards (Mandatory System Constraint)

Every implemented tool in Web Box must ship with a structured usage guide wired into the unified help architecture:

1. **Definition of Done (Mandatory Delivery Gate)**
   - **Every available tool** must include a structured usage guide entry and be wired into both the in-tool `?` quick-help trigger (`ToolHelpButton` / `ToolHelpModal`) and the global Help Center page (`/help` and `/help/:toolId`).
   - Any **new tool** or **major feature, workflow, or keyboard-shortcut change** to an existing tool must add or update its corresponding guide data in the same change; otherwise development is incomplete.
2. **Data-Driven Single Source of Truth**
   - **Never** hardcode multi-paragraph help copy or ad-hoc shortcut lists inside individual tool page JSX.
   - Maintain all tool guides centrally in the structured data module (`src/data/toolGuides/`), consumed jointly by the in-tool `?` help modal and the global Help Center page (supporting both `en` and `zh-CN` locales).
3. **Layout, Interaction & Truthfulness Redlines**
   - **Content-First (Zero Default Viewport Cost)**: Never keep multi-line usage instructions permanently stacked above a tool workspace. Tuck in-tool help behind the unified `?` icon button aligned to the right of the single-row compact toolbar.
   - **Zero Layout Shift**: The in-tool `?` help modal must obey the Fixed Dimensions + Flex internal scroll + `scrollbar-gutter: stable` modal standard (`dialog.modal-window.modal-window-fixed`); switching tools in the global Help Center must never cause horizontal layout shift or break the global Sticky Footer.
   - **Strict Truthfulness & Privacy Boundary**: Guide copy must match actual implemented code 100% (no fabricated features or shortcuts) and must explicitly document each tool's data storage and privacy boundaries (e.g., local-only execution, pure in-memory zero persistence vs. `localStorage` library storage, browser CORS limits).

### Whitespace Philosophy

- **Functional density**: Favor productive density over expansive whitespace.
  Keep top container spacing compact (`8px–16px`) so core workspaces (swatch
  walls, editors, cheat sheets, directories) appear immediately above the fold.
- **Background-color zoning**: Instead of massive padding between sections, use
  subtle surface layering to create visual separation with minimal vertical
  space.
- **Disciplined vertical rhythm**: Keep toolbar-to-content gaps at `12px–16px`
  and section transitions at `20px–32px`. Do not apply marketing hero spacing
  (`80px–96px`) to tool or module pages.

### Border Radius Scale

- **0px**: Primary buttons, inputs, tiles, cards — the dominant treatment.
  Carbon is fundamentally rectangular.
- **2px**: Occasionally on small interactive elements (tags)
- **24px**: Tags/labels (pill shape — the sole rounded exception)
- **50%**: Avatar circles, icon containers

## 6. Depth & Elevation

| Level          | Treatment                                       | Use                                 |
| -------------- | ----------------------------------------------- | ----------------------------------- |
| Flat (Level 0) | No shadow, `#ffffff` background                 | Default page surface                |
| Layer 01       | No shadow, `#f4f4f4` background                 | Cards, tiles, alternating sections  |
| Layer 02       | No shadow, `#e0e0e0` background                 | Elevated panels within Layer 01     |
| Raised         | `0 2px 6px rgba(0,0,0,0.3)`                     | Dropdowns, tooltips, overflow menus |
| Overlay        | `0 2px 6px rgba(0,0,0,0.3)` + dark scrim        | Modal dialogs, side panels          |
| Focus          | `2px solid #0f62fe` inset + `1px solid #ffffff` | Keyboard focus ring                 |
| Bottom-border  | `2px solid #161616` on bottom edge              | Active input, active tab indicator  |

**Shadow Philosophy**: Carbon is deliberately shadow-averse. IBM achieves depth
primarily through background-color layering — stacking surfaces of progressively
darker grays rather than adding box-shadows. This creates a flat, print-inspired
aesthetic where hierarchy is communicated through color value, not simulated
light. Shadows are reserved exclusively for floating elements (dropdowns,
tooltips, modals) where the element genuinely overlaps content. This restraint
gives the rare shadow meaningful impact — when something floats in Carbon, it
matters.

## 7. Do's and Don'ts

### Do

- Use IBM Plex Sans at weight 300 for display sizes (42px+) — the lightness is
  intentional
- Apply 0.16px letter-spacing on 14px body text and 0.32px on 12px captions
- Use 0px border-radius on buttons, inputs, cards, and tiles — rectangles are
  the system
- Reference `--cds-*` token names when implementing (e.g.,
  `--cds-button-primary`, `--cds-text-primary`)
- Use background-color layering (white → gray 10 → gray 20) for depth instead of
  shadows
- Use bottom-border (not box) for input field indicators
- Maintain the 48px default button height and asymmetric padding for icon
  accommodation
- Apply Blue 60 (`#0f62fe`) as the sole accent — one blue to rule them all
- Enforce Content-First / Viewport-First layout on all module and tool pages:
  identify pages via global nav, compact breadcrumbs, sidebar active state,
  browser title, and `sr-only` `<h1>`; merge local controls into a single-row
  compact toolbar (`≤ 40px–48px`, `14px–16px` text); tuck help/descriptions
  behind a `?` toolbar icon
- Lock outer width and height on all multi-tab, multi-view, step-flow, and
  preview modals using a Flex internal-scroll skeleton (`overflow: hidden`
  shell, `flex-shrink: 0` header/tabs/footer, `flex: 1; min-height: 0;
  overflow-y: auto; scrollbar-gutter: stable` body) and reset `scrollTop = 0`
  on tab/view switch
- Maintain a structured usage guide in `src/data/toolGuides/` for every
  implemented tool and wire it into both the toolbar `?` `ToolHelpButton` modal
  and the global `/help` Help Center (Definition of Done)

### Don't

- Don't place oversized visual `h1` headings, Hero Banners, or multi-line
  introductory blocks at the top of any module or tool page
- Don't waste above-the-fold height with oversized top padding/margin above the
  core workspace
- Don't rely solely on `max-height` on multi-tab/multi-view modals, allow
  scrollbar appearance to shift content horizontally, or nest double scrollbars
  inside modals
- Don't hardcode ad-hoc help JSX inside tool pages or ship a new tool / major
  feature change without updating its structured guide in `src/data/toolGuides/`
- Don't round button corners — 0px radius is the Carbon identity
- Don't use shadows on cards or tiles — flatness is the point
- Don't introduce additional accent colors — IBM's system is monochromatic +
  blue
- Don't use weight 700 (Bold) — the scale stops at 600 (Semibold)
- Don't add letter-spacing to display-size text — tracking is only for 14px and
  below
- Don't box inputs with full borders — Carbon inputs use bottom-border only
- Don't use gradient backgrounds — IBM's surfaces are flat, solid colors
- Don't deviate from the 8px spacing grid — every value should be divisible by 8
  (with 2px and 4px for micro-adjustments)

## 8. Responsive Behavior

### Breakpoints

| Name          | Width  | Key Changes                                  |
| ------------- | ------ | -------------------------------------------- |
| Small (sm)    | 320px  | Single column, hamburger nav, 16px margins   |
| Medium (md)   | 672px  | 2-column grids begin, expanded content       |
| Large (lg)    | 1056px | Full navigation visible, 3-4 column grids    |
| X-Large (xlg) | 1312px | Maximum content density, wide layouts        |
| Max           | 1584px | Maximum content width, centered with margins |

### Touch Targets

- Button height: 48px default, minimum 40px (compact)
- Navigation links: 48px row height for touch
- Input height: 40px default, 48px large
- Icon buttons: 48px square touch target
- Mobile menu items: full-width 48px rows

### Collapsing Strategy

- Hero: 60px display → 42px → 32px heading as viewport narrows
- Navigation: full horizontal masthead → hamburger with slide-out panel
- Grid: 4-column → 2-column → single column
- Tiles/cards: horizontal grid → vertical stack
- Images: maintain aspect ratio, max-width 100%
- Footer: multi-column link groups → stacked single column
- Section padding: 48px → 32px → 16px

### Image Behavior

- Responsive images with `max-width: 100%`
- Product illustrations scale proportionally
- Hero images may shift from side-by-side to stacked below
- Data visualizations maintain aspect ratio with horizontal scroll on mobile

## 9. Agent Prompt Guide

### Quick Color Reference

- Primary CTA: IBM Blue 60 (`#0f62fe`)
- Background: White (`#ffffff`)
- Heading text: Gray 100 (`#161616`)
- Body text: Gray 100 (`#161616`)
- Secondary text: Gray 70 (`#525252`)
- Surface/Card: Gray 10 (`#f4f4f4`)
- Border: Gray 30 (`#c6c6c6`)
- Link: Blue 60 (`#0f62fe`)
- Link hover: Blue 70 (`#0043ce`)
- Focus ring: Blue 60 (`#0f62fe`)
- Error: Red 60 (`#da1e28`)
- Success: Green 50 (`#24a148`)

### Example Component Prompts

- "Build a Content-First tool workspace: omit any visual Hero or large `h1`
  (keep an `sr-only` `<h1>` for semantics). Place mode tabs, filters, and
  primary actions in a single-row compact toolbar (`≤ 44px` height, `14px`
  labels) with a right-aligned `?` help popover button for usage notes and
  shortcuts, followed immediately (`12px–16px` gap) by the main content area."
- "Design a card tile: #f4f4f4 background, 0px border-radius, 16px padding.
  Title at 20px IBM Plex Sans weight 600, line-height 1.40, color #161616. Body
  at 14px weight 400, letter-spacing 0.16px, line-height 1.29, color #525252.
  Hover: background shifts to #e8e8e8."
- "Build a form field: #f4f4f4 background, 0px border-radius, 40px height, 16px
  horizontal padding. Label above at 12px weight 400, letter-spacing 0.32px,
  color #525252. Bottom-border: 2px solid transparent default, 2px solid #0f62fe
  on focus. Placeholder: #6f6f6f."
- "Create a dark navigation bar: #161616 background, 48px height. IBM logo white
  left-aligned. Links at 14px IBM Plex Sans weight 400, color #c6c6c6. Hover:
  #ffffff text. Active: #ffffff with 2px bottom border."
- "Build a tag component: Blue 10 (#edf5ff) background, Blue 60 (#0f62fe) text,
  4px 8px padding, 24px border-radius, 12px IBM Plex Sans weight 400."

### Iteration Guide

1. Always use 0px border-radius on buttons, inputs, and cards — this is
   non-negotiable in Carbon
2. Letter-spacing only at small sizes: 0.16px at 14px, 0.32px at 12px — never on
   display text
3. Three weights: 300 (display), 400 (body), 600 (emphasis) — no bold
4. Blue 60 is the only accent color — do not introduce secondary accent hues
5. Depth comes from background-color layering (white → #f4f4f4 → #e0e0e0), not
   shadows
6. Inputs have bottom-border only, never fully boxed
7. Use `--cds-` prefix for token naming to stay Carbon-compatible
8. Keep interactive controls within a disciplined `40px–48px` height and never
   add oversized visual page titles or hero headers above tool workspaces
9. Multi-tab, multi-view, step-flow, and preview modals must lock explicit
   viewport width/height with a single internal Flex scroll body,
   `scrollbar-gutter: stable`, `min-width: 0`/`max-width: 100%` guards, and
   `scrollTop = 0` reset on view switch
10. Every implemented tool must have a bilingual structured guide in
    `src/data/toolGuides/` wired into both the toolbar `?` `ToolHelpButton`
    modal and the global `/help` Help Center; update guides whenever adding a
    tool or changing core features/shortcuts
designkit·an open registry for DESIGN.md kits
