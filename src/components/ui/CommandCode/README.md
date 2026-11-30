# CommandCode

公共命令展示组件 / Shared command display. Import from `components/ui/CommandCode`.

```tsx
import { CommandCode } from "../../components/ui/CommandCode";

<CommandCode code="git status" />
<CommandCode code={'git add .\ngit commit -m "update"'} wrap size="sm" />
<CommandCode code="Get-ChildItem -Recurse" language="powershell" />
<CommandCode code="npm install" copyable={false} highlight={false} />
```

| Prop | Type | Default |
| --- | --- | --- |
| code | string (required / 必填) | — |
| language | string | bash |
| copyable | boolean | true |
| highlight | boolean | true |
| wrap | boolean | false |
| size | sm / md / lg | md |
| className | string | empty |
| onCopy | (code: string) => void | — |

Commands retain exact source text, including spaces and line endings. Copy callbacks run only after successful clipboard writes. Success lasts two seconds; failures remain visible until the next attempt. The copy button remains available on touch devices.
命令保留空白及换行原文；复制成功后才调用回调。成功状态两秒后恢复，失败信息保留至下次尝试；触屏始终可访问复制按钮。

Shiki lazily loads bash/shell, PowerShell and JSON grammars and both theme palettes. Unknown languages or loading failures render plain text. Tokens use React spans, never HTML injection.
Shiki 按需加载语法及明暗配色；未知语言或加载失败时回退纯文本，通过 React span 安全渲染。

Uses existing Carbon tokens and root `data-theme`, without theme detection. Text defaults to 16px (sm 14px, lg 18px), weight 400, line-height 1.5; long lines scroll horizontally or wrap when requested. Grid allocates a separate copy column; first-baseline alignment keeps the icon centered on the first line, including wrapped and scrolling commands. The flat 2px corners follow the restrained Carbon design.
复用 Carbon 变量与根主题；默认 16px 字体（sm 14px、lg 18px）、400 字重、1.5 行高，支持横向滚动及自动换行，Grid 独立分配复制列，并通过首行基线对齐图标，兼容多行、自动换行及横向滚动；无标题栏、边框或阴影。

Use for commands and shell examples in lists, cards and dialogs. Keep inline identifiers, program source and terminal output in their appropriate renderers.
适用于列表、卡片及模态框中的命令示例；行内标识、程序源码及终端输出保持各自语义。

Original design attribution retained in CommandCode.tsx: Uiverse.io / Yaya12085.

Manual layout checks / 手动布局验证：run `npm run dev`, open `/tests/fixtures/command-code-layout.html`. Includes the requested short, long and multiline samples, highlight/copy toggles, wrapping, theme and simulated clipboard results.
启动开发服务后打开上述页面，可验证短命令、长命令、多行、高亮、复制开关、换行、主题及模拟复制结果。

Copy failures use an accessible callout above the container until retry, without changing command/button geometry.
复制失败提示在容器上方展示并保持至重试，不改变命令及按钮布局。

`sm` and `md` share symmetric 8px vertical / 12px horizontal padding; command lists use `md` for readable text without extra spacing. `lg` retains 16px padding. Icons stay 16px across all sizes.
`sm` 与 `md` 共用上下 8px、左右 12px 的对称内边距；命令列表使用 `md`，提升字号而不增加留白。`lg` 保留 16px 内边距；图标均保持 16px。
