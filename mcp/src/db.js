// Postgres connection pool and idempotent schema migrations.
// Degrades gracefully to read-only in-memory Git mode when DATABASE_URL is
// unset or Postgres is unreachable.

import pg from "pg";

const { Pool } = pg;

let pool = null;
let ready = false;
let lastError = null;
let extensionsAvailable = { pg_trgm: false, pgcrypto: false, unaccent: false, vector: false };

function shouldUseSsl(url) {
  if (!url) return false;
  if (/sslmode=disable/i.test(url)) return false;
  if (/localhost|127\.0\.0\.1|\.railway\.internal/i.test(url)) return false;
  return true;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS brand_cache (
  lookup_kind  TEXT NOT NULL,
  lookup_key   TEXT NOT NULL,
  source       TEXT NOT NULL,
  available    BOOLEAN NOT NULL DEFAULT true,
  company_name TEXT,
  sector       TEXT,
  logo_url     TEXT,
  payload      JSONB NOT NULL DEFAULT '{}'::jsonb,
  fetched_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at   TIMESTAMPTZ,
  PRIMARY KEY (lookup_kind, lookup_key)
);
CREATE INDEX IF NOT EXISTS idx_brand_cache_expires ON brand_cache (expires_at);

CREATE TABLE IF NOT EXISTS advisors (
  slug                TEXT PRIMARY KEY,
  display_name        TEXT NOT NULL,
  designations        JSONB NOT NULL DEFAULT '[]'::jsonb,
  name_as_published   TEXT NOT NULL,
  title               TEXT,
  email               TEXT,
  phone               TEXT,
  phone_ext           TEXT,
  phone_display       TEXT,
  city                TEXT,
  state               TEXT,
  team_name           TEXT,
  team_url            TEXT,
  team_logo_url       TEXT,
  profile_url         TEXT,
  headshot_url        TEXT,
  headshot_jpg_url    TEXT,
  headshot_square_url TEXT,
  credentials         JSONB NOT NULL DEFAULT '[]'::jsonb,
  active              BOOLEAN NOT NULL DEFAULT true,
  search_tsv          TSVECTOR,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_advisors_email_lower ON advisors (lower(email));
CREATE INDEX IF NOT EXISTS idx_advisors_state_lower ON advisors (lower(state));
CREATE INDEX IF NOT EXISTS idx_advisors_active ON advisors (active);
CREATE INDEX IF NOT EXISTS idx_advisors_tsv ON advisors USING GIN (search_tsv);

CREATE TABLE IF NOT EXISTS advisor_sync_runs (
  id           SERIAL PRIMARY KEY,
  source       TEXT NOT NULL,
  active_count INT NOT NULL DEFAULT 0,
  added        INT NOT NULL DEFAULT 0,
  updated      INT NOT NULL DEFAULT 0,
  deactivated  INT NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'ok',
  error        TEXT,
  synced_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deliverables (
  id                 TEXT PRIMARY KEY,
  slug               TEXT UNIQUE NOT NULL,
  title              TEXT NOT NULL,
  deliverable_type   TEXT NOT NULL DEFAULT 'client-report',
  household_name     TEXT,
  advisor_slug       TEXT,
  advisor_email      TEXT,
  as_of_date         TEXT,
  status             TEXT NOT NULL DEFAULT 'ready',
  confirmation_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  html               TEXT NOT NULL,
  metadata           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by         TEXT NOT NULL DEFAULT 'master',
  approved_by        TEXT,
  approved_at        TIMESTAMPTZ,
  version            INT NOT NULL DEFAULT 1,
  preview_token      TEXT NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_deliverables_advisor ON deliverables (lower(advisor_email));
CREATE INDEX IF NOT EXISTS idx_deliverables_status ON deliverables (status);
CREATE INDEX IF NOT EXISTS idx_deliverables_updated ON deliverables (updated_at DESC);

CREATE TABLE IF NOT EXISTS deliverable_versions (
  id             SERIAL PRIMARY KEY,
  deliverable_id TEXT NOT NULL REFERENCES deliverables(id) ON DELETE CASCADE,
  version        INT NOT NULL,
  status         TEXT NOT NULL,
  html           TEXT NOT NULL,
  metadata       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by     TEXT NOT NULL DEFAULT 'master',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_deliverable_versions_parent ON deliverable_versions (deliverable_id, version DESC);

CREATE TABLE IF NOT EXISTS search_index (
  kind       TEXT NOT NULL,
  item_id    TEXT NOT NULL,
  title      TEXT NOT NULL,
  subtitle   TEXT,
  category   TEXT,
  tags       TEXT NOT NULL DEFAULT '',
  body       TEXT NOT NULL DEFAULT '',
  metadata   JSONB NOT NULL DEFAULT '{}'::jsonb,
  tsv        TSVECTOR,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item_id)
);
CREATE INDEX IF NOT EXISTS idx_search_index_tsv ON search_index USING GIN (tsv);
CREATE INDEX IF NOT EXISTS idx_search_index_kind ON search_index (kind);

CREATE TABLE IF NOT EXISTS api_tokens (
  id            TEXT PRIMARY KEY,
  label         TEXT UNIQUE NOT NULL,
  token_hash    TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'member',
  advisor_email TEXT,
  revoked_at    TIMESTAMPTZ,
  last_used_at  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_api_tokens_hash ON api_tokens (token_hash);

CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  actor_label TEXT NOT NULL DEFAULT 'master',
  tool_name   TEXT NOT NULL,
  args_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
  ok          BOOLEAN NOT NULL DEFAULT true,
  duration_ms INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tool ON audit_logs (tool_name, created_at DESC);
`;

export async function initDb(databaseUrl) {
  if (!databaseUrl) {
    ready = false;
    lastError = "DATABASE_URL not configured";
    return false;
  }
  try {
    pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : false,
    });
    pool.on("error", (err) => {
      // eslint-disable-next-line no-console
      console.error("[db] idle client error:", err.message);
    });

    await pool.query("SELECT 1");

    // Detect installed extensions (Railway installs them at the platform level).
    const extRes = await pool.query("SELECT extname FROM pg_extension");
    const installed = new Set(extRes.rows.map((r) => r.extname));
    for (const ext of Object.keys(extensionsAvailable)) {
      if (!installed.has(ext)) {
        try {
          await pool.query(`CREATE EXTENSION IF NOT EXISTS "${ext}"`);
          installed.add(ext);
        } catch {
          // Non-fatal: continue with whatever extensions are installed.
        }
      }
      extensionsAvailable[ext] = installed.has(ext);
    }

    await pool.query(SCHEMA_SQL);

    // Add trigram GIN indexes when pg_trgm is available for fuzzy matching.
    if (extensionsAvailable.pg_trgm) {
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_search_index_title_trgm ON search_index USING GIN (title gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_search_index_tags_trgm ON search_index USING GIN (tags gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_advisors_name_trgm ON advisors USING GIN (display_name gin_trgm_ops);
      `);
    }

    ready = true;
    lastError = null;
    // eslint-disable-next-line no-console
    console.log(`[db] Postgres connected (extensions: ${Object.entries(extensionsAvailable).filter(([, v]) => v).map(([k]) => k).join(", ") || "none"})`);
    return true;
  } catch (err) {
    ready = false;
    lastError = err?.message || String(err);
    // eslint-disable-next-line no-console
    console.error("[db] Postgres unavailable, falling back to in-memory Git mode:", lastError);
    return false;
  }
}

export function isDbReady() {
  return ready && pool !== null;
}

export function dbStatus() {
  return {
    connected: isDbReady(),
    extensions: extensionsAvailable,
    error: isDbReady() ? null : lastError,
  };
}

export function hasTrgm() {
  return Boolean(extensionsAvailable.pg_trgm);
}

export async function query(sql, params = []) {
  if (!isDbReady()) throw new Error("Database not connected");
  return pool.query(sql, params);
}

export async function withTransaction(fn) {
  if (!isDbReady()) throw new Error("Database not connected");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
    ready = false;
  }
}
