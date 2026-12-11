// Reads configuration from the environment. Nothing here is secret — the design
// system is public content — but a shared access token keeps the endpoint from
// being hit by anyone who finds the URL.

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

export function loadConfig(env = process.env) {
  const accessToken = pick(env, "MCP_ACCESS_TOKEN");
  if (accessToken && accessToken.length < MIN_TOKEN_LENGTH) {
    throw new Error(`MCP_ACCESS_TOKEN must be at least ${MIN_TOKEN_LENGTH} characters`);
  }
  return {
    accessToken,
    port: positiveInt(env.PORT, 3000),
    rateLimitPerMinute: positiveInt(env.RATE_LIMIT_PER_MINUTE, 600),
    // Base for resolving raw image URLs when the binaries aren't bundled.
    rawBaseUrl: pick(env, "RAW_BASE_URL", "https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main"),
    // Logo.dev (https://www.logo.dev). The Brand API requires a secret key
    // (sk_…), sent server-side as a bearer token; the publishable (pk_) key is
    // only for img.logo.dev CDN URLs in browsers. Optional — the brand tools
    // return a "not configured" note when the key is absent.
    logoDevSecretKey: pick(env, "LOGO_DEV_SECRET_KEY"),
  };
}