const tabs = Array.from(document.querySelectorAll("#mno-bar .mno-tab"));
const viewEl = document.getElementById("mno-view");
const cardTitle = document.getElementById("mno-card-title");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => {
      if (item === tab) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    viewEl.textContent = tab.dataset.name;
    cardTitle.textContent = tab.dataset.name;
  });
});
