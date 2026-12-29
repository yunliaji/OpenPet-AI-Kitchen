# Character and Scene Specification

## 1. Core identity

The kitchen character is the existing OpenPet character, 小机. It is not a second chef agent, a substitute NPC, or a separate personality.

- Reuse the single OpenPet identity, personality, emotional state, goals, and long-term memory.
- Keep identity continuous when 小机 enters or leaves the kitchen or switches to another scene.
- The kitchen must not create a duplicate character profile or an independent memory authority.
- External AI systems, including Aru, communicate with the same 小机 through OpenPet interfaces.

## 2. Visual direction

- 2D anime / chibi presentation.
- Preserve the established 小机 character design: masculine presentation, custom hairstyle, and the initial uniform outfit.
- Use a consistent character model across all scenes.
- The kitchen is a warm, detailed, top-down 2D environment with wooden furniture, soft lighting, and readable interaction points.
- Furniture, appliances, ingredients, and utensils are real scene objects with state and interactions, not decorative background-only drawings.

## 3. Character animation states

The character system must support at least these states:

- idle and looking around
- walking and turning
- reaching, picking up, carrying, and putting down objects
- preparing ingredients at a counter
- cooking at a stove or using an oven
- plating and carrying food
- sitting and eating
- washing dishes and cleaning
- reacting to success, failure, discovery, interruption, and requests

Animations should transition smoothly and be driven by actual action state. A visual animation must not claim an action succeeded when the underlying simulation did not.

## 4. Expressions and emotion

Support expressions such as happy, focused, curious, confused, tired, disappointed, and satisfied. Expression selection should reflect 小机's shared emotional state and current activity, rather than being an unrelated cosmetic randomizer.

## 5. Navigation and interaction

- 小机 moves through walkable areas and navigates around furniture.
- Interaction requires reaching a valid interaction position.
- If a route is blocked, the navigation system must re-plan or report that the action cannot currently be completed.
- Do not teleport 小机 to an appliance or skip required movement and handling steps.
- Actions must respect object availability, reachability, occupancy, and current character state.

## 6. Kitchen zones

1. Storage: refrigerator, cupboards, ingredient shelves.
2. Preparation: counters, cutting boards, knives, bowls, plates.
3. Cooking: stove, oven, pots, pans, cooking tools.
4. Dining: table, chairs, tableware.
5. Cleaning: sink, dishwashing supplies, waste bin.

Each object needs an identity, location, interaction rules, and relevant state. The layout must leave usable paths between zones.

## 7. Scene continuity

Entering and leaving the kitchen is a scene transition for the same character. Preserve relevant state across transitions, including current task, held item, inventory changes, cooking progress, and memory events. Interrupted actions must resume safely or be explicitly cancelled; they must not silently complete.

## 8. Acceptance checks

- The same 小机 appears in every scene with consistent design and identity.
- The character can complete a kitchen workflow through visible, state-backed actions.
- Character animations correspond to actual action states.
- A blocked route does not cause teleportation or false completion.
- Emotion and expression remain connected to the shared OpenPet state.
- Scene transitions preserve valid state without duplicating the character.


## 9. Current browser preview boundary

The browser preview now drives its visible grid movement through `KitchenPathFollower` and a timed SVG movement adapter. Each waypoint is verified against the preview character state, and cancellation interrupts the tween. This is a local preview adapter only: it is not the canonical OpenPet character controller, does not provide the final sprite animation set, and does not prove cross-scene identity or runtime persistence. The real host must inject its own animated `characterMover` and canonical character/state providers.


## 10. Browser preview action presenter

The browser preview includes `web/browser-kitchen-action-presenter.js`. It maps verified recipe actions (`wash`, `chop`/`slice`/`dice`, `mix`, `cook`) to distinct character CSS motion classes and emits `openpet:kitchen-character-action` start/completion events. The preview awaits the presentation before calling `KitchenWorkflow.executeStep`; cancellation interrupts the presentation and does not commit that step. This is a lightweight motion prototype over the current SVG character, not the final frame-by-frame anime sprite set. A production OpenPet host should inject its own renderer through the `KitchenRecipeExecutor.actionPresenter` contract.


## 11. Layered SVG action props

The browser preview character now has separate SVG arm and utensil layers. The action presenter activates dedicated classes for washing (sponge), chopping (knife), mixing (spoon), and cooking (pan); CSS animates the corresponding arm/tool groups while the base body remains a separate layer. This is still a compact prototype using the existing SVG character, not final character art or a complete frame-by-frame sprite rig. Keep the SVG action groups as presentation only: recipe state and ingredient consumption remain controlled by the cooking engine.

## 12. Calibrated workstation placement and recipe book

- Browser navigation cells are converted through `src/domain/scene-coordinates.js` into the 1000×590 illustrated scene. The three grid rows map to separate foot baselines so the character no longer uses one near-bottom baseline for the sink, preparation counter, stove, and dining table.
- Movement updates the character direction (`left`, `right`, `front`, `back`) before the pose resolver selects a matching directional asset. Side-facing movement can be mirrored; back-facing movement uses the back walk asset rather than a front portrait.
- The browser preview now has a recipe book panel using the existing anime character image, recipe names, ingredient requirements, estimated durations, and step-by-step summaries.
- Idle breathing and small reaction marks are presentation polish only. They do not claim to be genuine facial-expression sprite changes. Distinct facial expressions and true alternating left/right walk frames still require dedicated anime sprite frames; a single static pose image cannot honestly provide them.
- Workstation coordinates and recipe display remain browser-preview features. The host runtime and final animation rig still need to be connected and validated separately.