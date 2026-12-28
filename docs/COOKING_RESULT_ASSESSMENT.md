# Cooking result assessment contract

`KitchenResultCoordinator` is the boundary between observed kitchen actions and the shared OpenPet decision system.

## Required host dependencies

- `recipeBook`: the kitchen's structured recipe and experiment records.
- `assessmentProvider.assess(input)`: an evaluator backed by the canonical OpenPet model runtime. Do not implement this as canned browser text or a second chef agent.
- `failureCoordinator`: routes verified failures to the canonical pet decision provider.
- Optional `memoryAdapter.recordKitchenEvent(event)`: writes meaningful outcomes to OpenPet's shared memory.

## Execution contract

The scene runtime must pass the actual session, recipe, and ordered steps that completed. Each executed step should include the action and completion state; where applicable it should include the ingredients actually consumed. The coordinator forwards this evidence with the pet's current context to the evaluator.

Allowed execution statuses:

- `completed`: the cooking engine must already report `session.state === "completed"`. The evaluator may return success or partial.
- `cooking_failed`: requires explicit, observable cooking-failure evidence. The evaluator may return failure or partial. A thrown JavaScript error, missing tool, blocked route, cancellation, or network error is not automatically a failed dish.
- `interrupted`: only partial is allowed. No failed artwork or recipe unlock is created.

The assessment must include an outcome, confidence from 0 to 1, and a plain-language explanation. Evidence is supplied by the runtime, not accepted from the model as proof. Below the confidence threshold, the outcome is downgraded to partial.

## Result rules

- Only a high-confidence success after a completed session unlocks a recipe.
- A verified failure creates a display-only artwork record and then asks the canonical OpenPet decision service to discard, keep for human review, or retry.
- Partial results remain attempts and do not unlock recipes or trigger failure decisions.
- A retry must be a fresh proposal validated against current inventory. Previously consumed ingredients are not refunded.
- Keeping a failed result is not a food-safety certification.

## Current implementation boundary

The domain coordinator and its tests are in the repository. The web demo does not yet provide a real evaluator or canonical OpenPet Core instance, so it must not claim that automatic result assessment or autonomous failure decisions are live. The host integration must inject real providers before enabling this flow in the running kitchen.

## Web scene event bridge

The current browser scene publishes `openpet:kitchen-execution` on `window` after a run reaches a terminal state. The event detail contains:

- `session`: the real cooking session id and current state.
- `recipe`: the selected recipe definition.
- `mode`: recipe or freeform.
- `executionStatus`: `completed`, `interrupted`, or `technical_error`.
- `executedSteps`: ordered actions appended only after `KitchenWorkflow.executeStep` succeeds. Each entry records action, workstation, actual step consumption, transformations and completion.
- `technicalError`: diagnostic name/message when the runtime failed.

A host listener may pass `completed` to `KitchenResultCoordinator.finalize` only after confirming the completed session. It may pass `interrupted` as a partial attempt when there is at least one executed step. It must never translate `technical_error` into `cooking_failed`; technical errors are operational diagnostics, not evidence that the dish itself failed.

The web scene currently emits this evidence event but does not instantiate a coordinator or provide canonical model services. Result assessment remains disabled until the host connects those real dependencies.
