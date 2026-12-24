const stack = document.getElementById("tn-stack");
const triggers = Array.from(document.querySelectorAll(".tn-btn"));
let seq = 1;

function pushToast(message, kind = "info", duration = 2800) {
  // 限制队列上限为 3 条，防止通知刷屏遮挡工作区
  while (stack.children.length >= 3) {
    stack.firstElementChild.remove();
  }

  const toast = document.createElement("div");
  toast.className = "tn-toast";
  toast.dataset.kind = kind;
  toast.setAttribute("role", kind === "danger" ? "alert" : "status");
  toast.innerHTML = `<span>${message}</span><button type="button" class="tn-close" aria-label="关闭通知">✕</button>`;

  let remaining = duration;
  let startedAt = Date.now();
  let timer = null;

  const remove = () => {
    clearTimeout(timer);
    toast.remove();
  };

  const start = () => {
    startedAt = Date.now();
    timer = setTimeout(remove, remaining);
  };

  const pause = () => {
    clearTimeout(timer);
    remaining = Math.max(400, remaining - (Date.now() - startedAt));
  };

  toast.addEventListener("mouseenter", pause);
  toast.addEventListener("mouseleave", start);
  toast.querySelector(".tn-close").addEventListener("click", remove);

  stack.appendChild(toast);
  start();
}

triggers.forEach((btn) => {
  btn.addEventListener("click", () => {
    const kind = btn.dataset.kind;
    const msg =
      kind === "danger"
        ? `错误通知 #${seq++} · 请检查输入格式`
        : `操作成功 #${seq++} · 已复制规范代码`;
    pushToast(msg, kind);
  });
});
