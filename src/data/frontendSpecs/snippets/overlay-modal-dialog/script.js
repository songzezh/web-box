const dialog = document.getElementById("omd-dialog");
const openBtn = document.getElementById("omd-open");
const cancelBtn = document.getElementById("omd-cancel");
const confirmBtn = document.getElementById("omd-confirm");
const statusEl = document.getElementById("omd-status");

let lastTrigger = null;

function openDialog() {
  lastTrigger = document.activeElement;
  if (!dialog.open) dialog.showModal();
}

openBtn.addEventListener("click", openDialog);
cancelBtn.addEventListener("click", () => dialog.close("cancel"));
confirmBtn.addEventListener("click", () => dialog.close("confirmed"));

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close("backdrop");
});

dialog.addEventListener("close", () => {
  statusEl.textContent =
    dialog.returnValue === "confirmed"
      ? "已确认删除分支（模拟动作）。点击按钮可再次打开模态弹窗。"
      : "已取消删除操作，焦点已归还触发按钮。";
  if (lastTrigger && typeof lastTrigger.focus === "function") {
    lastTrigger.focus();
  }
});

// 初始打开以便直接查看模态弹窗遮罩效果
dialog.showModal();
