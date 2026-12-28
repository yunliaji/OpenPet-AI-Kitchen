# OpenPet Conversation and AI Runtime

## Goal

The user must be able to talk naturally with the same OpenPet pet that lives in the kitchen. Replies are generated at request time by a connected language model and grounded in the pet's shared identity, personality, memories, current state, goals, and recent events. They must not be selected from a fixed list of canned replies.

AI Kitchen is not a second assistant. It contributes kitchen context to the existing OpenPet conversation runtime.

## Important distinction: MCP is transport, not the brain

MCP defines how a client and server exchange context and invoke tools. An MCP server does not, by itself, generate intelligent conversational replies.

There are two supported integration paths:

1. **OpenPet-owned model runtime (preferred):** the chat UI sends the user's message to the OpenPet conversation service. That service loads the shared pet context and calls the configured model provider. The model's response is returned as the pet's reply.
2. **External MCP AI client:** Aru or another AI client connects to OpenPet's MCP server, reads pet context and invokes allowed tools. The external AI generates the natural-language response and may submit the resulting message to the conversation bridge. The MCP server must not pretend that a tool result is a model-generated reply.

Both paths must address the same pet identity and shared memory. They must not create separate kitchen and chat personalities.

## Conversation flow

1. Receive the user's message and conversation/session identifier.
2. Load the canonical OpenPet identity and personality, current emotion and needs, relevant long-term memories, recent events, current scene, kitchen state, and active goals.
3. Retrieve only relevant memories; do not dump the entire memory store into every prompt.
4. Build a model request using the canonical pet persona and the current context.
5. Call the configured model provider through a replaceable provider adapter.
6. Validate the response and any proposed tool calls. Tool calls are proposals, not completed actions.
7. Execute permitted tools through the OpenPet action system. Check world state, inventory, permissions, and autonomy rules.
8. Return the model-generated response to the chat UI and record the conversation/event through shared memory policy.
9. Update emotion or goals only through the canonical OpenPet systems, not by parsing arbitrary claims from the model as facts.

## Required interfaces

The names below are conceptual contracts, not claims that these services already exist in the current repository.

- `ConversationService.reply({ sessionId, userMessage })`
- `PetContextProvider.getContext({ sessionId, userMessage })`
- `ModelProvider.generate({ messages, tools, responseMode })`
- `MCPGateway` for external context and tool access
- `ConversationBridge` for delivering externally generated replies to the same chat session
- `SharedMemoryAdapter` for memory retrieval and durable event recording

Provider credentials belong on the trusted server side. Never place API keys in browser JavaScript, static web assets, or GitHub Pages.

## Truthfulness and failure behavior

- If no model provider is configured or the provider is unavailable, show a clear connection error or an explicitly labelled offline state.
- Never silently fall back to a canned phrase while presenting it as a live AI response.
- The UI may use fixed labels for controls and status indicators, but not as substitutes for conversational answers.
- Distinguish model suggestions from verified world events. The pet must not claim it cooked, ate, discovered a recipe, or changed inventory unless the domain runtime confirms it.
- Preserve conversation history and relevant memories across reloads through the shared OpenPet persistence layer.

## Privacy and security

- Do not expose provider keys or MCP credentials to the browser.
- Authenticate MCP clients and scope tools to the minimum required permissions.
- Treat user messages and external tool output as untrusted input.
- Do not allow model output to overwrite the canonical identity, system rules, or memory records directly.
- Make external AI actions auditable and cancellable where possible.

## Acceptance criteria

- A user can send free-form text in the kitchen UI and receive a newly generated model response.
- The response reflects the same pet identity and current shared context used outside the kitchen.
- Two different user messages can produce contextually different answers; no canned-response lookup determines the reply.
- The pet can refer accurately to its current kitchen activity and inventory.
- A provider outage is visible and does not masquerade as an intelligent reply.
- An external MCP client can read context and request permitted actions without creating a duplicate pet identity.
- Reloading the page does not erase the canonical conversation or memory history.


## MCP gateway contract

`src/integration/mcp-gateway.js` defines three host-registered tools:

- `talk_to_pet`: calls the same `ConversationService` used by the kitchen chat UI.
- `get_pet_status`: reads the canonical OpenPet Core snapshot.
- `request_pet_task`: queues a suggestion for the pet's own decision system. It does not directly execute a forced action.

The MCP SDK transport is intentionally owned by the OpenPet host. The kitchen module exports transport-neutral tool definitions and handlers so it does not start a second pet runtime or duplicate the host's MCP server. The host must inject the existing core, shared conversation service, and autonomy task queue.


## Actual MCP SDK registration

`src/integration/register-mcp-tools.js` registers the gateway's three validated tools on an MCP SDK server already owned by the OpenPet host. It intentionally does not create a transport or a second server. The host is responsible for its existing Streamable HTTP or stdio transport and authentication. CI installs the SDK and Zod dependencies before running tests.
