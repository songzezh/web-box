# Unified modal windows / 统一模态窗口

The live application uses native `dialog.showModal()`, not the unused root `@/components/ui/dialog.tsx` template. Resource Modal and CommandDetailsDialog share ModalWindowControls and modal.css. Keep their existing lifecycle and business API. Drawers and filter popovers are excluded.
当前应用使用原生 dialog；根目录 @ 下的模板未接入应用。资源与命令详情共用窗口装饰和 CSS，保留各自生命周期与业务接口，抽屉及筛选浮层不受影响。

`data-theme` remains the single theme authority, including system media updates. Visual roles now follow [the project design system](design-system.md). Existing `--cds-*` names are compatibility aliases to semantic roles.

Modal background uses `--color-surface`, text uses primary/secondary semantic roles, radius is 16px, and elevation uses the single `--shadow-floating` token. The overlay follows `--color-overlay`. Window traffic lights retain their recognizable semantic colors and original attribution. Padding remains 24px (mobile 16px), section gap 16px. Resource width 720px and command width 960px preserve existing proportions, constrained by the viewport. Headers, toolbars and footers use spacing instead of divider lines; body scrolling and sticky form actions remain intact.

Adapted workflows / 覆盖范围: resource create/edit/details, font preview, AI prompt create/edit/details, Design.md preview/edit, color palette detail tabs, tag/category/collection management, import/export, deletion confirmation, command details and examples. No separate AlertDialog or tools-settings modal exists in the active application.

## 尺寸恒定与防抖动规范（Zero Layout Shift）

1. **核心原则**：凡包含 Tab 切换、多视图切换（如预览/源文）、步骤流或复杂预览的模态框，在打开期间其外框宽度、高度与居中位置必须保持绝对稳定，严禁因内容高度变化导致弹窗缩放或跳动。
2. **禁止项**：禁止仅设 `max-height` 放任多视图弹窗自由伸缩；禁止滚动条显隐导致内容水平位移；禁止外层与内容区嵌套双滚动条。
3. **标准实现（复用 `Modal` 与 `modal.css`）**：
   - 固定外框尺寸：为 `Modal` 传入 `fixedHeight`（对应 `.modal-window-fixed`，桌面端锁定 `height: min(720px, 80vh / 80dvh)` 或按尺寸预设锁定，移动端锁定 `width: 95vw; height: 88vh / 88dvh`）。
   - 标准 Flex 内部滚动骨架：外框 `display: flex; flex-direction: column; overflow: hidden;`；页头、可选 `subHeader`（Tab 栏/子工具栏）与 `footer` 固定 `flex-shrink: 0;`；唯一滚动区 `.modal-window-body` 配置 `flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; scrollbar-gutter: stable;`，子项限制 `min-width: 0; max-width: 100%;`。
   - 切换重置：通过 `scrollResetKey` 在 Tab/视图/步骤切换时自动将滚动容器 `scrollTop` 重置为 `0`。
4. **适用边界**：仅轻量确认弹窗（删除确认等）或极简单步输入/导出弹窗允许高度随内容自适应。

## Original light reference (unchanged)

```html
<!-- From Uiverse.io by ozgeozkaraa01 --> 
<div class="w-72 h-80 mx-auto bg-gray-100 rounded-xl shadow-2xl">
  <div class="flex items-center p-3">
    <div class="px-1">
      <span class="w-4 h-4 rounded-full inline-block bg-red-500 cursor-pointer"></span>
    </div>
    <div class="px-1">
      <span class="w-4 h-4 rounded-full inline-block bg-yellow-400 cursor-pointer"></span>
    </div>
    <div class="px-1">
      <span class="w-4 h-4 rounded-full inline-block bg-green-500 cursor-pointer"></span>
    </div>
  </div>
</div>
```

## Original dark reference (unchanged)

```html
<!-- From Uiverse.io by Manish-Tamang --> 
<aside class="bg-black text-white p-6 rounded-lg w-full max-w-lg font-mono">
  <div class="flex justify-between items-center">
    <div class="flex space-x-2 text-red-500">
      <div class="w-3 h-3 rounded-full bg-red-500"></div>
      <div class="w-3 h-3 rounded-full bg-yellow-500"></div>
      <div class="w-3 h-3 rounded-full bg-green-500"></div>
    </div>
    <p class="text-sm">bash</p>
  </div>
  <div class="mt-4">
    <p class="text-green-400">$ npm install next</p>
    <p class="text-white">+ next@10.2.3</p>
    <p class="text-white">added 1 package, and audited 2 packages in 3s</p>
    <p class="text-green-400">$</p>
  </div>
</aside>
```
