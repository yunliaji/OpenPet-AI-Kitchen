# OpenPet AI Kitchen

> 完整产品方案：[docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md)

An autonomous cooking and kitchen-life system for OpenPet.

AI Kitchen is a **scene and capability module inside OpenPet**, not a second assistant or a separate chef identity. It shares OpenPet's single identity, personality, memory, emotion, goals, and autonomy system. The kitchen provides a world in which the pet can decide to cook, learn recipes, interact with objects, eat, clean, and remember what happened.

## Core principles

- **One pet, one mind.** Kitchen behavior uses the existing OpenPet core; it must not create a duplicate personality or memory silo.
- **Autonomy first.** The pet can choose kitchen activities without waiting for an external AI command.
- **Actions must be real.** Every completed action must be backed by world state, available objects, inventory, and valid action transitions.
- **No fabricated resources.** Ingredients and tools cannot appear from nowhere. A recipe cannot complete when required resources or equipment are missing.
- **Learning through attempts.** New recipes are unlocked only after a real, validated cooking attempt.
- **External AI is a collaborator.** MCP provides communication, observations, suggestions, and task requests; it does not replace the pet's decision-making core.

## Kitchen areas

1. Storage: refrigerator, cupboards, ingredient shelves.
2. Preparation: counters, cutting boards, knives, bowls, plates.
3. Cooking: stove, oven, pots, pans, cooking tools.
4. Dining: table, chairs, dishes, serving area.
5. Cleaning: sink, dishwashing supplies, waste bin.

Objects are interactive world entities, not decorative background art.

## Main systems

- Kitchen scene and object interaction
- Inventory and ingredient state
- Recipe catalogue and recipe discovery
- Cooking-step execution and validation
- Navigation and obstacle-aware movement
- Autonomous kitchen decisions
- Shared OpenPet memory integration
- MCP gateway for external AI collaboration

## Repository contents

- `src/domain/model.js`: initial ingredient and recipe definitions
- `src/domain/inventory.js`: inventory operations and quantity checks
- `src/domain/cooking.js`: cooking-session validation and state transitions
- `test/domain.test.js`: tests for inventory and cooking invariants
- `web/index.html`, `web/kitchen.css`, `web/kitchen.js`: responsive, non-pixel illustrated kitchen preview with a vector-drawn character and smooth action transitions (demo flow only; not yet connected to the OpenPet AI core)
- `docs/`: product, architecture, character, cooking, and roadmap specifications

## Development

Requires Node.js 20 or newer.

```bash
npm test
npm run check
```

## Project status

The first domain-code foundation has been added. The current code is an initial standalone domain layer, not a complete kitchen runtime. It has not yet been integrated with OpenPet, and the tests have not yet been executed in a clean checkout. The first responsive web-scene prototype is in `web/`. It uses a non-pixel illustrated/vector scene, shows the kitchen layout, a stylized character, smooth position and action transitions, and sample status/inventory panels. This is a structural visual prototype; the final high-detail anime character artwork and full animation set are still to be created. Its current actions are a front-end demonstration, not real AI decisions or persisted kitchen actions. Character art, navigation, real inventory/cooking integration, persistence, recipe catalogue, autonomy integration, and MCP tools remain unfinished. The page is in the repository but is not hosted as a public live website yet.

See:
- [Architecture](docs/ARCHITECTURE.md)
- [Cooking and recipe rules](docs/COOKING_SYSTEM.md)
- [Character and scene specification](docs/CHARACTER_AND_SCENE.md)
- [Roadmap](docs/ROADMAP.md)


## Product specification

The complete product, visual, gameplay, AI integration, architecture, implementation phases, and acceptance criteria are documented in [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md). This is the target specification; it does not imply every listed feature is already implemented.
