(function () {
  const threads = [
    {
      id: "t1",
      title: "设计令牌评审",
      updated: "刚刚",
      messages: [
        {
          role: "user",
          text: "帮我检查一下移动端 375px 下侧边栏与消息流的滚动条会不会导致抖动？",
        },
        {
          role: "assistant",
          text: "建议在独立滚动的消息容器上显式声明 scrollbar-gutter: stable，并在窄屏下将侧边栏切换为固定定位抽屉，避免挤占正文宽度。",
          code: {
            lang: "css",
            content:
              ".ai-messages {\n  flex: 1;\n  overflow-y: auto;\n  scrollbar-gutter: stable;\n}",
          },
        },
      ],
    },
    {
      id: "t2",
      title: "IME 快捷键保护",
      updated: "10 分钟前",
      messages: [
        {
          role: "user",
          text: "中文输入法选词按 Enter 时怎么避免直接发送消息？",
        },
        {
          role: "assistant",
          text: "监听 keydown 时必须同时判断 e.isComposing || e.keyCode === 229，确保组合输入期间的回车只用于确认候选词。",
          code: {
            lang: "js",
            content:
              'if (e.isComposing || e.keyCode === 229) return;\nif (e.key === "Enter" && !e.shiftKey) {\n  e.preventDefault();\n  submitMessage();\n}',
          },
        },
      ],
    },
  ];

  let activeId = "t1";
  let isComposing = false;
  let replyTimer = null;

  const threadList = document.getElementById("threadList");
  const activeThreadTitle = document.getElementById("activeThreadTitle");
  const messageStream = document.getElementById("messageStream");
  const composerInput = document.getElementById("composerInput");
  const sendBtn = document.getElementById("sendBtn");
  const newChatBtn = document.getElementById("newChatBtn");
  const imeHint = document.getElementById("imeHint");
  const aiSidebar = document.getElementById("aiSidebar");
  const aiBackdrop = document.getElementById("aiBackdrop");
  const aiMenuBtn = document.getElementById("aiMenuBtn");
  const aiToast = document.getElementById("aiToast");

  function showToast(msg) {
    aiToast.textContent = msg;
    aiToast.hidden = false;
    clearTimeout(aiToast._t);
    aiToast._t = setTimeout(() => {
      aiToast.hidden = true;
    }, 2200);
  }

  function closeDrawer() {
    aiSidebar.classList.remove("is-open");
    aiBackdrop.hidden = true;
  }

  aiMenuBtn.addEventListener("click", () => {
    const open = !aiSidebar.classList.contains("is-open");
    aiSidebar.classList.toggle("is-open", open);
    aiBackdrop.hidden = !open;
  });

  aiBackdrop.addEventListener("click", closeDrawer);

  function getActiveThread() {
    return threads.find((t) => t.id === activeId) || threads[0];
  }

  function renderThreads() {
    threadList.innerHTML = threads
      .map(
        (t) => `
      <button type="button" class="ai-thread-btn ${t.id === activeId ? "is-active" : ""}" role="option" aria-selected="${t.id === activeId}" data-id="${t.id}">
        <span class="ai-thread-btn-title">${t.title}</span>
        <span class="ai-thread-btn-meta">${t.messages.length} 条消息 · ${t.updated}</span>
      </button>
    `,
      )
      .join("");

    threadList.querySelectorAll(".ai-thread-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeId = btn.dataset.id;
        renderThreads();
        renderMessages();
        closeDrawer();
      });
    });
  }

  function renderMessages() {
    const thread = getActiveThread();
    activeThreadTitle.textContent = thread.title;
    messageStream.innerHTML = "";

    thread.messages.forEach((m) => {
      const wrap = document.createElement("div");
      wrap.className =
        "ai-msg " + (m.role === "user" ? "is-user" : "is-assistant");

      const role = document.createElement("span");
      role.className = "ai-role";
      role.textContent = m.role === "user" ? "你" : "AI 助手";
      wrap.appendChild(role);

      const bubble = document.createElement("div");
      bubble.className = "ai-bubble";
      bubble.textContent = m.text;
      wrap.appendChild(bubble);

      if (m.code) {
        const card = document.createElement("div");
        card.className = "ai-code-card";

        const head = document.createElement("div");
        head.className = "ai-code-head";
        const lang = document.createElement("span");
        lang.textContent = m.code.lang;
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "ai-copy-btn";
        copyBtn.textContent = "复制代码";
        copyBtn.addEventListener("click", () => {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(m.code.content).catch(() => {});
          }
          showToast("代码片段已复制");
        });
        head.appendChild(lang);
        head.appendChild(copyBtn);

        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = m.code.content;
        pre.appendChild(code);

        card.appendChild(head);
        card.appendChild(pre);
        wrap.appendChild(card);
      }

      messageStream.appendChild(wrap);
    });

    messageStream.scrollTop = messageStream.scrollHeight;
  }

  function sendMessage() {
    const text = composerInput.value.trim();
    if (!text) return;

    const thread = getActiveThread();
    thread.messages.push({ role: "user", text });
    thread.updated = "刚刚";
    composerInput.value = "";
    renderThreads();
    renderMessages();

    // Simulated streaming/async reply
    const replyMsg = { role: "assistant", text: "" };
    thread.messages.push(replyMsg);
    renderMessages();

    const fullReply =
      "已收到：「" +
      text +
      "」。当前会话已启用独立滚动与 IME 组合态保护，你可以切换顶部主题或视口宽度实时验证气泡对比度与留白节奏。";
    let cursor = 0;
    clearInterval(replyTimer);
    replyTimer = setInterval(() => {
      cursor += 4;
      replyMsg.text = fullReply.slice(0, cursor);
      const lastBubble = messageStream.querySelector(
        ".ai-msg:last-child .ai-bubble",
      );
      if (lastBubble) lastBubble.textContent = replyMsg.text;
      messageStream.scrollTop = messageStream.scrollHeight;
      if (cursor >= fullReply.length) {
        clearInterval(replyTimer);
        renderThreads();
      }
    }, 35);
  }

  composerInput.addEventListener("compositionstart", () => {
    isComposing = true;
    imeHint.textContent = "输入法拼写中（Enter 不会误发送）";
  });

  composerInput.addEventListener("compositionend", () => {
    isComposing = false;
    imeHint.textContent = "Enter 发送 · Shift+Enter 换行";
  });

  composerInput.addEventListener("keydown", (e) => {
    if (isComposing || e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  sendBtn.addEventListener("click", sendMessage);

  newChatBtn.addEventListener("click", () => {
    const id = "t" + Date.now();
    threads.unshift({
      id,
      title: "新对话 #" + (threads.length + 1),
      updated: "刚刚",
      messages: [
        {
          role: "assistant",
          text: "你好！这是一个全新的会话，请尝试发送消息或切换主题预览整页换肤效果。",
        },
      ],
    });
    activeId = id;
    renderThreads();
    renderMessages();
    closeDrawer();
    composerInput.focus();
  });

  renderThreads();
  renderMessages();
})();
