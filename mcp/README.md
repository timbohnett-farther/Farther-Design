# Farther Design MCP

A remote Model Context Protocol server that exposes the **Farther design system**
to agents over Streamable HTTP. It's the "ask the design system" endpoint: tokens,
components, templates, the client-education library, the image bank, the advisor
roster and the official disclosure — all read-only, all validated.

The server reads the design-system content checked out alongside it (`../` from
`mcp/`), so it is always in sync with what is committed to this repo. Image
binaries are not bundled; the tools return direct `raw.githubusercontent.com`
URLs, so any agent can pull a photo on demand.

## Run locally

```bash
cd mcp
npm install
MCP_ACCESS_TOKEN=<a-long-random-token> node src/server.js
```

Then connect any MCP client to `http://localhost:3000/mcp` using
`Authorization: Bearer <token>` (or `x-api-key: <token>`). The server is
stateless, so no session is kept between calls.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `MCP_ACCESS_TOKEN` | — | Shared secret (min 32 chars). Required unless you add OAuth. |
| `PORT` | `3000` | HTTP listen port. |
| `RATE_LIMIT_PER_MINUTE` | `600` | Advisory per-process call cap. |
| `RAW_BASE_URL` | `https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main` | Base for raw image URLs. |
| `LOGO_DEV_SECRET_KEY` | — | Logo.dev secret key (`sk_…`) for `get_brand_by_domain` / `get_brand_by_ticker`. |

## Tools

| Tool | What it returns |
|---|---|
| `get_foundations` | Colors, type, spacing, radii, elevation and motion tokens + brand rules. |
| `get_catalog` | The 65 design cards grouped by category, with preview paths. |
| `list_templates` | Template manifest + template dirs + built client-report templates. |
| `search_pieces` / `get_piece` | Client-education pieces by keyword/series/topic. |
| `search_images` / `image_sources` | The image bank (bank / print / hq) with raw URLs. |
| `search_advisors` / `get_advisor` / `roster_info` | The advisor roster (name, contact, headshots). |
| `get_disclosure` | Verbatim official client disclosure. |
| `list_guidelines` | Paths of every guideline rule file. |
| `read_design_file` | Read a bound, text-only file by path (build rules, routing.json, etc.). |
| `get_brand_by_domain` | Company brand profile (name, description, colors, socials, logo/brandmark URLs) by website domain. |
| `get_brand_by_ticker` | Company brand profile by stock/ETF ticker or ISIN. |
| `get_country_flag` | Country flag image URL (FlagsAPI) by ISO-3166-1 alpha-2 code, with style/size options. |
| `search_countries` | Look up a country code by name. |

## Deploy (Railway)

A `Dockerfile` at the repo root builds the service from the design-system root
(so `mcp/src/ds.js` can reach `library/`, `data/`, `guidelines/` and the image
manifests) while `.dockerignore` keeps the ~1 GB of image binaries out of the
image. Point a Railway service at this repo, set `MCP_ACCESS_TOKEN`, deploy, and
expose the public domain; connect clients to `https://<domain>/mcp`.

## Live deployment

The production server is deployed to Railway under the `Farther-Design-MCP`
project and kept in sync with `main` on every push.

| Item | Value |
|---|---|
| **MCP endpoint** | `https://farther-design-production.up.railway.app/mcp` |
| **Health check** | `https://farther-design-production.up.railway.app/health` |
| **Transport** | Streamable HTTP |
| **Auth** | `Authorization: Bearer <token>` (or `x-api-key: <token>`) |
| **Required accept header** | `application/json, text/event-stream` |

The access token is set as the `MCP_ACCESS_TOKEN` service variable in Railway
(sealed — it cannot be read back from the UI or API). A new token is generated
locally with `openssl rand -hex 32` and set on the service when it rotates.

### Connect a client

Point any MCP client at the endpoint with the bearer token. The server is
stateless and read-only, so a single URL + token works for every client:

```jsonc
{
  "mcpServers": {
    "farther-design": {
      "url": "https://farther-design-production.up.railway.app/mcp",
      "type": "http",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

For clients (like Claude Desktop) that need the transport spelled out via a
stdin bridge, a Streamable HTTP client such as `mcp-remote` or the SDK's
`StreamableHTTPClientTransport` will connect to the same URL.

### Rotating the token

```bash
MCP_ACCESS_TOKEN=$(openssl rand -hex 32) && echo "$MCP_ACCESS_TOKEN"
```

Set the new value on the Railway service; the change deploys automatically and
the old token is immediately rejected.