# OpenPet Conversation and AI Runtime

## Goal

The kitchen talks to the same OpenPet pet that exists elsewhere. Replies are generated at request time by the connected model and grounded in canonical identity, personality, shared memories, emotion, goals and verified kitchen state. AI Kitchen is not a second assistant.

## MCP is a communication channel, not the brain

MCP lets an AI client exchange context and invoke tools. It does not independently provide the pet's personality or generate its replies.

- The OpenPet-owned model runtime generates replies using the canonical pet context.
- Aru or another MCP client can talk to the pet, read its state, and submit suggestions.
- All paths must use the same pet identity and shared memory.

## Integration entry point

The host should attach the kitchen to its already-running OpenPet services:

```js
import { attachKitchenToOpenPet } from "./src/integration/attach-kitchen-to-openpet.js";

attachKitchenToOpenPet({
  mcpServer: existingOpenPetMcpServer,
  core: existingOpenPetCore,
  modelProvider: existingModelProvider,
  taskQueue: existingPetAutonomyQueue
});
```

The function wires one `OpenPetCoreAdapter` into conversation, autonomous kitchen decisions, cooking assessment, failure decisions and shared memory writes, creates the gateway, and registers the tools on the existing MCP server. It returns `autonomyDecisionProvider`, `assessmentProvider`, `failureDecisionProvider` and `memoryAdapter` for the kitchen runtime to inject into its domain coordinators. It does not create another identity, model runtime, memory store, task engine, MCP server, or transport.

The host must provide:
- `core.getPetSnapshot({ sessionId, userMessage? })` returning the canonical identity and current context.
- `core.recordConversation(entry)` writing into the existing shared memory policy.
- `core.decideKitchenActivity(input)` choosing an activity from canonical identity, needs, goals, memories and current kitchen state. It may return `cook_recipe`, `experiment`, `eat`, `clean`, `rest` or `no_action`.
- `core.assessCookingResult(input)` evaluating cooking outcomes from actual executed-step evidence.
- `core.decideKitchenFailure(input)` choosing the pet's follow-up for a verified failed experiment.
- `core.recordKitchenEvent(event)` persisting kitchen outcomes into the same canonical memory system.
- `modelProvider.generate({ messages, responseMode })` using the host's configured model.
- `taskQueue.submitRequest({ sessionId, request, priority, source, mode })` for autonomy review.
- The host's existing MCP SDK server.

## Autonomous kitchen decisions\n\n`KitchenAutonomyCoordinator` obtains the current canonical pet context and asks `autonomyDecisionProvider` to choose an activity. Recipe choices must refer to an unlocked recipe; freeform proposals are validated against actual inventory, tools and appliances before they can be handed to the action planner. The coordinator has no scripted or random fallback. A missing canonical decision method is an integration error, not permission to invent an activity. The browser exposes an explicit autonomy control. The host may inject its fully composed runtime as `window.openPetKitchenHost = { autonomyRuntime }` before the page module loads, or dispatch `openpet:kitchen-host-ready` with that object after startup. The control remains disabled when no host runtime is present; the local preview is never presented as live AI. The host can compose the complete loop with `createKitchenAutonomyRuntime({ contextProvider, decisionProvider, experimentPlanner, stateProvider, validator, handlers, onState, intervalMs })`. The returned object exposes the coordinator, strict dispatcher and stopped-by-default runtime; the host still owns every provider and concrete action handler. The runtime must be explicitly started by the host. `KitchenAutonomyRuntime` supplies the host-side bounded scheduler: explicit start/stop, one decision in flight, a fresh state read before action dispatch, a configurable interval of at least five seconds, and no fallback action when the canonical provider fails. Its injected action handler must revalidate live inventory, routes and workstations before executing anything. The repository also provides `KitchenActionDispatcher` as a strict last-mile adapter: the host injects a fresh state provider, a domain validator, and concrete handlers for each enabled activity. It re-reads state, validates before dispatch, rejects locked recipes and unvalidated experiments, and fails closed when a handler is missing. The dispatcher does not implement movement, cooking, eating or cleaning by itself; those handlers must call the host's real world and workflow services. The browser control only starts and stops a runtime supplied by the host; it does not construct a fake Core connection. The runtime is an integration primitive, not evidence that the external OpenPet host has already been connected or deployed.\n\n## MCP tools

- `talk_to_pet`: invokes the shared ConversationService; its answer is generated by the configured model.
- `get_pet_status`: reads the canonical core snapshot.
- `request_pet_task`: queues a suggestion for the pet's autonomy system to review. It does not force an action.

The MCP transport and authentication remain the OpenPet host's responsibility. The kitchen module only registers tools.

## Conversation and action rules

1. Load canonical identity, personality, emotion, needs, relevant memories, goals, current scene, kitchen state and recent conversation.
2. Ask the configured model to generate a response using that context.
3. Treat proposed actions as proposals. The domain and autonomy systems must verify permissions, inventory, tools and world state before acting.
4. Record conversation through the shared memory adapter.
5. Never claim cooking, eating, recipe discovery or inventory changes unless the domain state confirms them.

## Privacy and security

- Keep provider credentials and MCP credentials server-side.
- Authenticate MCP clients and apply least-privilege tool access.
- Treat user messages and external tool output as untrusted input.
- Do not let model output directly overwrite identity or memory.
- Make external requests auditable and cancellable where possible.

## Current integration boundary

This repository now provides the adapter, conversation service, gateway, SDK registration layer and a composition function to connect them. It still requires the real OpenPet host to pass its existing core, model provider, autonomy queue and MCP server. The composition function is not proof that the separate host has already been connected or deployed.


