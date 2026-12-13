// Postgres-backed live advisor roster with Sanity CMS sync and automatic
// fallback to the vendored data/advisors.json file.

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import * as ds from "./ds.js";
import { isDbReady, hasTrgm, query, withTransaction } from "./db.js";

const HEADSHOT_JPG_PARAMS = "fm=jpg&q=90";
const HEADSHOT_SQUARE_PARAMS = "w=600&h=600&fit=crop&fm=jpg&q=85";
const NAME_SUFFIXES = new Set(["jr", "jr.", "sr", "sr.", "ii", "iii", "iv"]);
const MAX_DROP_RATIO = 0.15;
const MIN_ADVISORS = 50;

function splitName(fullName) {
  const parts = String(fullName || "").split(",").map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { displayName: "", designations: [] };
  const suffixes = [];
  const designations = [];

  const baseTokens = parts[0].split(/\s+/).filter(Boolean);
  while (baseTokens.length > 1 && /[®™]/.test(baseTokens[baseTokens.length - 1])) {
    designations.unshift(baseTokens.pop());
  }
  const base = baseTokens.join(" ");

  for (const part of parts.slice(1)) {
    for (const token of part.split(/\s+/).filter(Boolean)) {
      if (NAME_SUFFIXES.has(token.toLowerCase())) suffixes.push(token);
      else designations.push(token);
    }
  }
  const displayName = suffixes.length ? `${base}, ${suffixes.join(" ")}` : base;
  return { displayName, designations };
}

