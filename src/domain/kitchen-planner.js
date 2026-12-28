import { createRecipe } from "./model.js";

/**
 * Validates candidate recipes against the kitchen's real resources.
 * This is a domain planner, not a second AI or a source of ingredients.
 */
export class KitchenPlanner {
  plan({
    recipes,
    inventory,
    availableTools = [],
    availableAppliances = [],
    kitchenWorld,
    navigator,
    characterCell,
    workstationCells = {},
    preferredRecipeId = null
  }) {
    if (!Array.isArray(recipes)) throw new TypeError("recipes must be an array");
    if (!inventory || typeof inventory.list !== "function") {
      throw new TypeError("inventory must provide list()");
    }
    if (!kitchenWorld || typeof kitchenWorld.getObject !== "function") {
      throw new TypeError("kitchenWorld must provide getObject()");
    }
    if (!navigator || typeof navigator.createRoute !== "function") {
      throw new TypeError("navigator must provide createRoute()");
    }
    if (!characterCell || !Number.isInteger(characterCell.x) || !Number.isInteger(characterCell.y)) {
      throw new TypeError("characterCell must contain integer grid coordinates");
    }

    const tools = new Set(availableTools);
    const appliances = new Set(availableAppliances);
    const stock = new Map(inventory.list().map(item => [item.id, item]));
    const candidates = recipes.map(definition => this.#evaluate({
      definition, stock, tools, appliances, kitchenWorld, navigator,
      characterCell, workstationCells, preferredRecipeId
    }));

    candidates.sort((a, b) =>
      Number(b.feasible) - Number(a.feasible) ||
      b.score - a.score ||
      a.recipeId.localeCompare(b.recipeId)
    );

    const selected = candidates.find(candidate => candidate.feasible);
    if (!selected) {
      return {
        status: "no_feasible_recipe",
        plan: null,
        candidates: candidates.map(({ routes, ...candidate }) => candidate)
      };
    }

    return {
      status: "planned",
      plan: {
        recipe: structuredClone(selected.recipe),
        score: selected.score,
        reason: selected.reason,
        steps: structuredClone(selected.routes)
      },
      candidates: candidates.map(({ routes, ...candidate }) => candidate)
    };
  }

  #evaluate({ definition, stock, tools, appliances, kitchenWorld, navigator,
    characterCell, workstationCells, preferredRecipeId }) {
    let recipe;
    try {
      recipe = createRecipe(definition);
    } catch (error) {
      return this.#rejected(definition?.id ?? "unknown", error.message);
    }

    const reasons = [];
    if (recipe.discoveryStatus === "locked") reasons.push("菜谱尚未解锁");

    for (const requirement of recipe.ingredients) {
      const item = stock.get(requirement.ingredientId);
      if (!item || item.quantity < requirement.quantity) {
        reasons.push(`缺少食材：${requirement.ingredientId}（需要 ${requirement.quantity}）`);
      }
    }
    for (const tool of recipe.tools) {
      if (!tools.has(tool)) reasons.push(`缺少工具：${tool}`);
    }
    for (const appliance of recipe.appliances) {
      if (!appliances.has(appliance)) reasons.push(`缺少设备：${appliance}`);
    }

    let position = { ...characterCell };
    let routeCost = 0;
    const routes = [];
    for (let index = 0; index < recipe.steps.length; index += 1) {
      const step = recipe.steps[index];
      for (const tool of step.tools ?? []) {
        if (!tools.has(tool)) reasons.push(`第 ${index + 1} 步缺少工具：${tool}`);
      }
      for (const appliance of step.appliances ?? []) {
        if (!appliances.has(appliance)) reasons.push(`第 ${index + 1} 步缺少设备：${appliance}`);
      }
      if (!step.workstationId) {
        routes.push({ index, action: step.action, workstationId: null, path: [] });
        continue;
      }

      const station = kitchenWorld.getObject(step.workstationId);
      if (!station) {
        reasons.push(`找不到工作台：${step.workstationId}`);
        continue;
      }
      if (!station.available) {
        reasons.push(`工作台不可用：${step.workstationId}`);
        continue;
      }
      const cell = workstationCells[step.workstationId];
      if (!cell || !Number.isInteger(cell.x) || !Number.isInteger(cell.y)) {
        reasons.push(`缺少工作台寻路位置：${step.workstationId}`);
        continue;
      }
      const route = navigator.createRoute(position, cell);
      if (route.status !== "found" && route.status !== "already_there") {
        reasons.push(`无法到达工作台：${step.workstationId}（${route.status}）`);
        continue;
      }
      const path = route.path.map(point => ({ ...point }));
      routeCost += path.length;
      routes.push({ index, action: step.action, workstationId: step.workstationId, path });
      position = { ...cell };
    }

    const feasible = reasons.length === 0;
    const priority = Number.isFinite(definition.priority) ? definition.priority : 0;
    const preferredBonus = definition.id === preferredRecipeId ? 100 : 0;
    const score = feasible ? priority + preferredBonus - routeCost : Number.NEGATIVE_INFINITY;
    return {
      recipeId: recipe.id,
      recipe: structuredClone(recipe),
      feasible,
      score,
      reason: feasible ? "库存、工具、设备和工作台路线均满足要求" : reasons.join("；"),
      reasons,
      routes
    };
  }

  #rejected(recipeId, reason) {
    return {
      recipeId,
      recipe: null,
      feasible: false,
      score: Number.NEGATIVE_INFINITY,
      reason,
      reasons: [reason],
      routes: []
    };
  }
}
