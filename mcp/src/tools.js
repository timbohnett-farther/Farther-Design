// Tool catalog. Every tool is a fixed, validated, read-only question over the
// design-system content. No generic passthrough.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod";
import * as ds from "./ds.js";
import { getBrandByDomain, getBrandByTicker } from "./logos.js";
import { getCountryFlag, searchCountries } from "./flags.js";

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };

export function buildServer(config = {}) {
  const server = new McpServer({ name: "farther-design", version: "1.0.0" });

  // ----- Foundations -----
  server.registerTool(
    "get_foundations",
    {
      title: "Design foundations",
      description: "Colors, type, spacing, radii, elevation and motion tokens parsed from colors_and_type.css, plus the written brand rules header. The single source for any Farther visual decision.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.getFoundations()) }] })
  );

  // ----- Catalog -----
  server.registerTool(
    "get_catalog",
    {
      title: "Design cards catalog",
      description: "The 65 design-system cards grouped by category (Brand, Colors, Type, Spacing, Components, Charts, Infographics, Imagery, Reports, Slides, Email, etc.) with their preview file paths.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.getCatalog()) }] })
  );

  // ----- Templates -----
  server.registerTool(
    "list_templates",
    {
      title: "List templates",
      description: "Design templates: the template manifest (intents, signals, inputs) from library/templates.json, the template directories, and the built client-report templates with their source files.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.getTemplates()) }] })
  );

  // ----- Pieces (client education library) -----
  server.registerTool(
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
    async (args) => ({ content: [{ type: "text", text: JSON.stringify(ds.searchPieces(args.query, args.series, args.topic, args.limit)) }] })
  );

  server.registerTool(
    "get_piece",
    {
      title: "Get one piece",
      description: "Look up a single piece by id or title (exact first, then partial) to see its full metadata, rules and related pieces.",
      inputSchema: { name: z.string().min(1).max(80) },
      annotations: READ_ONLY,
    },
    async (args) => ({ content: [{ type: "text", text: JSON.stringify(ds.getPiece(args.name)) }] })
  );

  // ----- Images -----
  server.registerTool(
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
    async (args) => ({ content: [{ type: "text", text: JSON.stringify(ds.searchImages(args.query, args.source, args.category, args.limit)) }] })
  );

  server.registerTool(
    "image_sources",
    {
      title: "Image source summary",
      description: "Counts and categories for the brand bank, print masters and HQ photo library.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.imageSources()) }] })
  );

  // ----- Advisors -----
  server.registerTool(
    "search_advisors",
    {
      title: "Search advisor roster",
      description: "Find advisors by name, email, city, team or title; optional state or team filter. Returns name, designations, title, contact, location, team, profile URL and headshot URLs.",
      inputSchema: {
        query: z.string().max(80).optional().describe("Name, email, city, team or title"),
        state: z.string().length(2).optional().describe("Two-letter state code"),
        team: z.string().max(80).optional(),
        limit: z.number().int().min(1).max(50).default(30),
      },
      annotations: READ_ONLY,
    },
    async (args) => ({ content: [{ type: "text", text: JSON.stringify(ds.searchAdvisors(args.query, args.state, args.team, args.limit)) }] })
  );

  server.registerTool(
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
    async (args) => ({ content: [{ type: "text", text: JSON.stringify(ds.getAdvisor(args)) }] })
  );

  server.registerTool(
    "roster_info",
    {
      title: "Roster status",
      description: "Roster metadata: last changed timestamp, active advisor count, and source note.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.rosterMeta()) }] })
  );

  // ----- Disclosure / guidelines -----
  server.registerTool(
    "get_disclosure",
    {
      title: "Official client disclosure",
      description: "The verbatim official client disclosure (single source of truth) with full and condensed forms and placement rules.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: ds.getDisclosure() }] })
  );

  server.registerTool(
    "list_guidelines",
    {
      title: "List guideline files",
      description: "Paths of every guidelines file (client report/deck, compliance, one-pager, report inputs, IPS, etc.).",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(ds.listGuidelines()) }] })
  );

  // ----- Guarded file read -----
  server.registerTool(
    "read_design_file",
    {
      title: "Read a design file",
      description: "Read the content of a design-system text file (markdown, css, json, html, js, csv) by repo-relative path. Great for pulling build rules, templates, or the image-rules/routing/signals JSON. Refuses binaries, dotfiles, and the raw advisor roster (use the advisor tools instead).",
      inputSchema: { path: z.string().min(1).max(200) },
      annotations: READ_ONLY,
    },
    async (args) => {
      const r = ds.readDesignFile(args.path);
      return { content: [{ type: "text", text: r?.error ? JSON.stringify(r) : r.content }] };
    }
  );

  // ----- Company logos + brand data (Logo.dev) -----
  server.registerTool(
    "get_brand_by_domain",
    {
      title: "Company brand by domain",
      description: "Look up a company's brand profile (name, description, brand colors, social profiles, logo and brandmark URLs) by website domain via Logo.dev. Subdomains, www., protocol and paths are normalized. Returns the Logo.dev Brand record; a 202 means the brand is still indexing (retry shortly).",
      inputSchema: {
        domain: z.string().min(1).max(200).describe("Website domain, e.g. 'stripe.com' or 'apple.com'."),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const r = await getBrandByDomain(args.domain, config.logoDevSecretKey);
      return { content: [{ type: "text", text: JSON.stringify(r) }] };
    }
  );

  server.registerTool(
    "get_brand_by_ticker",
    {
      title: "Company brand by ticker",
      description: "Look up a company's brand profile (name, description, brand colors, social profiles, logo and brandmark URLs) by a stock/ETF ticker (AAPL), ISIN, or other security identifier via Logo.dev. Case-insensitive; a bare symbol resolves against US exchanges (add an exchange suffix like '7203.T' for others).",
      inputSchema: {
        symbol: z.string().min(1).max(40).describe("Stock/ETF ticker (NVDA), or an ISIN (US0378331005)."),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const r = await getBrandByTicker(args.symbol, config.logoDevSecretKey);
      return { content: [{ type: "text", text: JSON.stringify(r) }] };
    }
  );

  // ----- Country flags (FlagsAPI) -----
  server.registerTool(
    "get_country_flag",
    {
      title: "Country flag",
      description: "Build a country flag image URL via FlagsAPI (https://flagsapi.com/{code}/{style}/{size}.png). No API key needed. Use for any report or deck that references a country. Style 'flat' or 'shiny'; sizes 16/24/32/48/64 px.",
      inputSchema: {
        code: z.string().min(2).max(2).describe("ISO 3166-1 alpha-2 country code, e.g. 'US', 'GB', 'BE'."),
        style: z.enum(["flat", "shiny"]).optional().describe("Flag style. Default 'flat'."),
        size: z.number().int().refine((n) => [16, 24, 32, 48, 64].includes(n)).optional().describe("Width in px (16/24/32/48/64). Default 64."),
        verify: z.boolean().optional().describe("HEAD-check the URL and report whether the flag image actually resolves (default false)."),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const r = await getCountryFlag({ code: args.code, style: args.style, size: args.size, verify: args.verify });
      return { content: [{ type: "text", text: JSON.stringify(r) }] };
    }
  );

  server.registerTool(
    "search_countries",
    {
      title: "Search countries",
      description: "Search the country-code lookup table by name (or code) to find the ISO 3166-1 alpha-2 code for a country, region or territory that FlagsAPI serves.",
      inputSchema: {
        query: z.string().min(1).max(60).optional().describe("Country name fragment or a 2-letter code, e.g. 'united', 'kingdom', 'GB'."),
      },
      annotations: READ_ONLY,
    },
    async (args) => {
      const r = searchCountries(args.query || "");
      return { content: [{ type: "text", text: JSON.stringify(r) }] };
    }
  );

  return server;
}