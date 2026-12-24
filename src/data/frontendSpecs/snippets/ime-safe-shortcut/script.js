const input = document.getElementById("ime-input");
const stateBadge = document.getElementById("ime-state");
const countEl = document.getElementById("ime-count");
const logEl = document.getElementById("ime-log");

let composing = false;
let submitCount = 0;

function appendLog(text) {
  const li = document.createElement("li");
  li.textContent = text;
  logEl.prepend(li);
  while (logEl.children.length > 6) {
    logEl.lastElementChild.remove();
  }
}

function isImeComposing(event) {
  // 兼容 Safari/旧版浏览器：同时检查 event.isComposing、本地标志与 keyCode === 229
  return Boolean(event.isComposing || composing || event.keyCode === 229);
}

input.addEventListener("compositionstart", () => {
  composing = true;
  stateBadge.textContent = "isComposing: true";
  stateBadge.classList.add("is-active");
});

input.addEventListener("compositionend", () => {
  composing = false;
  stateBadge.textContent = "isComposing: false";
  stateBadge.classList.remove("is-active");
});

input.addEventListener("keydown", (event) => {
  if (isImeComposing(event)) {
    appendLog(`[拦截] 输入法组合中忽略按键: ${event.key}`);
    return;
  }

  if (event.key === "Enter" && input.value.trim()) {
    event.preventDefault();
    submitCount += 1;
    countEl.textContent = `已提交：${submitCount} 次`;
    appendLog(`[提交] "${input.value.trim()}"`);
    input.value = "";
  } else if (event.key === "Escape") {
    event.preventDefault();
    input.value = "";
    appendLog("[清空] 按 Escape 清空输入框");
  }
});
