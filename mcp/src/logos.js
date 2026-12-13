// Company brand / logo lookups via Logo.dev (https://www.logo.dev) with
// Postgres brand_cache persistence and automatic fallback to the 502 vendored
// S&P 500 logos in assets/company-logos/manifest.json.

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as ds from "./ds.js";
import { isDbReady, query } from "./db.js";

const API_BASE = "https://api.logo.dev";
const PARAM = { domain: "domain", ticker: "ticker", isin: "isin", crypto: "crypto", name: "name" };
const CACHE_TTL_DAYS = 30;
// If Logo.dev returns 402 (out of credits), avoid hammering it for 15 minutes.
const CREDIT_COOLDOWN_MS = 15 * 60 * 1000;
let creditBlockedUntil = 0;

function rawLogoUrl(file) {
  const base = (process.env.RAW_BASE_URL || "https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main").replace(/\/+$/, "");
  return `${base}/assets/company-logos/${file}`;
}

let vendoredCache = null;
function loadVendoredManifest() {
  if (vendoredCache) return vendoredCache;
  const p = resolve(ds.repoRoot(), "assets/company-logos/manifest.json");
  if (!existsSync(p)) {
    vendoredCache = { byTicker: new Map(), list: [] };
    return vendoredCache;
  }
  const parsed = JSON.parse(readFileSync(p, "utf8"));
  const list = (parsed.companies || []).filter((c) => c.ticker && c.file);
  const byTicker = new Map(list.map((c) => [c.ticker.toUpperCase(), c]));
  vendoredCache = { byTicker, list };
  return vendoredCache;
}

function formatVendoredResult(entry, fromDb = false) {
  const logoUrl = entry.logo_url || rawLogoUrl(entry.file);
  return {
    available: true,
    cached: fromDb,
    source: "vendored-sp500",
    data: {
      ticker: entry.ticker || entry.lookup_key?.toUpperCase(),
      name: entry.company_name || entry.name,
      sector: entry.sector || null,
      logo_url: logoUrl,
      file: entry.file || entry.payload?.file || null,
    },
    note: "Served from vendored S&P 500 logo manifest (zero Logo.dev credit usage).",
  };
}

export async function seedBrandCache() {
  if (!isDbReady()) return { seeded: 0 };
  const { list } = loadVendoredManifest();
  if (!list.length) return { seeded: 0 };

  // Bulk-seed any missing vendored S&P 500 tickers without overwriting richer logo.dev rows.
  let seeded = 0;
  for (const c of list) {
    const key = c.ticker.toUpperCase();
    const logoUrl = rawLogoUrl(c.file);
    const res = await query(
      `INSERT INTO brand_cache (lookup_kind, lookup_key, source, available, company_name, sector, logo_url, payload, expires_at)
       VALUES ('ticker', $1, 'vendored', true, $2, $3, $4, $5::jsonb, NULL)
       ON CONFLICT (lookup_kind, lookup_key) DO NOTHING`,
      [key, c.name || null, c.sector || null, logoUrl, JSON.stringify(c)]
    );
    if (res.rowCount > 0) seeded++;
  }
  if (seeded > 0) {
    // eslint-disable-next-line no-console
    console.log(`[logos] Seeded ${seeded} vendored S&P 500 logos into brand_cache`);
  }
  return { seeded, totalVendored: list.length };
}

async function readCache(kind, key) {
  if (!isDbReady()) return null;
  try {
    const res = await query(
      `SELECT * FROM brand_cache
       WHERE lookup_kind = $1 AND lookup_key = $2
         AND (expires_at IS NULL OR expires_at > now())
       LIMIT 1`,
      [kind, key]
    );
    return res.rows[0] || null;
  } catch {
    return null;
  }
}

