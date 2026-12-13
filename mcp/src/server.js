// HTTP layer. Stateless Streamable HTTP with multi-token bearer auth
// (master MCP_ACCESS_TOKEN + Postgres api_tokens), hosted deliverable preview
// endpoint (/preview/:slug), and background Postgres initialization.

import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { loadConfig } from "./config.js";
import { initDb, dbStatus, isDbReady } from "./db.js";
import { seedAdvisorsIfEmpty, syncAdvisorsFromSanity } from "./advisors.js";
import { seedBrandCache } from "./logos.js";
import { rebuildSearchIndex } from "./search.js";
import { getDeliverableForPreview } from "./deliverables.js";
import { authenticateRequest } from "./auth.js";
import { buildServer } from "./tools.js";

const notFound = (_req, res) => res.status(404).json({ error: "Not found" });
const methodNotAllowed = (_req, res) =>
  res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });

export function createApp(config) {
  async function handleMcp(req, res, actor) {
    const server = buildServer(config, actor);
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
  // 4 MB JSON cap so save_deliverable can persist multi-page HTML reports/decks.
  app.use(express.json({ limit: "4mb" }));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      version: "2.0.0",
      db: dbStatus(),
    });
  });

  // Token-gated hosted HTML preview for saved deliverables.
  app.get("/preview/:slug", async (req, res) => {
    try {
      const actor = await authenticateRequest(req, config);
      const token = typeof req.query.token === "string" ? req.query.token : null;
      const row = await getDeliverableForPreview(req.params.slug, token, Boolean(actor));
      if (!row) return notFound(req, res);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.setHeader("Cache-Control", "private, no-store");
      return res.send(row.html);
    } catch {
      return notFound(req, res);
    }
  });

  app.post("/mcp", async (req, res) => {
    const actor = await authenticateRequest(req, config);
    if (!actor) return notFound(req, res);
    return handleMcp(req, res, actor);
  });

  app.all("/mcp", (req, res) => methodNotAllowed(req, res));
  app.use((_req, res) => notFound(req, res));

  return app;
}

export async function bootstrapDb(config) {
  const ok = await initDb(config.databaseUrl);
  if (!ok) return false;
  try {
    await Promise.all([
      seedAdvisorsIfEmpty(),
      seedBrandCache(),
      rebuildSearchIndex(),
    ]);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[bootstrap] partial seed/index error:", err?.message || err);
  }
  return true;
}

// Only bind and start background timers when executed directly as entrypoint.
const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const config = loadConfig();
  const app = createApp(config);

  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`farther-design MCP v2.0 listening on :${config.port} (token ${config.accessToken ? "set" : "NOT set"}, db ${config.databaseUrl ? "configured" : "off"})`);
  });

  // Connect, migrate, seed, and index without delaying HTTP readiness.
  void bootstrapDb(config).then((ok) => {
    if (!ok) return;
    const intervalMs = config.advisorSyncIntervalHours * 60 * 60 * 1000;
    const timer = setInterval(() => {
      if (isDbReady()) {
        void syncAdvisorsFromSanity(config).then((r) => {
          // eslint-disable-next-line no-console
          console.log("[advisors] scheduled Sanity sync:", r.ok ? `${r.activeCount} active (+${r.added}/-${r.deactivated})` : r.error);
        });
      }
    }, intervalMs);
    timer.unref();
  });
}
