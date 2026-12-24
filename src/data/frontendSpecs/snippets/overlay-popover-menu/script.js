const trigger = document.getElementById("opm-trigger");
const menu = document.getElementById("opm-menu");
const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
const statusEl = document.getElementById("opm-status");

function setOpen(open, focusFirst = false) {
  menu.hidden = !open;
  trigger.setAttribute("aria-expanded", String(open));
  if (open && focusFirst && items[0]) {
    items[0].focus();
  } else if (!open) {
    trigger.focus();
  }
}

trigger.addEventListener("click", (event) => {
  event.stopPropagation();
  setOpen(menu.hidden, true);
});

items.forEach((item, index) => {
  item.addEventListener("click", () => {
    statusEl.textContent = `已执行菜单操作：${item.dataset.act}`;
    setOpen(false);
  });
  item.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      items[(index + 1) % items.length].focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      items[(index - 1 + items.length) % items.length].focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  });
});

document.addEventListener("click", (event) => {
  if (
    !menu.hidden &&
    !menu.contains(event.target) &&
    event.target !== trigger
  ) {
    setOpen(false);
  }
});
