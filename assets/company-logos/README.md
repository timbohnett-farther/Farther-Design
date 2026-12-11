# Company logos (S&P 500)

Every S&P 500 company's logo, downloaded from the Logo.dev Brand API and labeled
so any AI can resolve ticker → company name → logo file without guessing.

- `{TICKER}.{ext}` — one logo per company, named by ticker (e.g. `AAPL.jpg`,
  `MSFT.jpg`, `BRK.B.jpg`). Extension reflects the real image bytes
  (Logo.dev serves JPEG for most, so files are `.jpg` even though the source
  URL may look like `.png`).
- `manifest.json` — machine-readable index. Each entry keys the ticker to `name`
  (company name), `sector` (GICS), `logo_url`, `domain`, `file`, `bytes` and
  `status`. Read this to map a ticker to a company or a company to its logo file.

## Fields in manifest.json

| Field | What it is |
|---|---|
| `ticker` | Stock ticker, e.g. `AAPL` |
| `name` | Company name, e.g. `Apple Inc.` |
| `sector` | GICS sector |
| `file` | The on-disk filename, e.g. `AAPL.jpg` |
| `logo_url` | Source URL on `img.logo.dev` (CDN) |
| `domain` | The brand's primary domain |
| `bytes` | Downloaded file size |
| `status` | `downloaded` or a reason it is missing (`not_found`, per-ticker fallback) |

## Live lookups (no download needed)

For a logo not on disk, or a fresh/live copy, use the MCP brand tools
(`mcp/src/logos.js` → `get_brand_by_ticker` / `get_brand_by_domain`, backed by
Logo.dev's Brand API). They return the same shape as the manifest plus colors,
socials and description.

## License

Source: [Logo.dev](https://logo.dev) free "Community" tier. Logos are the
respective companies' trademarks; use them only to identify the company, and
retain Logo.dev attribution on public/client-facing work per their terms.

## Notes

- Two tickers map to Alphabet (`GOOGL` Class A, `GOOG` Class C) and give the
  same logo; keep both since the index lists both share classes.
- A handful of tickers were not indexed by ticker and resolved by company name
  (e.g. `XOM` → ExxonMobil); the manifest's `domain` records the resolved brand.
