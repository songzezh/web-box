const enterBtn = document.getElementById("ft-enter");
const exitBtn = document.getElementById("ft-exit");
const box = document.getElementById("ft-box");
const statusEl = document.getElementById("ft-status");

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

let previousFocus = null;

function getFocusable(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null,
  );
}

function handleTrapKeydown(event) {
  if (event.key === "Escape") {
    event.preventDefault();
    deactivateTrap();
    return;
  }
  if (event.key !== "Tab") return;

  const focusables = getFocusable(box);
  if (focusables.length === 0) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function activateTrap() {
  previousFocus = document.activeElement;
  box.hidden = false;
  box.addEventListener("keydown", handleTrapKeydown);
  const first = getFocusable(box)[0];
  if (first) first.focus();
  statusEl.textContent = "状态：已锁定（Tab 仅在容器内循环）";
}

function deactivateTrap() {
  box.removeEventListener("keydown", handleTrapKeydown);
  box.hidden = true;
  statusEl.textContent = "状态：已释放并恢复触发源焦点";
  if (previousFocus && typeof previousFocus.focus === "function") {
    previousFocus.focus();
  }
}

enterBtn.addEventListener("click", activateTrap);
exitBtn.addEventListener("click", deactivateTrap);
