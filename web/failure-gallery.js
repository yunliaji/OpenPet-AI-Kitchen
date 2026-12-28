/**
 * Event-driven view for failed cooking experiments.
 * The canonical OpenPet coordinator must publish failed events and handle
 * choice requests; this view never decides on the pet's behalf.
 */
const root = document.querySelector("#failure-items");
const empty = document.querySelector("#failure-empty");
const labels = {
  pending: "等待小机决定",
  discarded: "已决定丢弃",
  kept_for_human: "已保留，等待人类确认",
  retry_planned: "决定重新制作"
};
const seen = new Map();

function render(item) {
  if (!item?.id || item.displayOnly !== true) return;
  const card = seen.get(item.id) ?? document.createElement("article");
  card.className = "failure-card";
  card.replaceChildren();
  const title = document.createElement("h3");
  title.textContent = item.title ?? "未命名失败实验";
  const status = document.createElement("span");
  status.className = "status";
  status.textContent = labels[item.resolution] ?? labels.pending;
  const details = document.createElement("p");
  const names = Array.isArray(item.ingredients)
    ? item.ingredients.map(entry => entry.name ?? entry.ingredientId ?? "未知材料").join("、")
    : "未提供材料记录";
  details.textContent = `实际使用材料：${names}。 ${item.notes ?? ""}`;
  card.append(title, status, details);

  if (!item.resolution) {
    const actions = [
      ["discard", "请求丢弃"],
      ["keep_for_human", "请求保留"],
      ["retry", "请求重新制作"]
    ];
    for (const [choice, text] of actions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.addEventListener("click", () => {
        card.querySelectorAll("button").forEach(node => { node.disabled = true; });
        status.textContent = "已提交请求，等待小机决策服务确认";
        window.dispatchEvent(new CustomEvent("openpet:kitchen-failure-choice", {
          detail: { artworkId: item.id, choice }
        }));
      });
      card.append(button);
    }
  } else if (item.resolution === "kept_for_human") {
    const warning = document.createElement("p");
    warning.textContent = "仅作为失败实验展示，不代表可食用或已通过安全检查。";
    card.append(warning);
  }
  if (!seen.has(item.id)) {
    seen.set(item.id, card);
    root.prepend(card);
  }
  empty.hidden = seen.size > 0;
}

window.addEventListener("openpet:kitchen-failure", event => {
  render(event.detail);
});
window.addEventListener("openpet:kitchen-failure-resolved", event => {
  render(event.detail);
});
