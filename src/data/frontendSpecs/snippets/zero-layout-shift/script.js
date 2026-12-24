const viewport = document.getElementById("zls-viewport");
const content = document.getElementById("zls-content");
const gutterToggle = document.getElementById("zls-gutter-toggle");
const tabs = Array.from(document.querySelectorAll(".zls-tab"));

function renderRows(count) {
  content.innerHTML = Array.from({ length: count }, (_, idx) => {
    const n = String(idx + 1).padStart(2, "0");
    return `<div class="zls-row"><span>列表项 #${n} · 观察右侧边缘是否发生位移</span><span class="zls-badge">0px shift</span></div>`;
  }).join("");
  viewport.scrollTop = 0;
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) =>
      item.setAttribute("aria-selected", String(item === tab)),
    );
    renderRows(tab.dataset.mode === "long" ? 10 : 2);
  });
});

gutterToggle.addEventListener("change", () => {
  viewport.classList.toggle("is-stable", gutterToggle.checked);
});

renderRows(2);
