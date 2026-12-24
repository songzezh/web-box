const openBtn = document.getElementById("ofm-open");
const closeBtn = document.getElementById("ofm-close");
const mask = document.getElementById("ofm-mask");
const input = document.getElementById("ofm-input");
const statusEl = document.getElementById("ofm-status");
const chips = Array.from(document.querySelectorAll(".ofm-chip"));

function setOpen(open) {
  mask.classList.toggle("is-open", open);
  if (open) {
    input.focus();
  } else {
    openBtn.focus();
  }
}

openBtn.addEventListener("click", () => setOpen(true));
closeBtn.addEventListener("click", () => setOpen(false));

chips.forEach((chip) => {
  chip.addEventListener("click", () => {
    statusEl.textContent = `已执行全屏命令：${chip.dataset.cmd}`;
    setOpen(false);
  });
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mask.classList.contains("is-open")) {
    setOpen(false);
  }
});
