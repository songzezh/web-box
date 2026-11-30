# Unified modal windows / 统一模态窗口

The live application uses native `dialog.showModal()`, not the unused root `@/components/ui/dialog.tsx` template. Resource Modal and CommandDetailsDialog share ModalWindowControls and modal.css. Keep their existing lifecycle and business API. Drawers and filter popovers are excluded.
当前应用使用原生 dialog；根目录 @ 下的模板未接入应用。资源与命令详情共用窗口装饰和 CSS，保留各自生命周期与业务接口，抽屉及筛选浮层不受影响。

`data-theme` remains the single theme authority, including system media updates. No conditional themed component trees are created. Container rounding is a task-specific exception to DESIGN.md; IBM Plex Sans, Carbon controls, blue focus and spacing remain unchanged.
根主题是唯一主题来源；不创建主题组件分支。窗口圆角为本任务要求的局部例外，内部控件、字体、焦点与间距继续遵循 Carbon。

Tokens in src/components/ui/modal.css: background #f3f4f6 / #000; foreground inherits --cds-text-primary (#161616 / #f4f4f4); muted #525252 / #a8a8a8; border transparent / white 8%; overlay black 35% / 65%; two-layer shadows 22%,12% / 60%,40%. Shared radius 10px, padding 24px (mobile 16px), section gap 16px, dots 12px with 8px gaps. Red #ef4444, green #22c55e; yellow #facc15 / #eab308. Resource width 720px and command width 960px preserve existing business proportions, constrained by the viewport.
变量集中维护；资源和命令保留现有业务宽度，受视口约束。标题固定，正文滚动，表单 footer 保留提交语义并粘性定位。无操作区的窗口不会新增 footer。

Adapted workflows / 覆盖范围: resource create/edit/details, font preview, AI prompt create/edit/details, tag/category/collection management, import/export, deletion confirmation, command details and examples. No separate AlertDialog or tools-settings modal exists in the active application.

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
