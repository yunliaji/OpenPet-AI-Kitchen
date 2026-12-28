# AI Kitchen Roadmap

This roadmap separates design decisions from verified implementation. A phase is complete only when its acceptance checks pass.

## Phase 0 — Product definition
- [x] Confirm AI Kitchen is part of OpenPet, not a separate chef identity.
- [x] Confirm shared personality, memory, emotion, goals, and autonomy.
- [x] Define the five kitchen areas.
- [x] Define fixed, discovered, and original recipe categories.
- [x] Define resource and action validation principles.
- [x] Define MCP as a collaboration interface, not the pet's brain.

## Phase 1 — Repository and integration audit
- [ ] Inspect the current OpenPet repository structure and runtime interfaces.
- [ ] Identify existing identity, memory, autonomy, scene, animation, and navigation APIs.
- [ ] Record integration points and constraints.
- [ ] Choose concrete runtime modules based on verified interfaces.

Acceptance: an integration map that references actual files and exported APIs.

## Phase 2 — Domain model and simulation
- [x] Add initial ingredient and recipe definition helpers.
- [x] Implement inventory operations with quantity checks.
- [x] Implement initial cooking-session validation and ordered state transitions.
- [x] Add tests covering valid and invalid inventory and cooking transitions.
- [ ] Expand schemas to cover tools, appliances, kitchen objects, transformations, and resumable sessions.
- [ ] Execute tests in a clean checkout and fix all failures.

Acceptance: deterministic tests pass and prove that resources cannot be fabricated, required equipment is checked, and steps cannot be skipped.

## Phase 3 — Kitchen scene
- [ ] Build the 2D kitchen scene with the five functional areas.
- [ ] Add interactive furniture, appliances, and storage.
- [x] Implement grid navigation and bounded obstacle replanning adapter.
- [x] Animate local preview movement through the verified path follower.
- [x] Add a validated inventory-backed pickup, carrying, and placement adapter.
- [x] Connect recipe-step transfer declarations to the real item-transfer executor.
- [ ] Connect movement adapter to OpenPet's actual animated character controller.
- [ ] Wire pickup and placement to the real OpenPet character held-item animation and canonical world state.

Acceptance: the pet can reach, use, and leave kitchen objects without teleporting or walking through blocked furniture.

## Phase 4 — Cooking and discovery
- [ ] Add the reviewed initial fixed-recipe catalogue.
- [ ] Implement preparation and cooking actions.
- [ ] Implement validated experimentation.
- [ ] Implement discovery records and original recipe workflow.
- [ ] Add cooking outcome and preference memory events.

Acceptance: successful recipes can be repeated from available resources; failed attempts do not unlock recipes.

## Phase 5 — OpenPet autonomy and memory
- [x] Add a canonical OpenPet decision-provider contract and validate needs-aware kitchen activity choices.
- [x] Compose the verified recipe executor into the autonomy action-handler map.
- [ ] Connect kitchen goal proposals to the shared scheduler and browser action runtime.
- [ ] Add needs-aware autonomous kitchen decisions.
- [ ] Persist kitchen state across reloads.
- [ ] Verify shared memory receives meaningful events without duplicating identity.

Acceptance: the pet can autonomously start and complete an appropriate kitchen activity without an external AI command, and state survives reload.

## Phase 6 — MCP collaboration
- [ ] Add read-only status, kitchen, inventory, and event tools.
- [ ] Add conversation, recipe suggestion, and task request tools.
- [ ] Validate all external requests against the same action rules.
- [ ] Add event notifications for important kitchen milestones.

Acceptance: an external AI can observe and collaborate, but cannot bypass the pet's action engine or autonomy contract.

## Phase 7 — Polish and release
- [ ] Add animation and sound feedback.
- [ ] Add accessibility and responsive layout checks.
- [ ] Add integration tests and setup documentation.
- [ ] Publish a versioned release after end-to-end verification.

Acceptance: documented setup works from a clean checkout and all release checks pass.