function normalizePhone(raw) {
  if (!raw || !String(raw).trim()) return { phone: null, phoneExt: null, phoneDisplay: null };
  const trimmed = String(raw).trim();
  const extMatch = trimmed.match(/(?:#|ext\.?|x)\s*(\d+)\s*$/i);
  const phoneExt = extMatch ? extMatch[1] : null;
  const main = extMatch ? trimmed.slice(0, extMatch.index) : trimmed;
  let digits = main.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) digits = digits.slice(1);
  if (digits.length !== 10) return { phone: trimmed, phoneExt: null, phoneDisplay: trimmed };
  const phone = `+1${digits}`;
  let phoneDisplay = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  if (phoneExt) phoneDisplay += ` ext. ${phoneExt}`;
  return { phone, phoneExt, phoneDisplay };
}

function withParams(url, params) {
  if (!url) return null;
  return url + (url.includes("?") ? "&" : "?") + params;
}

function cleanSanityAdvisor(raw) {
  const name = String(raw.name || "").trim();
  const { displayName, designations } = splitName(name);
  const { phone, phoneExt, phoneDisplay } = normalizePhone(raw.phone);
  const profileUrl = raw.profileUrl || null;
  const headshotUrl = raw.headshotUrl || null;
  const team = raw.team || null;
  const slug = profileUrl ? profileUrl.replace(/\/+$/, "").split("/").pop() : null;
  return {
    slug,
    displayName,
    designations,
    nameAsPublished: name,
    title: raw.title || null,
    email: raw.email || null,
    phone,
    phoneExt,
    phoneDisplay,
    city: raw.city || null,
    state: raw.state || null,
    team: team ? { name: team.name || null, url: team.url || null, logoUrl: team.logoUrl || null } : null,
    profileUrl,
    headshotUrl,
    headshotJpgUrl: withParams(headshotUrl, HEADSHOT_JPG_PARAMS),
    headshotSquareUrl: withParams(headshotUrl, HEADSHOT_SQUARE_PARAMS),
    credentials: Array.isArray(raw.credentials) ? raw.credentials : [],
  };
}

function rowToAdvisor(r) {
  return {
    displayName: r.display_name,
    designations: r.designations || [],
    nameAsPublished: r.name_as_published,
    title: r.title,
    email: r.email,
    phone: r.phone,
    phoneDisplay: r.phone_display,
    city: r.city,
    state: r.state,
    team: r.team_name,
    teamUrl: r.team_url,
    profileUrl: r.profile_url,
    headshotUrl: r.headshot_url,
    headshotJpgUrl: r.headshot_jpg_url,
    headshotSquareUrl: r.headshot_square_url,
    credentials: r.credentials || [],
    slug: r.slug,
  };
}

async function upsertAdvisors(advisors, source = "seed") {
  return withTransaction(async (client) => {
    const existingRes = await client.query("SELECT slug, active FROM advisors");
    const existing = new Map(existingRes.rows.map((r) => [r.slug, r.active]));
    const incomingSlugs = new Set();
    let added = 0;
    let updated = 0;

    for (const a of advisors) {
      if (!a.slug) continue;
      incomingSlugs.add(a.slug);
      const isNew = !existing.has(a.slug);
      const teamName = a.team?.name ?? (typeof a.team === "string" ? a.team : null);
      const teamUrl = a.team?.url ?? a.teamUrl ?? null;
      const teamLogoUrl = a.team?.logoUrl ?? null;
      const searchText = [
        a.displayName,
        a.nameAsPublished,
        a.email,
        a.title,
        a.city,
        a.state,
        teamName,
        ...(a.designations || []),
      ]
        .filter(Boolean)
        .join(" ");

      await client.query(
        `INSERT INTO advisors (
           slug, display_name, designations, name_as_published, title, email,
           phone, phone_ext, phone_display, city, state,
           team_name, team_url, team_logo_url, profile_url,
           headshot_url, headshot_jpg_url, headshot_square_url,
           credentials, active, search_tsv, updated_at
         ) VALUES (
           $1, $2, $3::jsonb, $4, $5, $6,
           $7, $8, $9, $10, $11,
           $12, $13, $14, $15,
           $16, $17, $18,
           $19::jsonb, true, to_tsvector('english', $20), now()
         )
         ON CONFLICT (slug) DO UPDATE SET
           display_name        = EXCLUDED.display_name,
           designations        = EXCLUDED.designations,
           name_as_published   = EXCLUDED.name_as_published,
           title               = EXCLUDED.title,
           email               = EXCLUDED.email,
           phone               = EXCLUDED.phone,
           phone_ext           = EXCLUDED.phone_ext,
           phone_display       = EXCLUDED.phone_display,
           city                = EXCLUDED.city,
           state               = EXCLUDED.state,
           team_name           = EXCLUDED.team_name,
           team_url            = EXCLUDED.team_url,
           team_logo_url       = EXCLUDED.team_logo_url,
           profile_url         = EXCLUDED.profile_url,
           headshot_url        = EXCLUDED.headshot_url,
           headshot_jpg_url    = EXCLUDED.headshot_jpg_url,
           headshot_square_url = EXCLUDED.headshot_square_url,
           credentials         = EXCLUDED.credentials,
           active              = true,
           search_tsv          = EXCLUDED.search_tsv,
           updated_at          = now()`,
        [
          a.slug,
          a.displayName,
          JSON.stringify(a.designations || []),
          a.nameAsPublished,
          a.title || null,
          a.email || null,
          a.phone || null,
          a.phoneExt || null,
          a.phoneDisplay || null,
          a.city || null,
          a.state || null,
          teamName,
          teamUrl,
          teamLogoUrl,
          a.profileUrl || null,
          a.headshotUrl || null,
          a.headshotJpgUrl || null,
          a.headshotSquareUrl || null,
          JSON.stringify(a.credentials || []),
          searchText,
        ]
      );
      if (isNew) added++;
      else updated++;
    }

    let deactivated = 0;
    for (const [slug, wasActive] of existing.entries()) {
      if (wasActive && !incomingSlugs.has(slug)) {
        await client.query("UPDATE advisors SET active = false, updated_at = now() WHERE slug = $1", [slug]);
        deactivated++;
      }
    }

    await client.query(
      `INSERT INTO advisor_sync_runs (source, active_count, added, updated, deactivated, status)
       VALUES ($1, $2, $3, $4, $5, 'ok')`,
      [source, incomingSlugs.size, added, updated, deactivated]
    );

    return { activeCount: incomingSlugs.size, added, updated, deactivated };
  });
}

export async function seedAdvisorsIfEmpty() {
  if (!isDbReady()) return { seeded: false, reason: "db not ready" };
  const countRes = await query("SELECT count(*)::int AS c FROM advisors");
  if (countRes.rows[0].c > 0) {
    return { seeded: false, existing: countRes.rows[0].c };
  }
  const filePath = resolve(ds.repoRoot(), "data/advisors.json");
  if (!existsSync(filePath)) return { seeded: false, reason: "data/advisors.json missing" };
  const parsed = JSON.parse(readFileSync(filePath, "utf8"));
  const list = parsed.advisors || [];
  const stats = await upsertAdvisors(list, "seed");
  // eslint-disable-next-line no-console
  console.log(`[advisors] Seeded ${stats.activeCount} advisors from data/advisors.json`);
  return { seeded: true, ...stats };
}

export async function syncAdvisorsFromSanity(config, { force = false } = {}) {
  if (!isDbReady()) {
    return { ok: false, error: "Postgres is not connected; cannot persist live Sanity sync." };
  }
  const groqPath = resolve(ds.repoRoot(), "scripts/advisors.groq");
  if (!existsSync(groqPath)) {
    return { ok: false, error: "scripts/advisors.groq not found in repository." };
  }
  const groq = readFileSync(groqPath, "utf8").trim();
  const projectId = config.sanityProjectId || "c4sm4c5k";
  const dataset = config.sanityDataset || "production";
  const apiVersion = config.sanityApiVersion || "v2024-01-01";
  const url = `https://${projectId}.apicdn.sanity.io/${apiVersion}/data/query/${dataset}?query=${encodeURIComponent(groq)}`;

  let rawList;
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "farther-design-mcp/2.0", accept: "application/json" },
    });
    if (!res.ok) throw new Error(`Sanity HTTP ${res.status}`);
    const body = await res.json();
    if (!Array.isArray(body.result)) throw new Error("Unexpected Sanity response shape");
    rawList = body.result;
  } catch (err) {
    await query(
      "INSERT INTO advisor_sync_runs (source, status, error) VALUES ('sanity', 'error', $1)",
      [err.message]
    ).catch(() => {});
    return { ok: false, error: `Sanity fetch failed: ${err.message}` };
  }

  const cleaned = rawList.map(cleanSanityAdvisor).filter((a) => a.slug);
  const prevRes = await query("SELECT count(*)::int AS c FROM advisors WHERE active = true");
  const prevCount = prevRes.rows[0].c;

  if (!force) {
    if (cleaned.length < MIN_ADVISORS) {
      const msg = `Refusing sync: Sanity returned only ${cleaned.length} advisors (min ${MIN_ADVISORS}). Pass force=true to override.`;
      await query("INSERT INTO advisor_sync_runs (source, active_count, status, error) VALUES ('sanity', $1, 'blocked', $2)", [cleaned.length, msg]).catch(() => {});
      return { ok: false, error: msg };
    }
    if (prevCount > 0 && cleaned.length < prevCount * (1 - MAX_DROP_RATIO)) {
      const msg = `Refusing sync: roster dropped from ${prevCount} to ${cleaned.length} (>${MAX_DROP_RATIO * 100}%). Pass force=true to override.`;
      await query("INSERT INTO advisor_sync_runs (source, active_count, status, error) VALUES ('sanity', $1, 'blocked', $2)", [cleaned.length, msg]).catch(() => {});
      return { ok: false, error: msg };
    }
  }

  const stats = await upsertAdvisors(cleaned, "sanity");
  return { ok: true, source: "sanity", ...stats, syncedAt: new Date().toISOString() };
}

