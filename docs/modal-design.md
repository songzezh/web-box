# Unified modal windows / 统一模态窗口

The live application uses native `dialog.showModal()`, not the unused root `@/components/ui/dialog.tsx` template. Resource Modal and CommandDetailsDialog share ModalWindowControls and modal.css. Keep their existing lifecycle and business API. Drawers and filter popovers are excluded.
当前应用使用原生 dialog；根目录 @ 下的模板未接入应用。资源与命令详情共用窗口装饰和 CSS，保留各自生命周期与业务接口，抽屉及筛选浮层不受影响。

`data-theme` remains the single theme authority, including system media updates. Visual roles now follow [the project design system](design-system.md). Existing `--cds-*` names are compatibility aliases to semantic roles.

Modal background uses `--color-surface`, text uses primary/secondary semantic roles, radius is 16px, and elevation uses the single `--shadow-floating` token. The overlay follows `--color-overlay`. Window traffic lights retain their recognizable semantic colors and original attribution. Padding remains 24px (mobile 16px), section gap 16px. Resource width 720px and command width 960px preserve existing proportions, constrained by the viewport. Headers, toolbars and footers use spacing instead of divider lines; body scrolling and sticky form actions remain intact.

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