`KitchenRecipeExecutor` is the concrete recipe execution primitive. It requires the canonical character provider, navigation provider, layout provider, movement controller, KitchenWorld, KitchenPlanner, CookingEngine and KitchenWorkflow. The movement controller must animate/follow the supplied route and return `{ status: "arrived" }` only after reaching the target; the executor independently checks `KitchenWorld.canInteract` before each step. Ingredient transforms and consumption occur only inside `KitchenWorkflow.executeStep`. Movement failure cancels the cooking session and returns verified partial-step evidence on the thrown error; it is not classified as a cooking failure. The OpenPet host can register this executor as the `cook_recipe` handler in `createKitchenAutonomyRuntime`; all other activity handlers remain host-provided.


`KitchenPathFollower` is the reference movement adapter for `KitchenRecipeExecutor`. It requests each waypoint from the host's animated `characterMover.moveToCell`, then re-reads the canonical character position and verifies that the requested cell was actually reached. A blocked or stuck waypoint can be marked in the navigator and replanned within a bounded retry limit. An `arrived` response without a matching canonical position is rejected as `movement_unverified`; the adapter never changes character coordinates itself. The host must provide the actual animation/movement implementation and may pass an AbortSignal to stop movement.


The runtime composition factory also accepts `recipeExecutor`. When supplied, it installs a reserved `cook_recipe` handler that delegates to `KitchenRecipeExecutor` and forwards the cancellation signal. Other activity handlers (such as `eat`, `clean` and `rest`) remain explicitly host-owned. A host cannot override the recipe handler through the additional handlers map; this prevents a scripted placeholder from silently replacing verified movement-gated cooking.

## Ingredient pickup and carrying adapter

`KitchenItemTransferExecutor` connects inventory location changes to the canonical character and kitchen world. The host injects:
- the canonical inventory and `KitchenWorld`;
- a `KitchenPathFollower` backed by the real animated character controller;
- a character provider exposing `getCharacter` and `setHeldItem`;
- a layout provider exposing walkable `interactionCells` for each station.

A transfer validates the ingredient's current source location, moves to and verifies the source station, reserves it, records the item as carried by the canonical character, then routes to and verifies the destination before placing it. If destination movement fails, the item remains explicitly carried and the error includes transfer evidence; it is not silently returned to inventory or teleported. The adapter does not draw or animate a held sprite itself: `setHeldItem` is the host hook for the canonical character's carry animation and held-object state.



Recipe steps may declare a `transfers` array. Each entry identifies an existing ingredient, its current source object/location, and its destination inventory location. When a step declares transfers, `KitchenRecipeExecutor` requires the injected `KitchenItemTransferExecutor`, moves each item to that step's workstation first, and only then validates proximity and executes the cooking action. Missing transfer integration fails closed before the step consumes or transforms anything. The transfer executor owns the actual pickup/carry/place transitions; the recipe executor records transfer progress and then continues the normal evidence-gated cooking workflow. Hosts should use canonical object IDs and inventory locations, not display labels.


The transfer adapter also reconciles uncertain host acknowledgments. If a canonical character read fails after pickup or release, it attempts a compensating held-item update and verifies the resulting state before changing the inventory location back. If verification remains unavailable, transfer evidence reports `canonicalStateVerified: false` and uses a null `heldByCharacter` value rather than claiming certainty. This protects the host's canonical character state from being silently treated as confirmed.

The transfer contract is also cancellation-safe: cancellation before pickup leaves the ingredient at its source; cancellation after confirmed pickup leaves it in `carried:<characterId>` with the canonical held-item state intact. The caller can resume or recover that carried item later; it must not silently return it to a station the character never reached.


## Automatic ingredient staging

`KitchenIngredientStager` can be injected into `KitchenRecipeExecutor` alongside the real `KitchenItemTransferExecutor`. Before a recipe step that consumes or transforms an ingredient, it reads the ingredient's current canonical inventory location and transfers it to `station:<workstationId>`. Ingredients already at that workstation are left in place; ingredients used at a later station are transferred from their then-current station. The host must inject `sourceStationResolver({ location, ingredient, recipe, stepIndex, workstationId })` to map each storage location to a real `KitchenWorld` object ID. Unknown locations fail closed before the cooking action. Items carried by the character are not mistaken for stored stock and must be explicitly placed first. Staging changes location only; quantity and prepared state change only after the validated cooking step succeeds. Explicit per-step `transfers` remain supported and take precedence for the ingredient IDs they name.

This adapter is an execution primitive, not a visual renderer. The host's `KitchenItemTransferExecutor` and character controller still provide the actual movement and held-item presentation.


## Host action presentation contract

`KitchenRecipeExecutor` accepts an optional `actionPresenter` with `playStep({ characterId, action, phase, workstationId, stepIndex, signal })`. The host can use this hook to play the matching character animation (for example washing, chopping, stirring or cooking) after the pet has reached and verified the workstation, but before `KitchenWorkflow.executeStep` commits the cooking step. The presenter must resolve with `{ status: "completed" }` only when its presentation has finished; cancellation or an incomplete presentation must return a non-completed status or reject. A presentation failure prevents the cooking engine from advancing or consuming ingredients. Progress events `action_presentation_started` and `action_presentation_completed` let the UI synchronize visual state. The presenter is a visual host adapter, not the authority for recipe success; the cooking engine remains authoritative.

If no presenter is injected, recipe execution retains the existing non-animated integration behavior. The repository currently defines the adapter contract and tests its ordering and failure safety; a concrete sprite animation renderer still has to be supplied by the host.
