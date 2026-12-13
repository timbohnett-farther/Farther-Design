// Postgres-backed deliverable store with version history, confirmation-item
// tracking ("Advisor confirmation required"), approval workflow, and
// token-gated hosted preview URLs.

import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { isDbReady, query, withTransaction } from "./db.js";

const VALID_STATUSES = new Set(["ready", "needs_confirmation", "approved", "archived"]);

function slugify(input) {
  const base = String(input || "deliverable")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomBytes(3).toString("hex");
  return `${base || "deliverable"}-${suffix}`;
}

function detectConfirmationItems(html) {
  const matches = String(html || "").match(/advisor confirmation required/gi);
  return matches ? matches.length : 0;
}

function formatDeliverable(row, publicUrl, { includeHtml = false } = {}) {
  if (!row) return null;
  const out = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    type: row.deliverable_type,
    householdName: row.household_name,
    advisorSlug: row.advisor_slug,
    advisorEmail: row.advisor_email,
    asOfDate: row.as_of_date,
    status: row.status,
    confirmationItems: row.confirmation_items || [],
    version: row.version,
    createdBy: row.created_by,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at ? new Date(row.approved_at).toISOString() : null,
    metadata: row.metadata || {},
    previewUrl: `${publicUrl}/preview/${encodeURIComponent(row.slug)}?token=${encodeURIComponent(row.preview_token)}`,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
  if (includeHtml) out.html = row.html;
  return out;
}

