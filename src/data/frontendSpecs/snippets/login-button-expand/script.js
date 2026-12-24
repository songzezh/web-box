const trigger = document.getElementById("lbe-trigger");
const popover = document.getElementById("lbe-popover");
const cancelBtn = document.getElementById("lbe-cancel");
const form = document.getElementById("lbe-form");
const statusEl = document.getElementById("lbe-status");

function setExpanded(open) {
  popover.hidden = !open;
  trigger.setAttribute("aria-expanded", String(open));
  if (!open) trigger.focus();
}

trigger.addEventListener("click", (event) => {
  event.stopPropagation();
  setExpanded(popover.hidden);
});

cancelBtn.addEventListener("click", () => setExpanded(false));

document.addEventListener("click", (event) => {
  if (
    !popover.hidden &&
    !popover.contains(event.target) &&
    event.target !== trigger
  ) {
    setExpanded(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !popover.hidden) {
    setExpanded(false);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  trigger.textContent = "已登录 (user)";
  statusEl.textContent =
    "快捷登录成功，浮层已自动收起且未影响当前页面滚动位置。";
  setExpanded(false);
});
