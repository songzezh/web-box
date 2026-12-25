const tocLinks = Array.from(document.querySelectorAll(".de-toc-link"));
const navLinks = Array.from(document.querySelectorAll(".de-nav-link"));
const copyBtn = document.getElementById("de-copy-btn");
const codeBlock = document.getElementById("de-code-block");

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

tocLinks.forEach((btn) => {
  btn.addEventListener("click", () => {
    tocLinks.forEach((b) => b.classList.toggle("is-active", b === btn));
    scrollToSection(btn.dataset.target);
  });
});

navLinks.forEach((link) => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    navLinks.forEach((l) => l.classList.toggle("is-active", l === link));
    scrollToSection(link.getAttribute("href").slice(1));
  });
});

copyBtn.addEventListener("click", async () => {
  const text = codeBlock.textContent || "";
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    }
    copyBtn.textContent = "已复制 ✓";
    setTimeout(() => {
      copyBtn.textContent = "复制代码";
    }, 1800);
  } catch {
    copyBtn.textContent = "请手动复制";
  }
});
