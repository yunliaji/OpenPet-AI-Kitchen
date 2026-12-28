import { ConversationService } from "../conversation/conversation-service.js";
import { OpenPetCoreAdapter } from "./openpet-core-adapter.js";
import { createKitchenMcpGateway } from "./mcp-gateway.js";
import { registerKitchenMcpTools } from "./register-mcp-tools.js";

/**
 * Attach AI Kitchen to an already-running OpenPet host.
 * The host supplies its canonical core, model provider, task queue and MCP server.
 * No identity, model runtime, memory store, or MCP server is created here.
 */
export function attachKitchenToOpenPet({ mcpServer, core, modelProvider, taskQueue }) {
  if (!modelProvider?.generate) {
    throw new TypeError("modelProvider.generate is required");
  }

  const coreAdapter = new OpenPetCoreAdapter(core);
  const conversationService = new ConversationService({
    contextProvider: coreAdapter,
    modelProvider,
    memoryAdapter: coreAdapter
  });
  const gateway = createKitchenMcpGateway({ core, conversationService, taskQueue });
  // Delegate to the host's one canonical OpenPet brain.
  // No kitchen-specific model or memory store is created.
  const autonomyDecisionProvider = {
    decide: input => coreAdapter.decideKitchenActivity(input)
  };
  const assessmentProvider = {
    assess: input => coreAdapter.assessCookingResult(input)
  };
  const failureDecisionProvider = {
    decide: input => coreAdapter.decideKitchenFailure(input)
  };
  const memoryAdapter = {
    recordKitchenEvent: event => coreAdapter.recordKitchenEvent(event)
  };
  registerKitchenMcpTools(mcpServer, gateway);

  return {
    coreAdapter, conversationService, gateway, mcpServer,
    assessmentProvider, failureDecisionProvider, memoryAdapter, autonomyDecisionProvider
  };
}
