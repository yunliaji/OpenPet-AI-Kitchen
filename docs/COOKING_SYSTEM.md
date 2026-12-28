# Cooking and Recipe System

## 1. Recipe categories

### Fixed recipes
The initial catalogue is planned to contain 50 basic recipes. The exact list and ingredient quantities must be stored as data and reviewed before being treated as implemented.

### Discovered recipes
The pet may experiment by combining ingredients it actually owns. An experiment becomes a discovered recipe only after the cooking engine validates the attempt and records a reproducible result.

### Original recipes
The pet may propose its own combinations and procedures. Original recipes follow the same validation process as discovered recipes; creative naming alone does not unlock a recipe.

## 2. Recipe data model

A recipe definition should include:
- Stable recipe ID
- Display name and optional description
- Ingredient requirements and quantities
- Required tools and appliances
- Ordered preparation and cooking steps
- Step preconditions and expected state changes
- Timing or completion conditions where relevant
- Validation criteria and result classification
- Discovery status and evidence

Recipe data should be versioned so that changes do not silently rewrite historical cooking records.

## 3. Ingredient model

An ingredient record should include:
- Ingredient ID and display name
- Quantity and unit
- Storage location
- Freshness or condition
- Optional prepared state (whole, washed, chopped, mixed, etc.)

The system must reject actions that consume unavailable quantities. Ingredient transformations must be explicit, for example whole carrot to chopped carrot.

## 4. Equipment and action validation

Each action has preconditions. Examples:
- Chopping requires an available cutting board, suitable tool, and ingredient.
- Frying requires an appropriate pan and a usable heat source.
- Baking requires an oven and a compatible cooking vessel or tray.
- Washing requires access to a sink and water state.

A cooking step cannot be marked complete merely because an animation or dialogue line played. The engine must validate and apply the corresponding state transition.

## 5. Experiment loop

1. Select ingredients from current inventory.
2. Check whether the combination is feasible with available equipment.
3. Create an experiment record.
4. Execute preparation and cooking steps through normal actions.
5. Evaluate the resulting state.
6. Save the attempt as failed, partial, or successful.
7. Unlock a recipe only when success criteria are met.
8. Record useful outcomes and preferences in shared OpenPet memory.

Failed experiments may still teach the pet something, but must not create a successful recipe entry.

## 6. Recipe discovery safeguards

- No ingredient or appliance may be fabricated to make an experiment succeed.
- The system must not skip required preparation or cooking stages.
- Random experimentation must use the same validation rules as requested recipes.
- Repeated experiments should be able to reference earlier results.
- The pet may decide not to experiment when resources are scarce or its current needs make another activity more appropriate.

## 7. Cooking session states

Suggested states:
- planned
- gathering
- preparing
- cooking
- ready_to_serve
- eating
- cleaning
- completed
- failed
- cancelled

Transitions must be explicit and validated. A session should retain enough information to resume after a reload.

## 8. Station-backed execution

A cooking step may declare a `workstationId`. The character must first reach that kitchen object's interaction range. The host then calls `KitchenWorkflow.executeStep()` with the session, character, action, and workstation IDs. The workflow reserves the station, asks the cooking engine to validate and apply the step, and releases the station afterward. If validation fails, the station is released and the ingredient state remains unchanged.

The workflow does not move the character by itself. Navigation remains responsible for reaching the station; execution is permitted only after `KitchenWorld` confirms proximity. Rendering and animation are observers of this result, not proof that the action succeeded.


## 9. Feasibility-aware kitchen planning

`KitchenPlanner` evaluates recipe candidates before a cooking session starts. It checks unlocked status, actual ingredient quantities, required tools and appliances, workstation availability, and a reachable route through the current navigation map.

The planner returns either a validated recipe plan with ordered workstation routes, or `no_feasible_recipe` with reasons for rejected candidates. It does not consume or transform inventory, unlock recipes, or fabricate missing resources. OpenPet remains responsible for the pet's intent and preferences; this planner only validates whether the proposed kitchen activity is currently possible.

Candidates are ranked deterministically: an explicit preferred recipe receives a preference bonus, optional recipe priority is considered, shorter routes are favored, and recipe ID breaks ties. A host may use the selected plan to start the existing CookingEngine session and execute each step through KitchenWorkflow after navigation reaches its workstation.


## 10. Daily economy, fridge rotation and shopping

`KitchenEconomy` owns the kitchen wallet, daily allowance, rotating fridge stock and ingredient shop. Daily coins are randomly granted once per kitchen day. Unspent coins remain in the wallet and carry over; the next day's allowance is added rather than replacing the balance.

The fridge receives a random subset of the shop catalogue on refresh. The preview refreshes it every five minutes and on a new calendar day. The shop sells actual ingredient stock into the shared inventory; purchases deduct coins only after the inventory accepts the item. `purchaseRecipeIngredients(recipe, inventory)` calculates missing quantities for a chosen recipe, buys the required pack quantities as one all-or-nothing purchase, and refuses if the shop lacks an ingredient or the wallet cannot cover the total. The host can let OpenPet decide whether a desired recipe is worth buying ingredients for, then rerun the planner to validate feasibility.

The economy exposes `snapshot()` and `restore()` so the host can persist wallet, day and fridge state. The browser preview currently stores this snapshot in local storage. A production OpenPet host should persist the same snapshot through its canonical state/storage adapter rather than treating browser storage as long-term memory.


## 11. Finite pantry supplies and recipe consumption

All kitchen goods are finite inventory, not permanent unlocks. Each recipe must declare every ingredient and pantry staple it uses, then place exact consumption quantities on the cooking step where that resource is actually used. The cooking engine preflights the whole step and deducts stock only when that step succeeds. A quantity reaching zero removes the item from inventory; the pet must shop again before planning another recipe that needs it.

The starter catalogue distinguishes countable foods (pieces, packs, portions) from repeat-use pantry supplies measured in "uses". Example starter packs: rice 10 uses, cooking oil 15, salt 20, sugar 15, soy sauce 12, vinegar 10 and pepper 10. These are balancing defaults and can be tuned later. Fridge rotation includes fresh/chilled goods; shelf-stable staples remain in the shop catalogue.

The browser preview persists pantry quantities separately from the economy snapshot so a reload does not silently refill consumed stock. Production persistence must move both records into the canonical OpenPet storage adapter.


## 12. Guided cooking, freeform experiments and recipe discovery

The pet has two cooking modes. Guided mode executes an unlocked recipe with its declared ingredient quantities, tools, appliances and ordered steps. Freeform mode allows the OpenPet decision layer to propose its own ingredient combination and actions, but every action still passes through the same inventory, equipment, workstation and safety validation; improvisation never creates ingredients or skips resource checks.

A completed attempt is not automatically a successful recipe. The host evaluates the actual result against cooking criteria. A reproducible successful attempt is recorded in `RecipeBook` and unlocks a discovered recipe. A failed experiment is preserved as a display-only failed-cooking artwork, with its actual ingredient list and notes; it is not an executable recipe and does not unlock anything. Partial attempts remain in the experiment history without being mislabelled as success or failure.

Countable goods use real piece/pack quantities: consuming one apple removes one apple. Pantry staples can use measured repeat-use units (or physical quantities such as grams/ml); every recipe step declares its actual consumption. The engine deducts stock only after the corresponding validated step succeeds. Failed or cancelled sessions retain resources already used by completed steps, while future unexecuted steps consume nothing.
