import { KitchenAutonomyCoordinator } from "../domain/kitchen-autonomy-coordinator.js";
import { KitchenActionDispatcher } from "./kitchen-action-dispatcher.js";
import { KitchenAutonomyRuntime } from "./kitchen-autonomy-runtime.js";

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
  onState,
  intervalMs
}) {
  const coordinator = new KitchenAutonomyCoordinator({
    contextProvider,
    decisionProvider,
    experimentPlanner
  });
  const actionDispatcher = new KitchenActionDispatcher({
    stateProvider,
    validator,
    handlers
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
