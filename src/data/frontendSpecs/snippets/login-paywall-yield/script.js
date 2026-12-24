const root = document.getElementById("lpy-root");
const form = document.getElementById("lpy-form");
const content = document.getElementById("lpy-content");
const relockBtn = document.getElementById("lpy-relock");

function setUnlocked(unlocked) {
  root.classList.toggle("is-unlocked", unlocked);
  content.setAttribute("aria-hidden", String(!unlocked));
  relockBtn.hidden = !unlocked;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  setUnlocked(true);
});

relockBtn.addEventListener("click", () => setUnlocked(false));
