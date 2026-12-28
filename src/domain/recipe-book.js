/**
 * Records both guided recipes and freeform cooking experiments.
 * Failed attempts become display-only kitchen art, never executable recipes.
 */
export class RecipeBook {
  #recipes = new Map();
  #attempts = [];
  #artworks = [];

  constructor({ recipes = [] } = {}) {
    for (const recipe of recipes) this.register(recipe);
  }

  register(recipe) {
    if (!recipe || typeof recipe.id !== "string" || !recipe.id.trim() ||
        typeof recipe.name !== "string" || !Array.isArray(recipe.ingredients) ||
        !Array.isArray(recipe.steps) || recipe.steps.length === 0) {
      throw new TypeError("recipe requires id, name, ingredients and steps");
    }
    const existing = this.#recipes.get(recipe.id);
    const entry = structuredClone({
      ...recipe,
      type: recipe.type ?? "discovered",
      discoveryStatus: recipe.discoveryStatus ?? (recipe.type === "fixed" ? "unlocked" : "locked")
    });
    if (existing?.discoveryStatus === "unlocked") entry.discoveryStatus = "unlocked";
    this.#recipes.set(entry.id, entry);
    return structuredClone(entry);
  }

  get recipes() {
    return [...this.#recipes.values()].map(recipe => structuredClone(recipe));
  }

  get attempts() {
    return structuredClone(this.#attempts);
  }

  get artworks() {
    return structuredClone(this.#artworks);
  }

  recordAttempt({ id, name, mode, ingredients, steps, outcome, notes = "", resultName = null }) {
    if (!["recipe", "freeform"].includes(mode)) throw new TypeError("mode must be recipe or freeform");
    if (!["success", "failure", "partial"].includes(outcome)) throw new TypeError("invalid cooking outcome");
    if (!Array.isArray(ingredients) || !Array.isArray(steps) || steps.length === 0) {
      throw new TypeError("attempt must include actual ingredients and executed steps");
    }
    const attempt = {
      id: id ?? `attempt-${this.#attempts.length + 1}`,
      name: name ?? "未命名料理",
      mode,
      ingredients: structuredClone(ingredients),
      steps: structuredClone(steps),
      outcome,
      notes,
      createdAt: new Date().toISOString()
    };
    this.#attempts.push(attempt);

    if (outcome === "success") {
      const recipeId = id ?? `discovered-${this.#attempts.length}`;
      const unlocked = this.register({
        id: recipeId,
        name: name ?? "新发现料理",
        type: "discovered",
        discoveryStatus: "unlocked",
        ingredients,
        steps,
        sourceAttemptId: attempt.id
      });
      return { attempt: structuredClone(attempt), unlockedRecipe: unlocked, artwork: null };
    }

    if (outcome === "failure") {
      const artwork = {
        id: `failed-artwork-${this.#artworks.length + 1}`,
        title: resultName ?? `《${name ?? "神秘料理"}：失败艺术品》`,
        kind: "failed_experiment_artwork",
        displayOnly: true,
        ingredients: structuredClone(ingredients),
        notes: notes || "这次实验没有达到可复现的成功标准。",
        sourceAttemptId: attempt.id,
        createdAt: attempt.createdAt
      };
      this.#artworks.push(artwork);
      return { attempt: structuredClone(attempt), unlockedRecipe: null, artwork: structuredClone(artwork) };
    }

    return { attempt: structuredClone(attempt), unlockedRecipe: null, artwork: null };
  }

  resolveArtwork(artworkId, resolution) {
    const allowed = ["discarded", "kept_for_human", "retry_planned"];
    if (!allowed.includes(resolution)) throw new TypeError("invalid artwork resolution");
    const artwork = this.#artworks.find(item => item.id === artworkId);
    if (!artwork) throw new Error(`Unknown failed artwork: ${artworkId}`);
    if (artwork.resolution) throw new Error("failed artwork has already been resolved");
    artwork.resolution = resolution;
    artwork.resolvedAt = new Date().toISOString();
    return structuredClone(artwork);
  }

  snapshot() {
    return {
      recipes: this.recipes,
      attempts: this.attempts,
      artworks: this.artworks
    };
  }

  restore(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.recipes) ||
        !Array.isArray(snapshot.attempts) || !Array.isArray(snapshot.artworks)) {
      throw new TypeError("invalid recipe book snapshot");
    }
    this.#recipes.clear();
    for (const recipe of snapshot.recipes) this.register(recipe);
    this.#attempts = structuredClone(snapshot.attempts);
    this.#artworks = structuredClone(snapshot.artworks);
    return this.snapshot();
  }
}