export async function searchAdvisorsDb(qText, state, team, limit = 30) {
  if (!isDbReady()) return ds.searchAdvisors(qText, state, team, limit);

  const where = ["active = true"];
  const params = [];
  let rankExpr = "display_name ASC";

  if (state) {
    params.push(state.trim().toLowerCase());
    where.push(`lower(state) = $${params.length}`);
  }
  if (team) {
    params.push(`%${team.trim().toLowerCase()}%`);
    where.push(`lower(coalesce(team_name, '')) LIKE $${params.length}`);
  }
  if (qText && qText.trim()) {
    const clean = qText.trim();
    params.push(clean);
    const pIdx = params.length;
    params.push(`%${clean.toLowerCase()}%`);
    const likeIdx = params.length;
    if (hasTrgm()) {
      where.push(`(
        search_tsv @@ websearch_to_tsquery('english', $${pIdx})
        OR lower(display_name) LIKE $${likeIdx}
        OR lower(name_as_published) LIKE $${likeIdx}
        OR lower(coalesce(email, '')) LIKE $${likeIdx}
        OR lower(coalesce(city, '')) LIKE $${likeIdx}
        OR lower(coalesce(team_name, '')) LIKE $${likeIdx}
        OR lower(coalesce(title, '')) LIKE $${likeIdx}
        OR similarity(display_name, $${pIdx}) > 0.25
      )`);
      rankExpr = `(ts_rank_cd(search_tsv, websearch_to_tsquery('english', $${pIdx})) * 2 + similarity(display_name, $${pIdx})) DESC, display_name ASC`;
    } else {
      where.push(`(
        search_tsv @@ websearch_to_tsquery('english', $${pIdx})
        OR lower(display_name) LIKE $${likeIdx}
        OR lower(name_as_published) LIKE $${likeIdx}
        OR lower(coalesce(email, '')) LIKE $${likeIdx}
        OR lower(coalesce(city, '')) LIKE $${likeIdx}
        OR lower(coalesce(team_name, '')) LIKE $${likeIdx}
        OR lower(coalesce(title, '')) LIKE $${likeIdx}
      )`);
      rankExpr = `ts_rank_cd(search_tsv, websearch_to_tsquery('english', $${pIdx})) DESC, display_name ASC`;
    }
  }

  params.push(limit);
  const res = await query(
    `SELECT * FROM advisors WHERE ${where.join(" AND ")} ORDER BY ${rankExpr} LIMIT $${params.length}`,
    params
  );
  return res.rows.map(rowToAdvisor);
}

