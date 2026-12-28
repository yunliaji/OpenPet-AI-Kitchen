/**
 * Event-driven view for failed cooking experiments.
 * The pet's canonical decision service chooses the follow-up. The human
 * interface observes and displays the result; it does not choose for the pet.
 */
const root = document.querySelector("#failure-items");
const empty = document.querySelector("#failure-empty");
const labels = {
  pending: "等待小机自主判断",
  discarded: "小机决定丢弃",
  kept_for_human: "小机决定保留，等待人类确认",
  retry_planned: "小机决定重新制作"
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
    const waiting = document.createElement("p");
    waiting.className = "gallery-note";
    waiting.textContent = "后续由小机根据失败原因、已消耗材料、剩余库存和自己的当前目标作出决定。";
    card.append(waiting);
  } else if (item.resolution === "kept_for_human") {
    const warning = document.createElement("p");
    warning.textContent = "仅作为失败实验保留，不代表可食用或已通过安全检查。";
    card.append(warning);
  }

  if (!seen.has(item.id)) {
    seen.set(item.id, card);
    root.prepend(card);
  }
  empty.hidden = seen.size > 0;
}

window.addEventListener("openpet:kitchen-failure", event => render(event.detail));
window.addEventListener("openpet:kitchen-failure-resolved", event => render(event.detail));
window.addEventListener("openpet:kitchen-failure-decision-error", event => {
  const card = seen.get(event.detail?.artworkId);
  const status = card?.querySelector(".status");
  if (status) status.textContent = "决策服务暂不可用，小机尚未作出决定";
});
