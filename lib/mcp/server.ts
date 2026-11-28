// In-process Sethu MCP server, created per request for one authenticated parent.
// Manno's pipeline talks to it through an MCP client over an in-memory transport.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { audit, ToolError, type SethuTool, type ToolContext } from "./tool";
import { getChildContext, getRecentLogs, getTrackSheet, suggestTrackedBehaviour } from "./tools/child";
import { getApprovedTips, nearestCdc, searchCdcSessions } from "./tools/directory";
import { saveActivityLog } from "./tools/save";

export const TOOLS: SethuTool[] = [
  getChildContext,
  getRecentLogs,
  getTrackSheet,
  getApprovedTips,
  searchCdcSessions,
  nearestCdc,
  suggestTrackedBehaviour,
  saveActivityLog,
] as unknown as SethuTool[];

export function createSethuMcpServer(ctx: ToolContext): McpServer {
  const server = new McpServer({ name: "sethu", version: "1.0.0" });
  for (const tool of TOOLS) {
    server.registerTool(tool.name, { description: tool.description, inputSchema: tool.input }, async (args: Record<string, unknown>) => {
      try {
        const result = await tool.run(ctx, args as never);
        await audit(ctx, tool.name, args, tool.summarise ? tool.summarise(result) : "ok");
        return { content: [{ type: "text" as const, text: JSON.stringify(result ?? null) }] };
      } catch (err) {
        const message = err instanceof ToolError ? err.message : "Tool failed";
        await audit(ctx, tool.name, args, `error: ${message}`).catch(() => {});
        if (!(err instanceof ToolError)) console.error(`MCP tool ${tool.name} failed:`, err instanceof Error ? err.message : err);
        return { isError: true, content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }] };
      }
    });
  }
  return server;
}

export class ToolCallError extends Error {}

export interface SethuTools {
  call<T = unknown>(name: string, args: Record<string, unknown>): Promise<T>;
  close(): Promise<void>;
}

/** Connects an MCP client to a fresh per-parent server. */
export async function connectSethuTools(ctx: ToolContext): Promise<SethuTools> {
  const server = createSethuMcpServer(ctx);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "manno", version: "1.0.0" });
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  return {
    async call<T>(name: string, args: Record<string, unknown>): Promise<T> {
      const res = await client.callTool({ name, arguments: args });
      const content = res.content as { type: string; text?: string }[] | undefined;
      const text = content?.find((c) => c.type === "text")?.text ?? "null";
      const parsed = JSON.parse(text) as T & { error?: string };
      if (res.isError) throw new ToolCallError((parsed as { error?: string })?.error ?? `${name} failed`);
      return parsed;
    },
    async close() {
      await client.close();
      await server.close();
    },
  };
}
