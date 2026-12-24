const group = document.getElementById("sc-group");
const indicator = document.getElementById("sc-indicator");
const items = Array.from(group.querySelectorAll('[role="radio"]'));
const statusEl = document.getElementById("sc-status");

function syncIndicator(activeEl) {
  indicator.style.width = `${activeEl.offsetWidth}px`;
  indicator.style.transform = `translateX(${activeEl.offsetLeft - 3}px)`;
}

function selectIndex(index, shouldFocus = false) {
  const safeIndex = (index + items.length) % items.length;
  items.forEach((item, i) => {
    const active = i === safeIndex;
    item.setAttribute("aria-checked", String(active));
    item.tabIndex = active ? 0 : -1;
    if (active) {
      syncIndicator(item);
      statusEl.textContent = `当前选中：${item.dataset.label}（value="${item.dataset.value}"）`;
      if (shouldFocus) item.focus();
    }
  });
}

items.forEach((item, index) => {
  item.addEventListener("click", () => selectIndex(index, false));
  item.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      selectIndex(index + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      selectIndex(index - 1, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectIndex(0, true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectIndex(items.length - 1, true);
    }
  });
});

window.addEventListener("resize", () => {
  const active =
    items.find((i) => i.getAttribute("aria-checked") === "true") || items[0];
  syncIndicator(active);
});

syncIndicator(items[0]);
