const dialog = document.getElementById("nd-dialog");
const openBtn = document.getElementById("nd-open");
const closeX = document.getElementById("nd-close-x");
const cancelBtn = document.getElementById("nd-cancel");
const confirmBtn = document.getElementById("nd-confirm");
const bodyEl = document.getElementById("nd-body");
const statusEl = document.getElementById("nd-status");
const tabs = Array.from(dialog.querySelectorAll(".nd-tab"));
const panels = Array.from(bodyEl.querySelectorAll("[data-content]"));

let lastTrigger = null;

function openDialog() {
  lastTrigger = document.activeElement;
  dialog.showModal();
}

function closeDialog(reason) {
  dialog.close(reason);
}

openBtn.addEventListener("click", openDialog);
closeX.addEventListener("click", () => closeDialog("dismiss"));
cancelBtn.addEventListener("click", () => closeDialog("cancel"));
confirmBtn.addEventListener("click", () => closeDialog("confirm"));

// 点击遮罩关闭（判断点击目标本身是否为 dialog 外壳）
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) {
    closeDialog("backdrop");
  }
});

dialog.addEventListener("close", () => {
  statusEl.textContent = `弹窗已关闭（returnValue: ${dialog.returnValue || "escape"}），焦点已返回触发按钮。`;
  if (lastTrigger && typeof lastTrigger.focus === "function") {
    lastTrigger.focus();
  }
});

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const target = tab.dataset.panel;
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    panels.forEach((p) => {
      p.hidden = p.dataset.content !== target;
    });
    bodyEl.scrollTop = 0;
  });
});