export async function saveDeliverable(args, { actorLabel = "master", publicUrl = "http://localhost:3000" } = {}) {
  if (!isDbReady()) {
    return { ok: false, error: "Postgres is not connected; deliverable storage requires DATABASE_URL." };
  }
  const html = String(args.html || "");
  if (!html.trim()) return { ok: false, error: "html is required" };

  const detectedCount = detectConfirmationItems(html);
  const confirmationItems = Array.isArray(args.confirmationItems)
    ? args.confirmationItems
    : detectedCount > 0
      ? [`${detectedCount} field(s) marked "Advisor confirmation required"`]
      : [];

  let status = args.status && VALID_STATUSES.has(args.status) ? args.status : confirmationItems.length > 0 ? "needs_confirmation" : "ready";
  const requestedSlug = args.slug ? String(args.slug).trim().toLowerCase().replace(/[^a-z0-9-]+/g, "-") : null;

  const saved = await withTransaction(async (client) => {
    if (requestedSlug) {
      const existingRes = await client.query("SELECT * FROM deliverables WHERE slug = $1 LIMIT 1", [requestedSlug]);
      if (existingRes.rows[0]) {
        const prev = existingRes.rows[0];
        await client.query(
          `INSERT INTO deliverable_versions (deliverable_id, version, status, html, metadata, created_by)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
          [prev.id, prev.version, prev.status, prev.html, JSON.stringify(prev.metadata || {}), prev.created_by]
        );
        const nextVersion = prev.version + 1;
        const upd = await client.query(
          `UPDATE deliverables SET
             title              = COALESCE($2, title),
             deliverable_type   = COALESCE($3, deliverable_type),
             household_name     = COALESCE($4, household_name),
             advisor_slug       = COALESCE($5, advisor_slug),
             advisor_email      = COALESCE($6, advisor_email),
             as_of_date         = COALESCE($7, as_of_date),
             status             = $8,
             confirmation_items = $9::jsonb,
             html               = $10,
             metadata           = COALESCE($11::jsonb, metadata),
             version            = $12,
             updated_at         = now()
           WHERE id = $1
           RETURNING *`,
          [
            prev.id,
            args.title || null,
            args.type || null,
            args.householdName ?? null,
            args.advisorSlug ?? null,
            args.advisorEmail ?? null,
            args.asOfDate ?? null,
            status,
            JSON.stringify(confirmationItems),
            html,
            args.metadata ? JSON.stringify(args.metadata) : null,
            nextVersion,
          ]
        );
        return upd.rows[0];
      }
    }

    const id = randomUUID();
    const slug = requestedSlug || slugify(args.householdName ? `${args.householdName}-${args.title}` : args.title);
    const previewToken = randomBytes(16).toString("hex");
    const ins = await client.query(
      `INSERT INTO deliverables (
         id, slug, title, deliverable_type, household_name, advisor_slug, advisor_email,
         as_of_date, status, confirmation_items, html, metadata, created_by, preview_token
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $12::jsonb, $13, $14)
       RETURNING *`,
      [
        id,
        slug,
        args.title,
        args.type || "client-report",
        args.householdName || null,
        args.advisorSlug || null,
        args.advisorEmail || null,
        args.asOfDate || null,
        status,
        JSON.stringify(confirmationItems),
        html,
        JSON.stringify(args.metadata || {}),
        actorLabel,
        previewToken,
      ]
    );
    return ins.rows[0];
  });

  return { ok: true, deliverable: formatDeliverable(saved, publicUrl, { includeHtml: false }) };
}

export async function getDeliverable({ slug, id, includeHtml = false } = {}, { publicUrl = "http://localhost:3000" } = {}) {
  if (!isDbReady()) return { ok: false, error: "Postgres is not connected." };
  if (!slug && !id) return { ok: false, error: "Provide slug or id" };
  const res = slug
    ? await query("SELECT * FROM deliverables WHERE slug = $1 LIMIT 1", [slug])
    : await query("SELECT * FROM deliverables WHERE id = $1 LIMIT 1", [id]);
  if (!res.rows[0]) return { ok: false, error: "Deliverable not found" };
  return { ok: true, deliverable: formatDeliverable(res.rows[0], publicUrl, { includeHtml }) };
}

export async function listDeliverables(
  { advisorEmail, household, type, status, limit = 25 } = {},
  { publicUrl = "http://localhost:3000" } = {}
) {
  if (!isDbReady()) return { ok: false, error: "Postgres is not connected.", deliverables: [] };
  const where = [];
  const params = [];

  if (advisorEmail) {
    params.push(advisorEmail.trim().toLowerCase());
    where.push(`lower(advisor_email) = $${params.length}`);
  }
  if (household) {
    params.push(`%${household.trim().toLowerCase()}%`);
    where.push(`lower(coalesce(household_name, '')) LIKE $${params.length}`);
  }
  if (type) {
    params.push(type.trim().toLowerCase());
    where.push(`lower(deliverable_type) = $${params.length}`);
  }
  if (status) {
    params.push(status.trim().toLowerCase());
    where.push(`lower(status) = $${params.length}`);
  } else {
    where.push("status <> 'archived'");
  }

  params.push(limit);
  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const res = await query(
    `SELECT id, slug, title, deliverable_type, household_name, advisor_slug, advisor_email,
            as_of_date, status, confirmation_items, metadata, created_by, approved_by,
            approved_at, version, preview_token, created_at, updated_at
     FROM deliverables
     ${clause}
     ORDER BY updated_at DESC
     LIMIT $${params.length}`,
    params
  );
  return {
    ok: true,
    count: res.rows.length,
    deliverables: res.rows.map((r) => formatDeliverable(r, publicUrl, { includeHtml: false })),
  };
}

export async function approveDeliverable(
  { slug, id, status = "approved", clearConfirmations = true } = {},
  { actorLabel = "master", publicUrl = "http://localhost:3000" } = {}
) {
  if (!isDbReady()) return { ok: false, error: "Postgres is not connected." };
  if (!slug && !id) return { ok: false, error: "Provide slug or id" };
  if (!VALID_STATUSES.has(status)) return { ok: false, error: `Invalid status '${status}'` };

  const keyCol = slug ? "slug" : "id";
  const keyVal = slug || id;
  const res = await query(
    `UPDATE deliverables SET
       status             = $2,
       confirmation_items = CASE WHEN $3 THEN '[]'::jsonb ELSE confirmation_items END,
       approved_by        = CASE WHEN $2 = 'approved' THEN $4 ELSE approved_by END,
       approved_at        = CASE WHEN $2 = 'approved' THEN now() ELSE approved_at END,
       updated_at         = now()
     WHERE ${keyCol} = $1
     RETURNING *`,
    [keyVal, status, Boolean(clearConfirmations), actorLabel]
  );
  if (!res.rows[0]) return { ok: false, error: "Deliverable not found" };
  return { ok: true, deliverable: formatDeliverable(res.rows[0], publicUrl, { includeHtml: false }) };
}

export async function getDeliverableForPreview(slug, token, isAuthenticatedBearer = false) {
  if (!isDbReady() || !slug) return null;
  const res = await query("SELECT title, html, preview_token, status FROM deliverables WHERE slug = $1 LIMIT 1", [slug]);
  const row = res.rows[0];
  if (!row) return null;
  if (isAuthenticatedBearer) return row;
  if (!token || typeof token !== "string") return null;
  const a = Buffer.from(token);
  const b = Buffer.from(row.preview_token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return row;
}
