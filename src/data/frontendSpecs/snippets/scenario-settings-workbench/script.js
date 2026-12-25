(function () {
  const navItems = Array.from(document.querySelectorAll(".set-nav-item"));
  const form = document.getElementById("settingsForm");
  const densityGroup = document.getElementById("densityGroup");
  const segButtons = Array.from(document.querySelectorAll(".set-seg-btn"));
  const switches = Array.from(document.querySelectorAll(".set-switch"));
  const dirtyHint = document.getElementById("dirtyHint");
  const mobileSaveBadge = document.getElementById("mobileSaveBadge");
  const toastRegion = document.getElementById("setToastRegion");

  const deleteDialog = document.getElementById("deleteDialog");
  const openDeleteBtn = document.getElementById("openDeleteBtn");
  const closeDeleteBtn = document.getElementById("closeDeleteBtn");
  const cancelDeleteBtn = document.getElementById("cancelDeleteBtn");
  const confirmPhrase = document.getElementById("confirmPhrase");
  const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
  const deleteConfirmForm = document.getElementById("deleteConfirmForm");

  function showToast(msg) {
    const el = document.createElement("div");
    el.className = "set-toast";
    el.textContent = msg;
    toastRegion.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function markDirty() {
    dirtyHint.textContent = "存在未保存的表单修改";
    if (mobileSaveBadge) mobileSaveBadge.textContent = "待保存";
  }

  // Left nav smooth scroll
  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      navItems.forEach((item) => {
        const active = item === btn;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", String(active));
      });
      const target = document.getElementById("sec-" + btn.dataset.section);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });

  // Segmented control + arrow key navigation
  function selectDensity(targetBtn) {
    segButtons.forEach((btn) => {
      const active = btn === targetBtn;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-checked", String(active));
    });
    markDirty();
    showToast("界面密度已切换为：" + targetBtn.textContent);
  }

  segButtons.forEach((btn) => {
    btn.addEventListener("click", () => selectDensity(btn));
  });

  if (densityGroup) {
    densityGroup.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const idx = segButtons.findIndex((b) =>
        b.classList.contains("is-active"),
      );
      const next =
        e.key === "ArrowRight"
          ? (idx + 1) % segButtons.length
          : (idx - 1 + segButtons.length) % segButtons.length;
      segButtons[next].focus();
      selectDensity(segButtons[next]);
    });
  }

  // Switches
  switches.forEach((sw) => {
    sw.addEventListener("click", () => {
      const next = sw.getAttribute("aria-checked") !== "true";
      sw.setAttribute("aria-checked", String(next));
      sw.classList.toggle("is-on", next);
      markDirty();
      showToast(next ? "已开启偏好项" : "已关闭偏好项");
    });
  });

  form.addEventListener("input", markDirty);

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    dirtyHint.textContent = "刚刚已保存至当前会话";
    if (mobileSaveBadge) mobileSaveBadge.textContent = "已同步";
    showToast("设置已保存");
  });

  form.addEventListener("reset", () => {
    dirtyHint.textContent = "已还原默认表单值";
    if (mobileSaveBadge) mobileSaveBadge.textContent = "已同步";
    showToast("已还原修改");
  });

  // Danger dialog
  openDeleteBtn.addEventListener("click", () => {
    confirmPhrase.value = "";
    confirmDeleteBtn.disabled = true;
    deleteDialog.showModal();
    confirmPhrase.focus();
  });

  function closeDelete() {
    deleteDialog.close();
    openDeleteBtn.focus();
  }

  closeDeleteBtn.addEventListener("click", closeDelete);
  cancelDeleteBtn.addEventListener("click", closeDelete);

  confirmPhrase.addEventListener("input", () => {
    confirmDeleteBtn.disabled = confirmPhrase.value.trim() !== "DELETE";
  });

  deleteConfirmForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (confirmPhrase.value.trim() !== "DELETE") return;
    closeDelete();
    showToast("已触发删除演练（沙盒模式无真实数据丢失）");
  });
})();
