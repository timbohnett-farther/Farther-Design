# Farther Design MCP (v2.0)

A hybrid Git + Postgres remote Model Context Protocol server exposing the **Farther design system** over Streamable HTTP:

* **Git (in-memory, sub-ms):** design tokens (`colors_and_type.css`), 65 catalog cards, 13 template families + 32 built client reports, JS chart/infographic helpers, guidelines, and verbatim SEC disclosures.
* **Postgres (`DATABASE_URL`, optional with graceful fallback):**
  1. **Brand / Ticker Cache (`brand_cache`):** caches Logo.dev lookups (30-day TTL) and seeds all **502 vendored S&P 500 logos** (`assets/company-logos/manifest.json`) as an automatic fallback when Logo.dev credits are exhausted.
  2. **Live Advisor Roster (`advisors` + `advisor_sync_runs`):** syncs active Farther advisors directly from Sanity CMS (`sync_advisors` tool + periodic 12h background refresh) with zero Git commit churn or container redeploys.
  3. **Hosted Deliverables & Previews (`deliverables` + `deliverable_versions`):** persists finished HTML reports/decks with automatic version history, `"Advisor confirmation required"` detection, approval status, and token-gated preview URLs (`GET /preview/:slug?token=...`).
  4. **Ranked Full-Text + Fuzzy Search (`search_index`):** indexes pieces, images, templates, and cards with Postgres `tsvector` + `pg_trgm` on startup for natural-language `smart_search` and improved `search_pieces` / `search_images`.
  5. **Per-User API Tokens & Telemetry (`api_tokens` + `audit_logs`):** supports revocable per-advisor/per-agent tokens (`fdm_...`, SHA-256 hashed) alongside the master `MCP_ACCESS_TOKEN`, plus tool usage/latency analytics (`get_usage_stats`).

## Run locally

```bash
cd mcp
npm install
MCP_ACCESS_TOKEN=$(openssl rand -hex 32) DATABASE_URL=postgres://... node src/server.js
```

When `DATABASE_URL` is omitted, the server still starts cleanly in read-only Git mode.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `MCP_ACCESS_TOKEN` | — | Master admin bearer secret (min 32 chars). |
| `DATABASE_URL` | — | Railway Postgres connection string. Enables caching, live Sanity roster, deliverables, `smart_search`, per-user tokens, and telemetry. |
| `PORT` | `3000` | HTTP listen port. |
| `PUBLIC_URL` | `https://$RAILWAY_PUBLIC_DOMAIN` | Base URL used when generating `previewUrl` links. |
| `RAW_BASE_URL` | `https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main` | Base for raw GitHub image & vendored logo URLs. |
| `LOGO_DEV_SECRET_KEY` | — | Logo.dev secret key (`sk_…`) for live `get_brand_by_domain` / `get_brand_by_ticker` lookups. |
| `ADVISOR_SYNC_INTERVAL_HOURS` | `12` | Background Sanity CMS advisor sync interval when Postgres is connected. |

## Tools (27 total)

### Design System, Assets & Compliance (17 tools)
* `get_foundations`, `get_catalog`, `list_templates`, `list_guidelines`, `read_design_file`
* `search_pieces`, `get_piece`, `search_images`, `image_sources`
* `search_advisors`, `get_advisor`, `roster_info`
* `get_disclosure`
* `get_brand_by_domain`, `get_brand_by_ticker` *(Postgres cached + 502 S&P 500 fallback)*
* `get_country_flag`, `search_countries`

### Postgres-Powered Enhancements (10 tools)
* `smart_search` — cross-catalog ranked natural-language & fuzzy search across pieces, templates, images, and design cards.
* `sync_advisors` — pull fresh active advisors directly from Sanity CMS into Postgres (with 15% drop safety guard).
* `save_deliverable`, `get_deliverable`, `list_deliverables`, `approve_deliverable` — versioned HTML deliverable storage, confirmation tracking, approval workflow, and shareable `/preview/:slug?token=...` URLs.
* `create_api_token`, `list_api_tokens`, `revoke_api_token` — admin-only per-user/per-agent token lifecycle (`fdm_...`).
* `get_usage_stats` — tool call volume, latency, top actors, brand cache composition, deliverable counts, and search index stats.

## Live deployment (Railway)

| Item | Value |
|---|---|
| **MCP endpoint** | `https://farther-design-production.up.railway.app/mcp` |
| **Health check** | `https://farther-design-production.up.railway.app/health` |
| **Hosted preview** | `https://farther-design-production.up.railway.app/preview/<slug>?token=<preview_token>` |
| **Transport** | Streamable HTTP (`Authorization: Bearer <token>` or `x-api-key: <token>`) |
