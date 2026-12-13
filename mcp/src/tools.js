// Tool catalog for Farther Design MCP v2.0.
// Preserves all 17 Git-backed design-system tools (enhanced with Postgres
// caching, live Sanity advisor roster, and ranked FTS+trigram search) and adds
// 10 Postgres-backed tools for cross-catalog smart search, live advisor sync,
// hosted deliverable storage/previews, per-user API tokens, and usage telemetry.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod";
import * as ds from "./ds.js";
import { getBrandByDomain, getBrandByTicker } from "./logos.js";
import { getCountryFlag, searchCountries } from "./flags.js";
import { searchAdvisorsDb, getAdvisorDb, rosterMetaDb, syncAdvisorsFromSanity } from "./advisors.js";
import { smartSearch, searchPiecesDb, searchImagesDb } from "./search.js";
import { saveDeliverable, getDeliverable, listDeliverables, approveDeliverable } from "./deliverables.js";
import { createApiToken, listApiTokens, revokeApiToken, logToolCall, getUsageStats } from "./auth.js";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const MUTATING = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };

function jsonReply(data) {
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

export function buildServer(config = {}, actor = { label: "master", role: "admin", advisorEmail: null }) {
  const server = new McpServer({ name: "farther-design", version: "2.0.0" });

  function register(name, spec, handler) {
    server.registerTool(name, spec, async (args = {}) => {
      const started = Date.now();
      try {
        const result = await handler(args);
        logToolCall({ actorLabel: actor.label, toolName: name, args, ok: true, durationMs: Date.now() - started });
        return result;
      } catch (err) {
        logToolCall({ actorLabel: actor.label, toolName: name, args, ok: false, durationMs: Date.now() - started });
        return jsonReply({ ok: false, error: err?.message || String(err) });
      }
    });
  }

  // ----- Foundations -----
  register(
    "get_foundations",
    {
      title: "Design foundations",
      description: "Colors, type, spacing, radii, elevation and motion tokens parsed from colors_and_type.css, plus the written brand rules header. The single source for any Farther visual decision.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(ds.getFoundations())
  );

  // ----- Catalog -----
  register(
    "get_catalog",
    {
      title: "Design cards catalog",
      description: "The 65 design-system cards grouped by category (Brand, Colors, Type, Spacing, Components, Charts, Infographics, Imagery, Reports, Slides, Email, etc.) with their preview file paths.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(ds.getCatalog())
  );

  // ----- Templates -----
  register(
    "list_templates",
    {
      title: "List templates",
      description: "Design templates: the template manifest (intents, signals, inputs) from library/templates.json, the template directories, and the built client-report templates with their source files.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(ds.getTemplates())
  );

  // ----- Smart Search (Postgres FTS + pg_trgm across all Git assets) -----
  register(
    "smart_search",
    {
      title: "Smart search across design system",
      description: "Ranked natural-language and fuzzy search (Postgres tsvector + pg_trgm) across client-education pieces, templates, approved photos, and design cards in one call.",
      inputSchema: {
        query: z.string().min(1).max(160).describe("Natural-language scenario or keywords, e.g. 'founder selling business Roth conversion' or 'calm water retirement cover'"),
        kinds: z.array(z.enum(["piece", "template", "image", "card"])).optional().describe("Subset of item kinds to search (default: all four)"),
        limit: z.number().int().min(1).max(50).default(15),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await smartSearch({ query: args.query, kinds: args.kinds, limit: args.limit }))
  );

  // ----- Pieces (client education library) -----
  register(
    "search_pieces",
    {
      title: "Search education library",
      description: "Find finished client-education pieces by keyword, series (Client Education Library, C-, G-, S-, U-, W-, X- series, Workplace to Wealth), or topic id. Returns title, id, series, format, audience, topics, signals, use_when and related pieces.",
      inputSchema: {
        query: z.string().max(80).optional().describe("Keyword over title, id, filename, topics or use_when"),
        series: z.string().max(40).optional().describe("Series name or letter prefix, e.g. 'CEL', 'C', 'G', 'U', 'S', 'W', 'X', 'Workplace to Wealth'"),
        topic: z.string().max(60).optional().describe("A topic id, e.g. 'roth', 'rmd', 'concentrated-stock'"),
        limit: z.number().int().min(1).max(50).default(20),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await searchPiecesDb(args.query, args.series, args.topic, args.limit))
  );

  register(
    "get_piece",
    {
      title: "Get one piece",
      description: "Look up a single piece by id or title (exact first, then partial) to see its full metadata, rules and related pieces.",
      inputSchema: { name: z.string().min(1).max(80) },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(ds.getPiece(args.name))
  );

  // ----- Images -----
  register(
    "search_images",
    {
      title: "Search image bank",
      description: "Search approved photos across the three image sources. 'bank' = 196-image brand bank (advisors, families, landscapes, architecture, abstract, details); 'print' = 392 hi-res print masters (use first for covers); 'hq' = 111 titled HQ photos. Returns direct raw GitHub URLs.",
      inputSchema: {
        query: z.string().max(80).optional().describe("Keyword over slug/filename/title/description"),
        source: z.enum(["bank", "print", "hq", "all"]).default("bank"),
        category: z.enum(["advisors", "families", "landscapes", "architecture", "abstract", "details"]).optional().describe("Bank category (bank source only)"),
        limit: z.number().int().min(1).max(50).default(30),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await searchImagesDb(args.query, args.source, args.category, args.limit))
  );

  register(
    "image_sources",
    {
      title: "Image source summary",
      description: "Counts and categories for the brand bank, print masters and HQ photo library.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(ds.imageSources())
  );

  // ----- Advisors (Postgres-backed + live Sanity sync) -----
  register(
    "search_advisors",
    {
      title: "Search advisors",
      description: "Find advisors by name, email, city, team or title; optional state or team filter. Returns name, designations, title, contact, location, team, profile URL and headshot URLs.",
      inputSchema: {
        query: z.string().max(80).optional().describe("Name, email, city, team or title"),
        state: z.string().min(2).max(2).optional().describe("Two-letter state code"),
        team: z.string().max(80).optional(),
        limit: z.number().int().min(1).max(50).default(30),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await searchAdvisorsDb(args.query, args.state, args.team, args.limit))
  );

  register(
    "get_advisor",
    {
      title: "Get one advisor",
      description: "Look up a single advisor by exact email or display name. Returns the full record including headshot URLs.",
      inputSchema: {
        email: z.string().email().optional(),
        name: z.string().max(80).optional(),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getAdvisorDb(args))
  );

  register(
    "roster_info",
    {
      title: "Advisor roster metadata",
      description: "Roster metadata: last changed/synced timestamp, active advisor count, and sync status.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(await rosterMetaDb())
  );

  register(
    "sync_advisors",
    {
      title: "Sync advisor roster from Sanity",
      description: "Pull the latest active Farther advisor roster directly from Sanity CMS into Postgres without needing a Git commit or redeploy. Guarded against sudden roster drops (>15%) unless force=true.",
      inputSchema: {
        force: z.boolean().default(false).describe("Override the 15% safety drop check if an intentional large reduction occurred"),
      },
      annotations: MUTATING,
    },
    async (args) => jsonReply(await syncAdvisorsFromSanity(config, { force: args.force }))
  );

  // ----- Disclosure + guidelines + arbitrary guarded reads -----
  register(
    "get_disclosure",
    {
      title: "Official client disclosure",
      description: "The verbatim official client disclosure (single source of truth) with full and condensed forms and placement rules.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: ds.getDisclosure() }] })
  );

  register(
    "list_guidelines",
    {
      title: "List guidelines",
      description: "Paths of every guidelines file (client report/deck, compliance, one-pager, report inputs, IPS, etc.).",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(ds.listGuidelines())
  );

  register(
    "read_design_file",
    {
      title: "Read a design-system file",
      description: "Read the content of a design-system text file (markdown, css, json, html, js, csv) by repo-relative path. Great for pulling build rules, templates, or the image-rules/routing/signals JSON. Refuses binaries, dotfiles, and the raw advisor roster (use the advisor tools instead).",
      inputSchema: { path: z.string().min(1).max(200) },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(ds.readDesignFile(args.path))
  );

  // ----- Company brands / logos (Postgres brand_cache + 502 S&P 500 fallback) -----
  register(
    "get_brand_by_domain",
    {
      title: "Company brand by domain",
      description: "Look up a company's brand profile (name, description, brand colors, social profiles, logo and brandmark URLs) by website domain via Logo.dev with Postgres caching.",
      inputSchema: {
        domain: z.string().min(1).max(200).describe("Website domain, e.g. 'stripe.com' or 'apple.com'."),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getBrandByDomain(args.domain, config.logoDevSecretKey))
  );

  register(
    "get_brand_by_ticker",
    {
      title: "Company brand by ticker",
      description: "Look up a company's brand profile and logo URL by stock/ETF ticker (AAPL) or ISIN via Logo.dev with Postgres caching and automatic fallback to 502 vendored S&P 500 logos.",
      inputSchema: {
        symbol: z.string().min(1).max(40).describe("Stock/ETF ticker (NVDA), or an ISIN (US0378331005)."),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getBrandByTicker(args.symbol, config.logoDevSecretKey))
  );

  // ----- Country flags -----
  register(
    "get_country_flag",
    {
      title: "Country flag URL",
      description: "Build a country flag image URL via FlagsAPI (https://flagsapi.com/{code}/{style}/{size}.png). No API key needed. Use for any report or deck that references a country. Style 'flat' or 'shiny'; sizes 16/24/32/48/64 px.",
      inputSchema: {
        code: z.string().min(2).max(2).describe("ISO 3166-1 alpha-2 country code, e.g. 'US', 'GB', 'BE'."),
        style: z.enum(["flat", "shiny"]).optional().describe("Flag style. Default 'flat'."),
        size: z.number().int().refine((n) => [16, 24, 32, 48, 64].includes(n)).optional().describe("Width in px (16/24/32/48/64). Default 64."),
        verify: z.boolean().optional().describe("HEAD-check the URL and report whether the flag image actually resolves (default false)."),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getCountryFlag({ code: args.code, style: args.style, size: args.size, verify: args.verify }))
  );

  register(
    "search_countries",
    {
      title: "Search countries",
      description: "Search the country-code lookup table by name (or code) to find the ISO 3166-1 alpha-2 code for a country, region or territory that FlagsAPI serves.",
      inputSchema: {
        query: z.string().min(1).max(60).optional().describe("Country name fragment or a 2-letter code, e.g. 'united', 'kingdom', 'GB'."),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(searchCountries(args.query || ""))
  );

  // ----- Deliverables (Postgres-backed storage, versioning & hosted preview URLs) -----
  register(
    "save_deliverable",
    {
      title: "Save deliverable with hosted preview",
      description: "Save or update a presentation-ready HTML deliverable in Postgres (archiving prior versions automatically), detect any 'Advisor confirmation required' markers, and return a shareable token-gated previewUrl.",
      inputSchema: {
        slug: z.string().min(2).max(80).optional().describe("Optional stable slug; pass an existing slug to save a new version"),
        title: z.string().min(1).max(180).describe("Deliverable title, e.g. 'Q3 2026 Client Review'"),
        type: z.enum(["client-report", "client-deck", "decision-deck", "group-deck", "why-farther", "one-pager", "ips", "tax-report", "benefits-guide", "education-guide", "email", "library-piece", "other"]).default("client-report"),
        householdName: z.string().max(120).optional().describe("Client/household display name"),
        advisorEmail: z.string().email().optional().describe("Owning advisor's Farther email"),
        advisorSlug: z.string().max(100).optional(),
        asOfDate: z.string().max(40).optional().describe("As-of date for figures, e.g. '2026-09-30'"),
        status: z.enum(["ready", "needs_confirmation", "approved", "archived"]).optional(),
        confirmationItems: z.array(z.string().max(240)).optional().describe("Explicit list of fields marked 'Advisor confirmation required'"),
        html: z.string().min(1).max(3_500_000).describe("Complete presentation-ready HTML document"),
        metadata: z.record(z.string(), z.unknown()).optional(),
      },
      annotations: MUTATING,
    },
    async (args) => jsonReply(await saveDeliverable(args, { actorLabel: actor.label, publicUrl: config.publicUrl }))
  );

  register(
    "get_deliverable",
    {
      title: "Get saved deliverable",
      description: "Fetch metadata, status, confirmation items, version, and previewUrl (plus optional full HTML) for a saved deliverable by slug or id.",
      inputSchema: {
        slug: z.string().min(1).max(100).optional(),
        id: z.string().min(1).max(100).optional(),
        includeHtml: z.boolean().default(false).describe("Include full HTML body (default false to save context tokens)"),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getDeliverable(args, { publicUrl: config.publicUrl }))
  );

  register(
    "list_deliverables",
    {
      title: "List saved deliverables",
      description: "List saved deliverables filtered by advisor email, household name, deliverable type, or status.",
      inputSchema: {
        advisorEmail: z.string().email().optional(),
        household: z.string().max(100).optional(),
        type: z.string().max(40).optional(),
        status: z.enum(["ready", "needs_confirmation", "approved", "archived"]).optional(),
        limit: z.number().int().min(1).max(100).default(25),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await listDeliverables(args, { publicUrl: config.publicUrl }))
  );

  register(
    "approve_deliverable",
    {
      title: "Approve or update deliverable status",
      description: "Mark a saved deliverable as 'approved' (or update its status to 'ready' / 'needs_confirmation' / 'archived') and optionally clear confirmation items.",
      inputSchema: {
        slug: z.string().min(1).max(100).optional(),
        id: z.string().min(1).max(100).optional(),
        status: z.enum(["approved", "ready", "needs_confirmation", "archived"]).default("approved"),
        clearConfirmations: z.boolean().default(true),
      },
      annotations: MUTATING,
    },
    async (args) => jsonReply(await approveDeliverable(args, { actorLabel: actor.label, publicUrl: config.publicUrl }))
  );

  // ----- Per-user API tokens & usage telemetry -----
  register(
    "create_api_token",
    {
      title: "Create per-user API token (admin)",
      description: "Issue a revocable per-advisor or per-agent bearer token (fdm_...). Stores only its SHA-256 hash in Postgres and returns the raw token once. Requires an admin token.",
      inputSchema: {
        label: z.string().min(2).max(60).describe("Unique token label, e.g. 'tim-antigravity' or 'advisor-jane'"),
        role: z.enum(["admin", "member", "readonly"]).default("member"),
        advisorEmail: z.string().email().optional().describe("Optional owning advisor email"),
      },
      annotations: MUTATING,
    },
    async (args) => jsonReply(await createApiToken(args, actor))
  );

  register(
    "list_api_tokens",
    {
      title: "List API tokens (admin)",
      description: "List issued per-user/per-agent API tokens with labels, roles, advisor emails, last-used timestamps, and revocation status (never returns token hashes). Requires an admin token.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => jsonReply(await listApiTokens(actor))
  );

  register(
    "revoke_api_token",
    {
      title: "Revoke API token (admin)",
      description: "Immediately revoke an issued per-user/per-agent API token by label. Requires an admin token.",
      inputSchema: {
        label: z.string().min(2).max(60),
      },
      annotations: MUTATING,
    },
    async (args) => jsonReply(await revokeApiToken(args, actor))
  );

  register(
    "get_usage_stats",
    {
      title: "Get MCP usage & cache stats",
      description: "Inspect tool call counts, average latency, top actors, brand cache composition, saved deliverable counts, and search index coverage over the last N days.",
      inputSchema: {
        days: z.number().int().min(1).max(365).default(30),
      },
      annotations: READ_ONLY,
    },
    async (args) => jsonReply(await getUsageStats({ days: args.days }))
  );

  return server;
}
