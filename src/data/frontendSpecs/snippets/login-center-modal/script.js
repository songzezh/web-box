const dialog = document.getElementById("lcm-dialog");
const openBtn = document.getElementById("lcm-open");
const closeBtn = document.getElementById("lcm-close");
const form = document.getElementById("lcm-form");
const passInput = document.getElementById("lcm-pass");
const passToggle = document.getElementById("lcm-pass-toggle");
const statusEl = document.getElementById("lcm-status");

let lastTrigger = null;

function openModal() {
  lastTrigger = document.activeElement;
  if (!dialog.open) dialog.showModal();
}

openBtn.addEventListener("click", openModal);
closeBtn.addEventListener("click", () => dialog.close("dismiss"));

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close("backdrop");
});

dialog.addEventListener("close", () => {
  if (dialog.returnValue === "signed-in") {
    statusEl.textContent =
      "已模拟登录成功（alex@example.com）。点击按钮可再次打开弹窗。";
  }
  if (lastTrigger && typeof lastTrigger.focus === "function") {
    lastTrigger.focus();
  }
});

passToggle.addEventListener("click", () => {
  const show = passInput.type === "password";
  passInput.type = show ? "text" : "password";
  passToggle.textContent = show ? "隐藏" : "显示";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  dialog.close("signed-in");
});

// 初始打开以便直接预览居中弹窗渲染效果
dialog.showModal();
