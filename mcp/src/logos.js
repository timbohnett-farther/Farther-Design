// Company brand / logo lookups via Logo.dev (https://www.logo.dev).
//
// The Brand API returns a full brand profile (name, description, colors,
// socials, logo and brandmark URLs) from one identifier, authenticated with a
// secret key (sk_…) sent as a bearer token, server-side only. It is the data
// behind the Farther Design MCP's get_brand_by_domain / get_brand_by_ticker
// tools, so any agent connected to the design system can drop a company logo
// or brand palette into a report or deck.
//
// Endpoint: GET https://api.logo.dev/v2/brands?{domain|ticker|isin|crypto|name}=…
// Statuses: 200 (ready) · 202 (not indexed yet, retry) · 404 (not found) · 402 (out of credits)

const API_BASE = "https://api.logo.dev";

// Identifier kind → query parameter name.
const PARAM = { domain: "domain", ticker: "ticker", isin: "isin", crypto: "crypto", name: "name" };

async function fetchBrand(kind, value, secretKey) {
  const param = PARAM[kind];
  const url = `${API_BASE}/v2/brands?${param}=${encodeURIComponent(value)}`;
  try {
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${secretKey}`, "user-agent": "farther-design-mcp/1.0" },
    });
    if (res.status === 401 || res.status === 403) {
      return { available: false, reason: "unauthorized (invalid or inactive LOGO_DEV_SECRET_KEY)" };
    }
    if (res.status === 402) return { available: false, reason: "out of API credits" };
    if (res.status === 404) return { available: false, reason: "no brand found", status: 404 };
    if (res.status === 202) {
      const retryAfter = res.headers.get("retry-after");
      return { available: false, reason: "not indexed yet — retry shortly", status: 202, retryAfter };
    }
    if (!res.ok) return { available: false, reason: `upstream ${res.status}`, status: res.status };
    const json = await res.json();
    return { available: true, data: json.data ?? json, metadata: json.metadata };
  } catch {
    return { available: false, reason: "request failed" };
  }
}

function requireKey(secretKey) {
  if (!secretKey) {
    return { available: false, reason: "LOGO_DEV_SECRET_KEY not configured (secret sk_… key from the Logo.dev dashboard)" };
  }
  return null;
}

export async function getBrandByDomain(domain, secretKey) {
  const blocked = requireKey(secretKey);
  if (blocked) return blocked;
  // Logo.dev lowercases and reduces to the registrable domain; strip protocol,
  // www., path and query to be safe.
  const canonical = String(domain).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  if (!canonical || !canonical.includes(".")) return { available: false, reason: `not a valid domain: '${domain}'` };
  return fetchBrand("domain", canonical, secretKey);
}

export async function getBrandByTicker(symbol, secretKey) {
  const blocked = requireKey(secretKey);
  if (blocked) return blocked;
  const canonical = String(symbol).trim();
  if (!canonical) return { available: false, reason: "empty symbol" };
  // A value that looks like an ISIN (12 chars, letters then digits) should go
  // through the isin endpoint; the LogoKit-style ticker tool accepts both.
  const kind = /^[A-Z]{2}[A-Z0-9]{9}[0-9]$/i.test(canonical) ? "isin" : "ticker";
  return fetchBrand(kind, canonical, secretKey);
}
