// Reads configuration from the environment. Nothing here is secret — the design
// system is public content — but a shared access token (or per-user DB token)
// keeps the endpoint from being hit by anyone who finds the URL.

const MIN_TOKEN_LENGTH = 32;

function pick(env, ...names) {
  for (const name of names) {
    const value = env[name]?.trim();
    if (value) return value;
  }
  return "";
}

function positiveInt(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function inferPublicUrl(env, port) {
  const explicit = pick(env, "PUBLIC_URL");
  if (explicit) return explicit.replace(/\/+$/, "");
  const railwayDomain = pick(env, "RAILWAY_PUBLIC_DOMAIN");
  if (railwayDomain) return `https://${railwayDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return `http://localhost:${port}`;
}

export function loadConfig(env = process.env) {
  const accessToken = pick(env, "MCP_ACCESS_TOKEN");
  if (accessToken && accessToken.length < MIN_TOKEN_LENGTH) {
    throw new Error(`MCP_ACCESS_TOKEN must be at least ${MIN_TOKEN_LENGTH} characters`);
  }
  const port = positiveInt(env.PORT, 3000);
  return {
    accessToken,
    databaseUrl: pick(env, "DATABASE_URL"),
    port,
    publicUrl: inferPublicUrl(env, port),
    rateLimitPerMinute: positiveInt(env.RATE_LIMIT_PER_MINUTE, 600),
    // Base for resolving raw image URLs when the binaries aren't bundled.
    rawBaseUrl: pick(env, "RAW_BASE_URL") || "https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main",
    // Logo.dev (https://www.logo.dev). Secret key (sk_…) for live brand lookups.
    logoDevSecretKey: pick(env, "LOGO_DEV_SECRET_KEY"),
    // Sanity CMS settings for live advisor roster sync.
    sanityProjectId: pick(env, "SANITY_PROJECT_ID") || "c4sm4c5k",
    sanityDataset: pick(env, "SANITY_DATASET") || "production",
    sanityApiVersion: pick(env, "SANITY_API_VERSION") || "v2024-01-01",
    advisorSyncIntervalHours: positiveInt(env.ADVISOR_SYNC_INTERVAL_HOURS, 12),
  };
}
