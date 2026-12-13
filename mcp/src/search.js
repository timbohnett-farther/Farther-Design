// Postgres full-text (tsvector) + trigram (pg_trgm) search index over Git-backed
// design-system assets (pieces, images, templates, catalog cards). Rebuilt on
// startup so Git remains the single source of truth while search supports
// natural-language queries and typo-tolerant ranking.

import * as ds from "./ds.js";
import { isDbReady, hasTrgm, query, withTransaction } from "./db.js";

function buildRows() {
  const rows = [];

  // 1. Client education & Intelligent Wealth Series pieces
  const pieces = ds.searchPieces("", "", "", 500);
  for (const p of pieces) {
    const tags = [p.series, p.format, ...(p.topics || []), ...(p.signals || []), ...(p.life_stages || []), ...(p.image_theme || [])]
      .filter(Boolean)
      .join(" ");
    const body = [p.id, p.title, p.use_when, p.file, tags].filter(Boolean).join(" ");
    rows.push({
      kind: "piece",
      item_id: p.id || p.file,
      title: p.title || p.id,
      subtitle: p.series || p.format || "",
      category: p.series || "",
      tags,
      body,
      metadata: p,
    });
  }

  // 2. Approved images (bank + print + hq)
  for (const src of ["bank", "print", "hq"]) {
    let imgs = [];
    try {
      imgs = ds.searchImages("", src, undefined, 1000);
    } catch {
      imgs = [];
    }
    for (const img of imgs) {
      const id = `${src}:${img.slug || img.file}`;
      const title = img.title || img.desc || img.slug || img.file;
      const tags = [src, img.category, img.categoryLabel, img.slug, img.file].filter(Boolean).join(" ");
      const body = [title, img.desc, tags].filter(Boolean).join(" ");
      rows.push({
        kind: "image",
        item_id: id,
        title,
        subtitle: img.categoryLabel || src,
        category: img.category || src,
        tags,
        body,
        metadata: img,
      });
    }
  }

  // 3. Templates (manifest templates + 32 built client reports)
  const tpl = ds.getTemplates();
  for (const t of tpl.manifest?.templates || []) {
    const id = t.id || t.name;
    if (!id) continue;
    const tags = [t.format, ...(t.intents || []), ...(t.signals || []), ...(t.audiences || [])].filter(Boolean).join(" ");
    const body = [id, t.title, t.name, t.summary, t.use_when, t.path, tags].filter(Boolean).join(" ");
    rows.push({
      kind: "template",
      item_id: id,
      title: t.title || t.name || id,
      subtitle: t.format || "",
      category: "template",
      tags,
      body,
      metadata: t,
    });
  }
  for (const rf of tpl.reportFiles || []) {
    const label = rf.replace(/\.html$/i, "").replace(/([a-z])([A-Z])/g, "$1 $2");
    rows.push({
      kind: "template",
      item_id: `report:${rf}`,
      title: label,
      subtitle: "US Letter client report",
      category: "client-report",
      tags: `client-report ${label}`,
      body: `${label} templates/client-reports/${rf}`,
      metadata: { id: rf.replace(/\.html$/i, ""), file: `templates/client-reports/${rf}`, title: label, format: "US Letter, 8.5 x 11 in" },
    });
  }

  // 4. Design catalog cards (65 cards)
  const cat = ds.getCatalog();
  for (const c of cat.cards || []) {
    const id = c.path || c.name;
    rows.push({
      kind: "card",
      item_id: id,
      title: c.name,
      subtitle: c.subtitle || "",
      category: c.group || "",
      tags: `${c.group || ""} ${c.path || ""}`.trim(),
      body: [c.name, c.subtitle, c.group, c.path].filter(Boolean).join(" "),
      metadata: c,
    });
  }

  return rows;
}

