// Multi-token bearer authentication (master MCP_ACCESS_TOKEN + Postgres
// api_tokens table) and non-blocking audit telemetry.

import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { isDbReady, query } from "./db.js";

const sha256Buf = (s) => createHash("sha256").update(String(s)).digest();
const sha256Hex = (s) => createHash("sha256").update(String(s)).digest("hex");

function matchesMaster(candidate, expected) {
  if (!candidate || !expected) return false;
  return timingSafeEqual(sha256Buf(candidate), sha256Buf(expected));
}

export function extractBearer(req) {
  const header = req.get("authorization");
  if (header?.startsWith("Bearer ")) return header.slice(7).trim();
  return req.get("x-api-key")?.trim() || undefined;
}

export async function authenticateRequest(req, config) {
  const token = extractBearer(req);
  if (!token) return null;

  // 1. Master env token always works as admin (even if Postgres is down).
  if (matchesMaster(token, config.accessToken)) {
    return { label: "master", role: "admin", advisorEmail: null };
  }

  // 2. Per-user / per-agent tokens stored in Postgres api_tokens.
  if (!isDbReady()) return null;
  try {
    const hash = sha256Hex(token);
    const res = await query(
      `SELECT id, label, role, advisor_email
       FROM api_tokens
       WHERE token_hash = $1 AND revoked_at IS NULL
       LIMIT 1`,
      [hash]
    );
    const row = res.rows[0];
    if (!row) return null;
    // Update last_used_at asynchronously (non-blocking).
    query("UPDATE api_tokens SET last_used_at = now() WHERE id = $1", [row.id]).catch(() => {});
    return { label: row.label, role: row.role, advisorEmail: row.advisor_email };
  } catch {
    return null;
  }
}

export async function createApiToken({ label, role = "member", advisorEmail = null }, actor) {
  if (actor?.role !== "admin") {
    return { ok: false, error: "Only admin tokens can issue new API tokens." };
  }
  if (!isDbReady()) {
    return { ok: false, error: "Postgres is not connected; per-user tokens require DATABASE_URL." };
  }
  const cleanLabel = String(label || "").trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  if (!cleanLabel) return { ok: false, error: "label is required" };
  const safeRole = ["admin", "member", "readonly"].includes(role) ? role : "member";

  const rawToken = `fdm_${randomBytes(32).toString("hex")}`;
  const hash = sha256Hex(rawToken);
  const id = randomUUID();

  try {
    await query(
      `INSERT INTO api_tokens (id, label, token_hash, role, advisor_email)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, cleanLabel, hash, safeRole, advisorEmail ? advisorEmail.trim().toLowerCase() : null]
    );
    return {
      ok: true,
      id,
      label: cleanLabel,
      role: safeRole,
      advisorEmail: advisorEmail ? advisorEmail.trim().toLowerCase() : null,
      token: rawToken,
      warning: "Save this token now — only its SHA-256 hash is stored and it cannot be shown again.",
    };
  } catch (err) {
    if (err.code === "23505") return { ok: false, error: `Token label '${cleanLabel}' already exists.` };
    return { ok: false, error: err.message };
  }
}

export async function listApiTokens(actor) {
  if (actor?.role !== "admin") {
    return { ok: false, error: "Only admin tokens can list API tokens." };
  }
  if (!isDbReady()) return { ok: false, error: "Postgres is not connected.", tokens: [] };
  const res = await query(
    `SELECT id, label, role, advisor_email, revoked_at, last_used_at, created_at
     FROM api_tokens
     ORDER BY created_at DESC`
  );
  return { ok: true, tokens: res.rows };
}

export async function revokeApiToken({ label }, actor) {
  if (actor?.role !== "admin") {
    return { ok: false, error: "Only admin tokens can revoke API tokens." };
  }
  if (!isDbReady()) return { ok: false, error: "Postgres is not connected." };
  const res = await query(
    `UPDATE api_tokens SET revoked_at = now()
     WHERE label = $1 AND revoked_at IS NULL
     RETURNING id, label, revoked_at`,
    [String(label || "").trim().toLowerCase()]
  );
  if (!res.rows[0]) return { ok: false, error: `Active token '${label}' not found.` };
  return { ok: true, revoked: res.rows[0] };
}

function sanitizeArgs(args) {
  if (!args || typeof args !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(args)) {
    if (k === "html") {
      out.htmlLength = typeof v === "string" ? v.length : 0;
    } else if (typeof v === "string" && v.length > 200) {
      out[k] = `${v.slice(0, 200)}…`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function logToolCall({ actorLabel = "master", toolName, args, ok = true, durationMs = 0 }) {
  if (!isDbReady()) return;
  query(
    `INSERT INTO audit_logs (actor_label, tool_name, args_json, ok, duration_ms)
     VALUES ($1, $2, $3::jsonb, $4, $5)`,
    [actorLabel, toolName, JSON.stringify(sanitizeArgs(args)), Boolean(ok), Math.max(0, Math.round(durationMs))]
  ).catch(() => {});
}

export async function getUsageStats({ days = 30 } = {}) {
  if (!isDbReady()) {
    return { ok: false, error: "Postgres is not connected; usage telemetry requires DATABASE_URL." };
  }
  const safeDays = Math.min(Math.max(Number(days) || 30, 1), 365);
  const [summary, topTools, topActors, brandCache, deliverables, searchIdx] = await Promise.all([
    query(
      `SELECT count(*)::int AS total_calls,
              count(*) FILTER (WHERE ok)::int AS ok_calls,
              round(avg(duration_ms))::int AS avg_duration_ms
       FROM audit_logs
       WHERE created_at >= now() - ($1 || ' days')::interval`,
      [String(safeDays)]
    ),
    query(
      `SELECT tool_name, count(*)::int AS calls, round(avg(duration_ms))::int AS avg_ms
       FROM audit_logs
       WHERE created_at >= now() - ($1 || ' days')::interval
       GROUP BY tool_name
       ORDER BY calls DESC
       LIMIT 15`,
      [String(safeDays)]
    ),
    query(
      `SELECT actor_label, count(*)::int AS calls
       FROM audit_logs
       WHERE created_at >= now() - ($1 || ' days')::interval
       GROUP BY actor_label
       ORDER BY calls DESC
       LIMIT 15`,
      [String(safeDays)]
    ),
    query("SELECT source, count(*)::int AS count FROM brand_cache GROUP BY source ORDER BY count DESC"),
    query("SELECT status, count(*)::int AS count FROM deliverables GROUP BY status ORDER BY count DESC"),
    query("SELECT kind, count(*)::int AS count FROM search_index GROUP BY kind ORDER BY count DESC"),
  ]);

  return {
    ok: true,
    windowDays: safeDays,
    summary: summary.rows[0],
    topTools: topTools.rows,
    topActors: topActors.rows,
    brandCache: brandCache.rows,
    deliverables: deliverables.rows,
    searchIndex: searchIdx.rows,
  };
}
