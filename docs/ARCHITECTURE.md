# AI Kitchen Architecture

## 1. Product boundary

AI Kitchen is a scene module owned by OpenPet. It must call the existing pet identity, personality, emotion, memory, goal, and autonomy services. It must not instantiate an independent chef agent.

The kitchen owns domain-specific world state: furniture, appliances, ingredients, recipe definitions, cooking sessions, and kitchen events. OpenPet owns the pet's identity and general life state.

## 2. Logical layers

### OpenPet Core (shared)
- Identity and personality
- Long-term memory and episodic events
- Emotion and needs
- Goals, priorities, and autonomous decision-making
- Global action scheduling

### Scene Runtime
- Scene loading and unloading
- 2D rendering and animation
- Character movement and interaction
- Collision and navigation
- Scene object lifecycle

### Kitchen Domain
- KitchenWorld: room layout, walkable areas, furniture, appliances
- Inventory: ingredient quantities, freshness/condition, storage locations
- RecipeBook: fixed, discovered, and original recipes
- CookingEngine: step execution, timing, state transitions, validation
- KitchenActions: inspect, pick up, put down, prepare, cook, serve, eat, clean
- KitchenAutonomy: proposes kitchen goals to the shared OpenPet autonomy scheduler
- KitchenMemoryAdapter: records meaningful cooking events in shared memory

### Integration Layer
- MCP tools and event notifications
- Internal API between scene runtime and kitchen domain
- Persistence adapter for durable world state

## 3. State ownership

| State | Owner |
| --- | --- |
| Pet identity, personality, emotion | OpenPet Core |
| General memory and life goals | OpenPet Core |
| Current scene and character position | Scene Runtime |
| Furniture and appliance state | Kitchen Domain |
| Ingredient inventory and freshness | Kitchen Domain |
| Recipe definitions and discovery status | Kitchen Domain |
| Active cooking session | Kitchen Domain |
| Cooking memories and preferences | Shared OpenPet memory, written through adapter |

Kitchen modules may keep structured records, but must not create a separate personality or an unrelated memory history.

## 4. Action lifecycle

1. The autonomy scheduler or an external collaborator proposes an intention.
2. The action planner checks the current scene, navigation route, inventory, equipment, and pet state.
3. The pet moves to the relevant object using collision-aware navigation.
4. The interaction system verifies reachability and object availability.
5. The domain engine applies one valid state transition.
6. The scene reflects the transition through animation and object state.
7. The result is recorded; meaningful outcomes are sent to shared memory.

A narrated action is not a completed action. State changes must be observable and testable.

## 5. Autonomy contract

KitchenAutonomy contributes candidate goals such as preparing food, exploring a recipe, eating, or cleaning. The shared OpenPet scheduler chooses among these goals alongside other life needs.

External AI may:
- Ask for current status or inventory
- Talk with the pet
- Suggest a recipe or ingredient combination
- Request a cooking task
- Cancel a task that has not become irreversible

External AI may not:
- Bypass inventory or equipment checks
- Mark a recipe as discovered without validation
- teleport the pet or skip action steps
- overwrite personality, emotions, or memories
- force an action that conflicts with safety or core autonomy rules

## 6. Persistence

Persist at least:
- Kitchen layout and object states
- Inventory quantities and ingredient condition
- Recipe catalogue and discovery evidence
- Active cooking session and step state
- Completed cooking records
- Kitchen events that should be promoted to shared memory

Persistence must support reload without resetting the day, inventory, or recipe progress.

## 7. Technical integration rule

Do not assume a framework or service exists until its actual OpenPet code has been inspected. The first implementation pass must map this architecture onto the current repository interfaces. Prefer adapters over duplicating core systems.


## Failed cooking follow-up

A failed experiment creates a display-only artwork record. The next choice must be requested from the canonical OpenPet decision service through `KitchenFailureCoordinator`; the kitchen does not invent a second chef personality or silently choose a fixed outcome. The provider receives the pet's current context and verified execution evidence, then chooses discard, preserve for human review, or retry. Preserving a failed dish is not a food-safety certification. Retry requires a fresh proposal and current inventory; previously consumed ingredients are never refunded. If the canonical decision provider is unavailable or returns an invalid choice, the coordinator stops rather than using scripted dialogue or a random fallback.
