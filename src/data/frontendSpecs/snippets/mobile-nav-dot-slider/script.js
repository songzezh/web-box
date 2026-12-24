const bar = document.getElementById("mnd-bar");
const dot = document.getElementById("mnd-dot");
const tabs = Array.from(bar.querySelectorAll(".mnd-tab"));
const viewEl = document.getElementById("mnd-view");
const cardTitle = document.getElementById("mnd-card-title");

function syncDot(activeTab) {
  const centerX = activeTab.offsetLeft + activeTab.offsetWidth / 2 - 2.5;
  dot.style.transform = `translateX(${centerX}px)`;
}

function selectTab(target) {
  tabs.forEach((tab) => {
    if (tab === target) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  viewEl.textContent = target.dataset.name;
  cardTitle.textContent = target.dataset.name;
  syncDot(target);
}

tabs.forEach((tab) => tab.addEventListener("click", () => selectTab(tab)));
window.addEventListener("resize", () => {
  const current =
    tabs.find((t) => t.getAttribute("aria-current") === "page") || tabs[0];
  syncDot(current);
});

syncDot(tabs[0]);