async function writeCache(kind, key, { source, available, companyName, sector, logoUrl, payload }) {
  if (!isDbReady()) return;
  try {
    await query(
      `INSERT INTO brand_cache (lookup_kind, lookup_key, source, available, company_name, sector, logo_url, payload, fetched_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, now(), now() + ($9 || ' days')::interval)
       ON CONFLICT (lookup_kind, lookup_key) DO UPDATE SET
         source       = EXCLUDED.source,
         available    = EXCLUDED.available,
         company_name = EXCLUDED.company_name,
         sector       = EXCLUDED.sector,
         logo_url     = EXCLUDED.logo_url,
         payload      = EXCLUDED.payload,
         fetched_at   = now(),
         expires_at   = EXCLUDED.expires_at`,
      [kind, key, source, available, companyName || null, sector || null, logoUrl || null, JSON.stringify(payload || {}), String(CACHE_TTL_DAYS)]
    );
  } catch {
    // Non-fatal cache write failure.
  }
}

async function fetchLiveBrand(kind, value, secretKey) {
  if (!secretKey) {
    return { available: false, reason: "LOGO_DEV_SECRET_KEY not configured (secret sk_… key from the Logo.dev dashboard)" };
  }
  if (Date.now() < creditBlockedUntil) {
    return { available: false, reason: "out of API credits (cooldown active)", status: 402 };
  }
  const param = PARAM[kind];
  const url = `${API_BASE}/v2/brands?${param}=${encodeURIComponent(value)}`;
  try {
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${secretKey}`, "user-agent": "farther-design-mcp/2.0" },
    });
    if (res.status === 401 || res.status === 403) {
      return { available: false, reason: "unauthorized (invalid or inactive LOGO_DEV_SECRET_KEY)" };
    }
    if (res.status === 402) {
      creditBlockedUntil = Date.now() + CREDIT_COOLDOWN_MS;
      return { available: false, reason: "out of API credits", status: 402 };
    }
    if (res.status === 404) return { available: false, reason: "no brand found", status: 404 };
    if (res.status === 202) {
      const retryAfter = res.headers.get("retry-after");
      return { available: false, reason: "not indexed yet — retry shortly", status: 202, retryAfter };
    }
    if (!res.ok) return { available: false, reason: `upstream ${res.status}`, status: res.status };
    const json = await res.json();
    const data = json.data ?? json;
    await writeCache(kind, kind === "ticker" ? value.toUpperCase() : value.toLowerCase(), {
      source: "logo.dev",
      available: true,
      companyName: data?.name || null,
      sector: data?.industry || data?.sector || null,
      logoUrl: data?.logo_url || data?.logos?.[0]?.url || null,
      payload: { data, metadata: json.metadata },
    });
    return { available: true, cached: false, source: "logo.dev", data, metadata: json.metadata };
  } catch {
    return { available: false, reason: "request failed" };
  }
}

export async function getBrandByDomain(domain, secretKey) {
  const canonical = String(domain).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  if (!canonical || !canonical.includes(".")) return { available: false, reason: `not a valid domain: '${domain}'` };

  const cached = await readCache("domain", canonical);
  if (cached && cached.source === "logo.dev" && cached.available) {
    return { available: true, cached: true, source: "logo.dev", ...cached.payload };
  }
  return fetchLiveBrand("domain", canonical, secretKey);
}

export async function getBrandByTicker(symbol, secretKey) {
  const canonical = String(symbol).trim();
  if (!canonical) return { available: false, reason: "empty symbol" };
  const kind = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/i.test(canonical) ? "isin" : "ticker";
  const key = canonical.toUpperCase();

  // 1. Check Postgres cache first (full Logo.dev hit returns immediately).
  const cached = await readCache(kind, key);
  if (cached && cached.source === "logo.dev" && cached.available) {
    return { available: true, cached: true, source: "logo.dev", ...cached.payload };
  }

  // 2. Try live Logo.dev API if key is set and not on 402 cooldown.
  const live = await fetchLiveBrand(kind, canonical, secretKey);
  if (live.available) return live;

  // 3. Fallback to vendored S&P 500 logo (Postgres row or local manifest).
  if (cached && cached.source === "vendored") {
    return formatVendoredResult(cached, true);
  }
  if (kind === "ticker") {
    const vendored = loadVendoredManifest().byTicker.get(key);
    if (vendored) return formatVendoredResult(vendored, false);
  }
  return live;
}
