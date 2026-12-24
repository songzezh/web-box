const tabs = Array.from(document.querySelectorAll("#mnf-bar .mnf-tab"));
const viewEl = document.getElementById("mnf-view");
const cardTitle = document.getElementById("mnf-card-title");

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
