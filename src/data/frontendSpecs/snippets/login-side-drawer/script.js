const openBtn = document.getElementById("lsd-open");
const closeBtn = document.getElementById("lsd-close");
const backdrop = document.getElementById("lsd-backdrop");
const form = document.getElementById("lsd-form");
const statusEl = document.getElementById("lsd-status");
const oauthBtns = Array.from(document.querySelectorAll("[data-oauth]"));

function setDrawerOpen(open) {
  backdrop.classList.toggle("is-open", open);
  backdrop.setAttribute("aria-hidden", String(!open));
  if (!open) openBtn.focus();
}

openBtn.addEventListener("click", () => setDrawerOpen(true));
closeBtn.addEventListener("click", () => setDrawerOpen(false));
backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) setDrawerOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && backdrop.classList.contains("is-open")) {
    setDrawerOpen(false);
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  statusEl.textContent = "已通过侧边抽屉完成登录，当前页面状态已保留。";
  setDrawerOpen(false);
});

oauthBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    statusEl.textContent = `已触发 ${btn.dataset.oauth} 快捷登录。`;
    setDrawerOpen(false);
  });
});
