const shell = document.getElementById("sd-shell");
const toggleNav = document.getElementById("sd-toggle-nav");
const mobileMenu = document.getElementById("sd-mobile-menu");
const searchInput = document.getElementById("sd-search");
const tbody = document.getElementById("sd-tbody");
const filters = Array.from(document.querySelectorAll(".sd-filter"));
const navItems = Array.from(document.querySelectorAll(".sd-nav-item"));
const dialog = document.getElementById("sd-dialog");
const openModalBtn = document.getElementById("sd-open-modal");
const closeModalBtn = document.getElementById("sd-close-modal");
const cancelModalBtn = document.getElementById("sd-cancel-modal");
const form = document.getElementById("sd-form");
const nameInput = document.getElementById("sd-input-name");
const regionInput = document.getElementById("sd-input-region");
const toastEl = document.getElementById("sd-toast");

const rows = [
  {
    name: "api-gateway-prod",
    region: "ap-east-1",
    status: "running",
    latency: "38.4 ms",
    err: "0.02%",
  },
  {
    name: "auth-token-worker",
    region: "us-west-2",
    status: "running",
    latency: "24.1 ms",
    err: "0.00%",
  },
  {
    name: "billing-webhook",
    region: "eu-central-1",
    status: "warning",
    latency: "148.6 ms",
    err: "1.42%",
  },
  {
    name: "cdn-image-resize",
    region: "ap-east-1",
    status: "running",
    latency: "51.0 ms",
    err: "0.05%",
  },
];

let activeFilter = "all";
let toastTimer = null;

function showToast(msg) {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.hidden = false;
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2400);
}

function renderTable() {
  const q = searchInput.value.trim().toLowerCase();
  const list = rows.filter((row) => {
    if (activeFilter !== "all" && row.status !== activeFilter) return false;
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) || row.region.toLowerCase().includes(q)
    );
  });

  tbody.innerHTML = list
    .map(
      (r) => `<tr>
      <td><strong>${r.name}</strong></td>
      <td>${r.region}</td>
      <td><span class="sd-status${r.status === "warning" ? " is-warning" : ""}">${r.status === "warning" ? "告警" : "运行中"}</span></td>
      <td class="is-num">${r.latency}</td>
      <td class="is-num">${r.err}</td>
    </tr>`,
    )
    .join("");
}

toggleNav.addEventListener("click", () => {
  if (window.innerWidth <= 640) shell.classList.remove("is-mobile-open");
  else shell.classList.toggle("is-collapsed");
});

mobileMenu.addEventListener("click", () => {
  shell.classList.toggle("is-mobile-open");
});

navItems.forEach((btn) => {
  btn.addEventListener("click", () => {
    navItems.forEach((n) => n.classList.toggle("is-active", n === btn));
    shell.classList.remove("is-mobile-open");
    showToast(`已切换模块：${btn.textContent}`);
  });
});

filters.forEach((btn) => {
  btn.addEventListener("click", () => {
    activeFilter = btn.dataset.status;
    filters.forEach((f) => f.classList.toggle("is-active", f === btn));
    renderTable();
  });
});

searchInput.addEventListener("input", renderTable);

openModalBtn.addEventListener("click", () => {
  nameInput.value = "";
  dialog.showModal();
});
closeModalBtn.addEventListener("click", () => dialog.close());
cancelModalBtn.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const serviceName = nameInput.value.trim();
  if (!serviceName) return;
  rows.unshift({
    name: serviceName,
    region: regionInput.value,
    status: "running",
    latency: "29.0 ms",
    err: "0.00%",
  });
  renderTable();
  dialog.close();
  showToast(`已创建部署任务：${serviceName}`);
});

renderTable();
