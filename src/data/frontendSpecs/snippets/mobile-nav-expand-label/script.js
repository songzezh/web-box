const tabs = Array.from(document.querySelectorAll("#mne-bar .mne-tab"));
const viewEl = document.getElementById("mne-view");
const cardTitle = document.getElementById("mne-card-title");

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
