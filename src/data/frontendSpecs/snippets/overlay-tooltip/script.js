const pinnedTip = document.getElementById("ot-tip-top");
const items = Array.from(document.querySelectorAll(".ot-item"));

// 首次交互时解除初始演示常驻态，交由 hover / focus-within 自然控制
items.forEach((item) => {
  item.addEventListener("mouseenter", () =>
    pinnedTip.classList.remove("is-pinned"),
  );
  item.addEventListener("focusin", () =>
    pinnedTip.classList.remove("is-pinned"),
  );
});

// WCAG 1.4.13：按 Escape 立即隐藏当前提示气泡
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    pinnedTip.classList.remove("is-pinned");
    if (
      document.activeElement &&
      typeof document.activeElement.blur === "function"
    ) {
      document.activeElement.blur();
    }
  }
});
