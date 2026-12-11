# Company logos (S&P 500)

Every S&P 500 company's logo, downloaded from the Logo.dev Brand API and labeled
so any AI can resolve ticker → company name → logo file without guessing.

- `{TICKER}.{ext}` — one logo per company, named by ticker (e.g. `AAPL.jpg`,
  `MSFT.jpg`, `BRK.B.jpg`). Extension reflects the real image bytes
  (Logo.dev serves JPEG for most, so files are `.jpg` even though the source
  URL may look like `.png`).
- `manifest.json` — machine-readable index. Each entry keys the ticker to `name`
  (company name), `sector` (GICS), `file`, `ext`, `bytes` and `status`. Read
  this to map a ticker to a company or a company to its logo file.

## Fields in manifest.json

| Field | What it is |
|---|---|
| `ticker` | Stock ticker, e.g. `AAPL` |
| `name` | Company name, e.g. `Apple Inc.` |
| `sector` | GICS sector |
| `file` | The on-disk filename, e.g. `AAPL.jpg` |
| `ext` | The file extension, e.g. `jpg` |
| `bytes` | Downloaded file size |
| `status` | `downloaded` or `not_found` |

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
- Some tickers that Logo.dev does not index by ticker were recovered by their
  primary domain (e.g. `XOM` → `exxonmobil.com`, `BRK.B` → `berkshirehathaway.com`);
  the downloader handles this fallback.
- **One ticker is missing:** `VYLR` (Vylor Inc.), spun off from Corteva and added
  to the S&P 500 on 2026-10-01. It is too new for Logo.dev's index (returns `not_found`).
  Re-run `scripts/download_company_logos.mjs` once Logo.dev has indexed it, or
  source the logo manually.

## Ops caveats (refreshing this set)

- Re-run the downloader with `LOGO_DEV_SECRET_KEY=... node scripts/download_company_logos.mjs`
  to add new or refreshed logos. It is idempotent and resumable; it rebuilds
  `manifest.json` by scanning the directory, so recovered/renamed files stay correct.
- The Logo.dev **free "Community" tier has a hard monthly quota** (the API returns
  `402 out_of_credits` when exhausted). A full 503-ticker refresh consumes most of
  it, so schedule refreshes for the start of the billing window and expect some
  `402`s near the end. Already-downloaded logos on disk are **not** re-fetched, so
  an interrupted or partial run can be resumed without extra quota cost.
- Constituents change regularly (the S&P 500 edits its membership). When the index
  changes, update `data/sp500.json` (the vendored ticker→name→sector list) and
  re-run the downloader to pick up additions.
