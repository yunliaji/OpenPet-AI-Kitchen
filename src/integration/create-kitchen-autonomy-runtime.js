import { KitchenAutonomyCoordinator } from "../domain/kitchen-autonomy-coordinator.js";
import { KitchenActionDispatcher } from "./kitchen-action-dispatcher.js";
import { KitchenAutonomyRuntime } from "./kitchen-autonomy-runtime.js";
import { createKitchenActivityHandlers } from "./kitchen-activity-handlers.js";

/**
 * Compose the kitchen autonomy loop from services owned by the real OpenPet
 * host. This creates no identity, memory store, model provider or fake action.
 */
export function createKitchenAutonomyRuntime({
  contextProvider,
  decisionProvider,
  experimentPlanner,
  stateProvider,
  validator,
  handlers,
  recipeExecutor,
  onState,
  intervalMs
}) {
  const coordinator = new KitchenAutonomyCoordinator({
    contextProvider,
    decisionProvider,
    experimentPlanner
  });
  const activityHandlers = recipeExecutor
    ? createKitchenActivityHandlers({ recipeExecutor, handlers })
    : handlers;
  const actionDispatcher = new KitchenActionDispatcher({
    stateProvider,
    validator,
    handlers: activityHandlers
  });
  const runtime = new KitchenAutonomyRuntime({
    coordinator,
    stateProvider,
    actionHandler: actionDispatcher,
    onState,
    intervalMs
  });

  return { coordinator, actionDispatcher, runtime };
}
