import { z } from "zod";

/**
 * Register the kitchen gateway on the OpenPet host's existing MCP SDK server.
 * This does not create a second MCP server or a second AI runtime.
 */
export function registerKitchenMcpTools(server, gateway) {
  if (!server || typeof server.registerTool !== "function") {
    throw new TypeError("An existing MCP SDK server with registerTool() is required");
  }
  if (!gateway?.tools || !Array.isArray(gateway.tools)) {
    throw new TypeError("A kitchen MCP gateway is required");
  }

  const schemas = {
    talk_to_pet: {
      sessionId: z.string().min(1),
      message: z.string().min(1).max(4000)
    },
    get_pet_status: {
      sessionId: z.string().min(1)
    },
    request_pet_task: {
      sessionId: z.string().min(1),
      request: z.string().min(1).max(2000),
      priority: z.enum(["low", "normal", "high"]).optional()
    }
  };

  for (const tool of gateway.tools) {
    const inputSchema = schemas[tool.name];
    if (!inputSchema) throw new Error(`No validated input schema for MCP tool: ${tool.name}`);
    server.registerTool(
      tool.name,
      { description: tool.description, inputSchema },
      async input => {
        const result = await tool.handler(input);
        const text = JSON.stringify(result);
        return {
          content: [{ type: "text", text }],
          structuredContent: result
        };
      }
    );
  }
  return server;
}
