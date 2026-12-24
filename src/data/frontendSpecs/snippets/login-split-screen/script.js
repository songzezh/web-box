const form = document.getElementById("lss-form");
const ssoBtn = document.getElementById("lss-sso");
const statusEl = document.getElementById("lss-status");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  statusEl.textContent = "验证通过，正在进入 Studio Cloud 工作台…";
});

ssoBtn.addEventListener("click", () => {
  statusEl.textContent = "已发起企业 SSO 单点登录跳转。";
});