export async function getAdvisorDb({ email, name } = {}) {
  if (!isDbReady()) return ds.getAdvisor({ email, name });
  const e = (email || "").trim().toLowerCase();
  const n = (name || "").trim().toLowerCase();
  if (!e && !n) return null;

  if (e) {
    const res = await query("SELECT * FROM advisors WHERE active = true AND lower(email) = $1 LIMIT 1", [e]);
    if (res.rows[0]) return rowToAdvisor(res.rows[0]);
  }
  if (n) {
    const res = await query(
      `SELECT * FROM advisors
       WHERE active = true AND (lower(display_name) = $1 OR lower(name_as_published) = $1)
       LIMIT 1`,
      [n]
    );
    if (res.rows[0]) return rowToAdvisor(res.rows[0]);
  }
  return null;
}

export async function rosterMetaDb() {
  if (!isDbReady()) return ds.rosterMeta();
  const [countRes, runRes] = await Promise.all([
    query("SELECT count(*)::int AS c FROM advisors WHERE active = true"),
    query("SELECT source, synced_at, added, updated, deactivated, status FROM advisor_sync_runs ORDER BY synced_at DESC LIMIT 1"),
  ]);
  const lastRun = runRes.rows[0] || null;
  return {
    about: "Active Farther advisors synced from Sanity CMS into Postgres (fallback: data/advisors.json).",
    source: "postgres",
    count: countRes.rows[0].c,
    lastChanged: lastRun?.synced_at ? new Date(lastRun.synced_at).toISOString() : ds.rosterMeta().lastChanged,
    lastSync: lastRun,
  };
}
