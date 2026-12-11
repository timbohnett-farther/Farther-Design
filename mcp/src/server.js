// HTTP layer. Stateless Streamable HTTP with a shared-secret access token
// (Authorization: Bearer <token> or x-api-key: <token>), matching the other
// Farther MCP servers.

import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { loadConfig } from "./config.js";
import { buildServer } from "./tools.js";

const digest = (s) => createHash("sha256").update(s).digest();

function tokenMatches(candidate, expected) {
  if (!candidate || !expected) return false;
  return timingSafeEqual(digest(candidate), digest(expected));
}

function bearer(req) {
  const header = req.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7);
  return req.get("x-api-key") || undefined;
}

const notFound = (_req, res) => res.status(404).json({ error: "Not found" });
const methodNotAllowed = (_req, res) =>
  res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });

export function createApp(config) {
  async function handleMcp(req, res) {
    const server = buildServer(config);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
      }
    }
  }

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "256kb" }));

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.post("/mcp", (req, res) => {
    if (!tokenMatches(bearer(req), config.accessToken)) return notFound(req, res);
    return handleMcp(req, res);
  });

  app.all("/mcp", (req, res) => methodNotAllowed(req, res));
  app.use((_req, res) => notFound(_req, res));

  return app;
}

const config = loadConfig();
createApp(config).listen(config.port, () => {
  // eslint-disable-next-line no-console
  console.log(`farther-design MCP listening on :${config.port} (token ${config.accessToken ? "set" : "NOT set"})`);
});