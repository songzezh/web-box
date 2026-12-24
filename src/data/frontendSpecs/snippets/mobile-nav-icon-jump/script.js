const tabs = Array.from(document.querySelectorAll("#mnj-bar .mnj-tab"));
const viewEl = document.getElementById("mnj-view");
const cardTitle = document.getElementById("mnj-card-title");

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
