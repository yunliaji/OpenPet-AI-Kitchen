# OpenPet AI Kitchen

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

## Planned stack

The initial implementation is designed around the existing OpenPet web runtime and JavaScript/TypeScript ecosystem. The rendering layer, pet engine, and persistence adapter must be integrated with the actual OpenPet repository rather than introducing a competing runtime.

## Project status

This repository currently contains the product architecture and implementation plan. Runtime integration, assets, simulation rules, tests, and MCP tools are staged work and must be marked complete only after they exist and pass checks.

See:
- [Architecture](docs/ARCHITECTURE.md)
- [Cooking and recipe rules](docs/COOKING_SYSTEM.md)
- [Roadmap](docs/ROADMAP.md)
