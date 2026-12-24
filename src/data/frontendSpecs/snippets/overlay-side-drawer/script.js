const openBtn = document.getElementById("osd-open");
const closeBtn = document.getElementById("osd-close");
const cancelBtn = document.getElementById("osd-cancel");
const saveBtn = document.getElementById("osd-save");
const backdrop = document.getElementById("osd-backdrop");

function setOpen(open) {
  backdrop.classList.toggle("is-open", open);
  backdrop.setAttribute("aria-hidden", String(!open));
  if (!open) openBtn.focus();
}

openBtn.addEventListener("click", () => setOpen(true));
closeBtn.addEventListener("click", () => setOpen(false));
cancelBtn.addEventListener("click", () => setOpen(false));
saveBtn.addEventListener("click", () => setOpen(false));

backdrop.addEventListener("click", (event) => {
  if (event.target === backdrop) setOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && backdrop.classList.contains("is-open")) {
    setOpen(false);
  }
});
