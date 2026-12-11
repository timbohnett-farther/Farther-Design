# Country flags

239 country flags (flat + shiny styles, 64px) from [FlagsAPI](https://flagsapi.com),
used for any report, deck or dashboard that names or maps a country or region.

- `flat/{CODE}.png` — flat style, e.g. `flat/US.png`
- `shiny/{CODE}.png` — shiny style, e.g. `shiny/US.png`
- `manifest.json` — machine-readable index: `{ code, name }` for every flag on
  disk, plus the URL pattern, styles, sizes and the codes FlagsAPI lists but
  does not actually serve.

## Usage

```
https://flagsapi.com/US/flat/64.png          → assets/flags/flat/US.png
https://flagsapi.com/BE/shiny/64.png         → assets/flags/shiny/BE.png
```

Read `manifest.json` (the `countries` array) to map a country name or ISO code
to a file without guessing. Code is the ISO 3166-1 alpha-2 two-letter code, and
the file is lowercase two letters plus the style, e.g. `assets/flags/flat/us.png`.

## URL pattern (for live/hotlink use, no key required)

`https://flagsapi.com/{country_code}/{style}/{size}.png`

- `country_code` — ISO 3166-1 alpha-2, uppercase (US, GB, BE, JP…)
- `style` — `flat` or `shiny`
- `size` — 16, 24, 32, 48 or 64 (px wide)

The MCP tools `get_country_flag` and `search_countries` (`mcp/src/flags.js`)
apply this same mapping server-side, so any connected AI can resolve a code →
URL → file without reading this directory.

## Coverage and license

- **239 sovereign countries** (flat + shiny). Twelve codes that FlagsAPI lists
  in its docs but does not actually serve return HTTP 500 and are absent here:
  `BL, BQ, BV, GF, GP, HM, IO, PM, SJ, SX, UM, XK` (see `manifest.json`
  `unavailable`).
- **License:** flat and shiny themes provided under MIT licence by GoSquared.
  Fine for internal and client-facing use; retain attribution in a footer or
  README note when publishing externally.
