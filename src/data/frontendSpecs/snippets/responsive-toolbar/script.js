const shell = document.getElementById("rt-shell");
const toolbar = document.getElementById("rt-toolbar");
const actions = Array.from(document.querySelectorAll("#rt-actions .rt-btn"));
const moreDetails = document.getElementById("rt-more");
const moreMenu = document.getElementById("rt-menu");
const slider = document.getElementById("rt-width-slider");
const output = document.getElementById("rt-width-output");
const statusEl = document.getElementById("rt-status");

function syncOverflow() {
  actions.forEach((btn) => {
    btn.hidden = false;
  });
  moreDetails.hidden = true;
  moreDetails.open = false;
  moreMenu.innerHTML = "";

  const available = toolbar.clientWidth;
  const moreReserve = 82;
  let used = 0;
  const overflowed = [];

  actions.forEach((btn, index) => {
    const btnWidth = btn.offsetWidth + (index > 0 ? 6 : 0);
    const limit =
      index === actions.length - 1 && overflowed.length === 0
        ? available
        : available - moreReserve;
    if (used + btnWidth <= limit || index === 0) {
      used += btnWidth;
    } else {
      btn.hidden = true;
      overflowed.push(btn);
    }
  });

  if (overflowed.length > 0) {
    moreDetails.hidden = false;
    overflowed.forEach((btn) => {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitem");
      item.textContent = btn.textContent;
      item.addEventListener("click", () => {
        statusEl.textContent = `已触发收纳操作：${btn.textContent}`;
        moreDetails.open = false;
      });
      moreMenu.appendChild(item);
    });
  }
}

actions.forEach((btn) => {
  btn.addEventListener("click", () => {
    statusEl.textContent = `已触发主栏操作：${btn.textContent}`;
  });
});

slider.addEventListener("input", () => {
  shell.style.width = `${slider.value}px`;
  output.textContent = `${slider.value}px`;
});

const observer = new ResizeObserver(() => syncOverflow());
observer.observe(toolbar);
syncOverflow();
