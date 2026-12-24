const openBtn = document.getElementById("obs-open");
const closeBtn = document.getElementById("obs-close");
const backdrop = document.getElementById("obs-backdrop");
const statusEl = document.getElementById("obs-status");
const actions = Array.from(document.querySelectorAll(".obs-action"));

function setOpen(open) {
  backdrop.classList.toggle("is-open", open);
  backdrop.setAttribute("aria-hidden", String(!open));
  if (!open) openBtn.focus();
}

openBtn.addEventListener("click", () => setOpen(true));
closeBtn.addEventListener("click", () => setOpen(false));
backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) setOpen(false);
});

actions.forEach((btn) => {
  btn.addEventListener("click", () => {
    statusEl.textContent = `已选择底部弹层操作：${btn.dataset.choice}`;
    setOpen(false);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && backdrop.classList.contains("is-open")) {
    setOpen(false);
  }
});
