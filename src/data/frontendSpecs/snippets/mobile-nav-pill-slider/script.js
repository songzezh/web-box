const bar = document.getElementById("mnp-bar");
const pill = document.getElementById("mnp-pill");
const tabs = Array.from(bar.querySelectorAll(".mnp-tab"));
const viewEl = document.getElementById("mnp-view");
const cardTitle = document.getElementById("mnp-card-title");

function syncPill(activeTab) {
  pill.style.width = `${activeTab.offsetWidth}px`;
  pill.style.transform = `translateX(${activeTab.offsetLeft - 6}px)`;
}

function selectTab(target) {
  tabs.forEach((tab) => {
    if (tab === target) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  viewEl.textContent = target.dataset.name;
  cardTitle.textContent = target.dataset.name;
  syncPill(target);
}

tabs.forEach((tab) => tab.addEventListener("click", () => selectTab(tab)));
window.addEventListener("resize", () => {
  const current =
    tabs.find((t) => t.getAttribute("aria-current") === "page") || tabs[0];
  syncPill(current);
});

syncPill(tabs[0]);
