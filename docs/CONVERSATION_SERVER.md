# Running the OpenPet conversation service

This service is a server-side adapter for an OpenAI-compatible chat-completions endpoint. It is not deployed by GitHub Pages; Pages can only host the static kitchen UI. Run this service behind a trusted HTTPS reverse proxy when deployment is approved.

## Required environment

- `OPENPET_CONTEXT_FILE`: path to a JSON file supplied by the real OpenPet host. It must contain the canonical pet identity and shared context such as personality, emotion, goals, memories and current kitchen state.
- `OPENPET_MODEL_BASE_URL`: provider API base URL, for example a provider's `/v1/` endpoint.
- `OPENPET_MODEL_API_KEY`: secret API key. Keep it in server environment or a secret manager only.
- `OPENPET_MODEL_NAME`: model identifier accepted by that provider.
- Optional `OPENPET_CONVERSATION_LOG`: JSONL path for recent session history and conversation records. Defaults to `data/conversations.jsonl`.
- Optional `HOST` and `PORT`: listen address and port. Defaults to `127.0.0.1:4174`.

Example (use actual values from the OpenPet host; do not commit secrets):

```sh
export OPENPET_CONTEXT_FILE=/secure/openpet/shared-context.json
export OPENPET_MODEL_BASE_URL=https://provider.example/v1/
export OPENPET_MODEL_API_KEY='set-this-in-your-secret-manager'
export OPENPET_MODEL_NAME='your-model-id'
node src/server/conversation-http.js
```

## Routes

- `GET /health`: service health only.
- `POST /api/conversation`: JSON body `{ "sessionId": "...", "userMessage": "..." }`. Returns `{ "reply": "...", "source": "live-model" }`.

The endpoint intentionally does not include a browser-side API key. Add authentication at the trusted host/reverse-proxy boundary before exposing it publicly. The JSON context file is an integration adapter contract, not a replacement for OpenPet's canonical memory database. The host must export current shared context into this file or replace the adapter with a direct connection to its existing core services.

## Current integration boundary

The repository does not yet contain the actual OpenPet core identity/memory service or a configured model provider. This server refuses to start without explicit configuration and cannot yet produce live replies in the public Pages preview. Do not claim that the pet is connected until the host context, provider credentials, and authenticated server route are configured and verified.


## Canonical OpenPet Core adapter

The integration adapter is `src/integration/openpet-core-adapter.js`. The real OpenPet host must inject a facade with these two methods:

- `getPetSnapshot({ sessionId, userMessage })`: return the existing canonical pet identity plus current personality, emotion, needs, goals, relevant memories, current state, kitchen state, recent conversation and a context version.
- `recordConversation(entry)`: persist the user and assistant messages into the existing shared memory/conversation system.

The kitchen adapter only maps those fields. It does not create a new pet identity or its own long-term memory. `createCoreBackedConversationServer({ core, modelProvider })` is the host-facing server factory for this mode.

**Important:** the current repository does not contain the actual OpenPet Core implementation, so this facade is an explicit integration contract, not proof that the real core is already connected. The JSON-file server configuration above is a development bridge only. Replace it with the real host facade before calling the integration complete.
