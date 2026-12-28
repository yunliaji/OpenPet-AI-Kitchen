const button = document.querySelector("#autonomy-toggle");
const status = document.querySelector("#autonomy-status");
let runtime = null;

const labels = {
  stopped: "自主运行已停止",
  running: "自主运行已启动，等待下一次决策",
  thinking: "小机正在思考下一步",
  idle: "小机决定暂时不行动",
  acting: "小机已提交动作计划",
  error: "自主决策暂不可用",
  busy: "小机正在处理当前决策"
};

function render(state) {
  const key = typeof state === "string" ? state : state?.status;
  status.textContent = labels[key] ?? "自主运行状态未知";
  button.textContent = runtime?.status === "stopped" ? "启动自主运行" : "停止自主运行";
}

function connect(host = window.openPetKitchenHost) {
  const candidate = host?.autonomyRuntime;
  if (!candidate || typeof candidate.start !== "function" || typeof candidate.stop !== "function") {
    status.textContent = "未连接 OpenPet 自主决策服务；本地模拟不会冒充 AI";
    button.disabled = true;
    return;
  }
  runtime = candidate;
  button.disabled = false;
  render(runtime.status);
}

button.addEventListener("click", () => {
  if (!runtime) return;
  try {
    if (runtime.status === "stopped") runtime.start();
    else runtime.stop();
    render(runtime.status);
  } catch (error) {
    status.textContent = `自主运行错误：${error.message}`;
  }
});

window.addEventListener("openpet:kitchen-host-ready", event => connect(event.detail));
connect();