export async function rebuildSearchIndex() {
  if (!isDbReady()) return { indexed: 0 };
  const rows = buildRows();
  if (!rows.length) return { indexed: 0 };

  await withTransaction(async (client) => {
    // Replace index cleanly so deleted Git items never linger.
    await client.query("TRUNCATE TABLE search_index");
    const BATCH = 100;
    for (let i = 0; i < rows.length; i += BATCH) {
      const slice = rows.slice(i, i + BATCH);
      const values = [];
      const placeholders = slice.map((r, idx) => {
        const base = idx * 7;
        values.push(r.kind, r.item_id, r.title, r.subtitle, r.category, r.tags, r.body);
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7},
          setweight(to_tsvector('english', coalesce($${base + 3}, '')), 'A') ||
          setweight(to_tsvector('english', coalesce($${base + 6}, '')), 'B') ||
          setweight(to_tsvector('english', coalesce($${base + 7}, '')), 'C'))`;
      });
      await client.query(
        `INSERT INTO search_index (kind, item_id, title, subtitle, category, tags, body, tsv)
         VALUES ${placeholders.join(", ")}
         ON CONFLICT (kind, item_id) DO NOTHING`,
        values
      );
    }
    // Attach JSON metadata in batches so queries return full structured objects.
    for (const r of rows) {
      await client.query(
        "UPDATE search_index SET metadata = $3::jsonb WHERE kind = $1 AND item_id = $2",
        [r.kind, r.item_id, JSON.stringify(r.metadata)]
      );
    }
  });

  // eslint-disable-next-line no-console
  console.log(`[search] Indexed ${rows.length} design-system items into Postgres search_index`);
  return { indexed: rows.length };
}

export async function smartSearch({ query: qText, kinds = ["piece", "template", "image", "card"], limit = 15 } = {}) {
  const clean = String(qText || "").trim();
  if (!clean) return [];

  if (!isDbReady()) {
    // Graceful in-memory fallback when Postgres is offline.
    const out = [];
    if (kinds.includes("piece")) {
      for (const p of ds.searchPieces(clean, "", "", limit)) out.push({ kind: "piece", title: p.title, score: 1, item: p });
    }
    if (kinds.includes("image")) {
      for (const src of ["bank", "print", "hq"]) {
        try {
          for (const img of ds.searchImages(clean, src, undefined, limit)) {
            out.push({ kind: "image", title: img.title || img.slug, score: 0.8, item: img });
          }
        } catch {
          // Skip unavailable image source manifest.
        }
      }
    }
    return out.slice(0, limit);
  }

  const useTrgm = hasTrgm();
  const params = [clean, kinds, `%${clean.toLowerCase()}%`, limit];
  const scoreExpr = useTrgm
    ? `(ts_rank_cd(tsv, websearch_to_tsquery('english', $1)) * 3.0 + greatest(word_similarity($1, title), word_similarity($1, tags)))`
    : `ts_rank_cd(tsv, websearch_to_tsquery('english', $1))`;
  const matchExpr = useTrgm
    ? `(tsv @@ websearch_to_tsquery('english', $1) OR word_similarity($1, title) > 0.35 OR word_similarity($1, tags) > 0.35 OR lower(body) LIKE $3)`
    : `(tsv @@ websearch_to_tsquery('english', $1) OR lower(body) LIKE $3)`;

  const res = await query(
    `SELECT kind, item_id, title, subtitle, category, metadata, ${scoreExpr} AS score
     FROM search_index
     WHERE kind = ANY($2::text[]) AND ${matchExpr}
     ORDER BY score DESC, title ASC
     LIMIT $4`,
    params
  );

  return res.rows.map((r) => ({
    kind: r.kind,
    id: r.item_id,
    title: r.title,
    subtitle: r.subtitle,
    category: r.category,
    score: Number(Number(r.score || 0).toFixed(4)),
    item: r.metadata,
  }));
}

export async function searchPiecesDb(qText, series, topic, limit = 20) {
  if (!isDbReady() || (!qText && !series && !topic)) {
    return ds.searchPieces(qText, series, topic, limit);
  }
  const clean = String(qText || "").trim();
  if (!clean) return ds.searchPieces(qText, series, topic, limit);

  // Use Postgres ranked FTS+trigram search, then apply optional series/topic filters.
  const hits = await smartSearch({ query: clean, kinds: ["piece"], limit: Math.max(limit * 3, 50) });
  const s = (series || "").toLowerCase();
  const t = (topic || "").toLowerCase();
  const filtered = hits
    .map((h) => h.item)
    .filter((p) => {
      if (s && !(p.series || "").toLowerCase().includes(s) && !(p.id || "").toLowerCase().startsWith(s)) return false;
      if (t && !(p.topics || []).some((x) => x.toLowerCase() === t)) return false;
      return true;
    });
  if (filtered.length > 0) return filtered.slice(0, limit);
  // Fall back to substring matching if FTS returned nothing (e.g. partial IDs).
  return ds.searchPieces(qText, series, topic, limit);
}

export async function searchImagesDb(qText, source = "bank", category, limit = 30) {
  const clean = String(qText || "").trim();
  if (!isDbReady() || !clean) {
    return ds.searchImages(qText, source, category, limit);
  }
  const hits = await smartSearch({ query: clean, kinds: ["image"], limit: Math.max(limit * 4, 80) });
  const filtered = hits
    .map((h) => h.item)
    .filter((img) => {
      if (source !== "all" && img.source !== source) return false;
      if (category && img.category !== category) return false;
      return true;
    });
  if (filtered.length > 0) return filtered.slice(0, limit);
  return ds.searchImages(qText, source, category, limit);
}
