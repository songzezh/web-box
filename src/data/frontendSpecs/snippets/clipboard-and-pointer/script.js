const copyBtn = document.getElementById("cp-copy-btn");
const tokenEl = document.getElementById("cp-token");
const copyStatus = document.getElementById("cp-copy-status");
const stage = document.getElementById("cp-stage");
const handle = document.getElementById("cp-handle");

async function copySafe(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return "Clipboard API";
    } catch {
      // 回退到 textarea 方案
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  return ok ? "execCommand 降级" : "复制失败";
}

copyBtn.addEventListener("click", async () => {
  const mode = await copySafe(tokenEl.textContent || "");
  copyStatus.textContent = `已复制（${mode}）`;
});

let dragging = false;
let offsetX = 0;
let offsetY = 0;

handle.addEventListener("pointerdown", (event) => {
  dragging = true;
  handle.setPointerCapture(event.pointerId);
  const rect = handle.getBoundingClientRect();
  offsetX = event.clientX - rect.left;
  offsetY = event.clientY - rect.top;
});

handle.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const stageRect = stage.getBoundingClientRect();
  const maxX = Math.max(0, stageRect.width - handle.offsetWidth);
  const maxY = Math.max(0, stageRect.height - handle.offsetHeight);
  const nextX = Math.max(
    0,
    Math.min(maxX, event.clientX - stageRect.left - offsetX),
  );
  const nextY = Math.max(
    0,
    Math.min(maxY, event.clientY - stageRect.top - offsetY),
  );
  handle.style.left = `${Math.round(nextX)}px`;
  handle.style.top = `${Math.round(nextY)}px`;
  const pct = maxX > 0 ? Math.round((nextX / maxX) * 100) : 0;
  handle.setAttribute("aria-valuenow", String(pct));
});

const stopDrag = (event) => {
  if (!dragging) return;
  dragging = false;
  if (handle.hasPointerCapture(event.pointerId)) {
    handle.releasePointerCapture(event.pointerId);
  }
};

handle.addEventListener("pointerup", stopDrag);
handle.addEventListener("pointercancel", stopDrag);
