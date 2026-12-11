// Read-only data access over the design-system files checked out alongside this
// server. Everything is lazy-loaded once and cached; the content is static, so
// there is no need to watch for changes.

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, relative, join, normalize, dirname } from "node:path";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)), "../..");

const cache = new Map();

function text(rel) {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

function json(rel) {
  return JSON.parse(text(rel));
}

function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

function listFiles(dir, exts = []) {
  const abs = resolve(ROOT, dir);
  if (!existsSync(abs)) return [];
  return readdirSync(abs)
    .filter((f) => {
      if (!exts.length) return true;
      const e = f.toLowerCase();
      return exts.some((x) => e.endsWith(x));
    })
    .sort();
}

// --------------------------------------------------------------------------
// Foundations: design tokens parsed from colors_and_type.css
// --------------------------------------------------------------------------
export function getFoundations() {
  return cached("foundations", () => {
    const css = text("colors_and_type.css");
    const tokens = [];
    const re = /--([\w-]+)\s*:\s*([^;]+);/g;
    let m;
    while ((m = re.exec(css))) tokens.push({ name: m[1], value: m[2].trim() });

    const groups = {};
    for (const t of tokens) {
      const sep = t.name.indexOf("-");
      const group = sep > 0 ? t.name.slice(0, sep) : "_";
      (groups[group] ??= {})[t.name] = t.value;
    }

    // Header block carries the written brand rules; keep it for context.
    const header = css.slice(0, css.indexOf(":root")).trim();

    return {
      source: "colors_and_type.css",
      groups,
      tokens,
      header,
    };
  });
}

// --------------------------------------------------------------------------
// Catalog: design cards from _ds_manifest.json
// --------------------------------------------------------------------------
export function getCatalog() {
  return cached("catalog", () => {
    const d = json("_ds_manifest.json");
    const cards = (d.cards || []).map((c) => ({
      name: c.name,
      group: c.group,
      subtitle: c.subtitle,
      path: c.path,
      viewport: c.viewport,
    }));
    const groups = {};
    for (const c of cards) (groups[c.group] ??= []).push(c.name);
    return { cards, groups };
  });
}

// --------------------------------------------------------------------------
// Templates
// --------------------------------------------------------------------------
export function getTemplates() {
  return cached("templates", () => {
    const manifest = json("library/templates.json");
    // Directory-backed templates (each subdir of templates/ is a template).
    const dirs = readdirSync(resolve(ROOT, "templates"))
      .filter((d) => statSync(resolve(ROOT, "templates", d)).isDirectory())
      .sort();
    const reportFiles = listFiles("templates/client-reports", [".html"]);
    return { manifest, dirs, reportFiles };
  });
}

// --------------------------------------------------------------------------
// Pieces (client education library)
// --------------------------------------------------------------------------
function piecesIndex() {
  return cached("pieces-index", () => {
    const tags = json("library/piece-tags.json");
    return {
      pieces: tags.pieces || [],
      topicIndex: tags.topic_index || {},
      series: tags.series || {},
    };
  });
}

function summarizePiece(p) {
  return {
    id: p.id,
    file: p.file,
    title: p.title,
    series: p.series,
    format: p.format,
    audience: p.audience,
    tier: p.tier,
    topics: p.topics,
    signals: p.signals,
    life_stages: p.life_stages,
    use_when: p.use_when,
    disclosure: p.disclosure,
    image_theme: p.image_theme,
    pages: p.pages,
    related: p.related,
  };
}

export function searchPieces(query, series, topic, limit = 20) {
  const { pieces, series: seriesNames } = piecesIndex();
  const q = (query || "").toLowerCase();
  const s = (series || "").toLowerCase();
  const t = (topic || "").toLowerCase();

  return pieces
    .filter((p) => {
      if (q) {
        const hay = [p.title, p.id, p.file, p.use_when, p.format, ...(p.topics || [])].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (s && !(p.series || "").toLowerCase().includes(s) && !(p.id || "").toLowerCase().startsWith(s)) return false;
      if (t && !(p.topics || []).some((x) => x.toLowerCase() === t)) return false;
      return true;
    })
    .slice(0, limit)
    .map(summarizePiece);
}

export function getPiece(name) {
  const { pieces } = piecesIndex();
  const key = (name || "").toLowerCase();
  const hit =
    pieces.find((p) => (p.id || "").toLowerCase() === key) ||
    pieces.find((p) => (p.title || "").toLowerCase() === key) ||
    pieces.find((p) => (p.title || "").toLowerCase().includes(key)) ||
    pieces.find((p) => (p.file || "").toLowerCase().includes(key));
  return hit ? summarizePiece(hit) : null;
}

export function pieceTopics() {
  return Object.keys(piecesIndex().topicIndex || {});
}

// --------------------------------------------------------------------------
// Images
// --------------------------------------------------------------------------
const RAW_BASE =
  process.env.RAW_BASE_URL ||
  "https://raw.githubusercontent.com/timbohnett-farther/Farther-Design/main";
function rawUrl(rel) {
  return `${RAW_BASE}/${rel}`;
}

// Loose keyword match tolerant of singular/plural and case.
function normWord(w) {
  return w.replace(/ies$/, "y").replace(/(?:ss|us|is)$/i, (m) => m).replace(/s$/i, "").toLowerCase();
}
function looseMatch(hay, q) {
  if (!q) return true;
  const qn = normWord(q);
  if (hay.includes(q) || hay.includes(qn)) return true;
  if (q.length < 3) return false;
  // Match any hay token that shares the query's stem (singular/plural).
  return hay.split(/[^a-z0-9]+/).some((tok) => {
    if (!tok) return false;
    const tn = normWord(tok);
    return tn.length >= 2 && (tn.startsWith(qn) || qn.startsWith(tn));
  });
}

export function searchImages(query, source = "bank", category, limit = 30) {
  const q = (query || "").toLowerCase();
  const out = [];

  if (source === "bank" || source === "all") {
    const manifest = json("assets/images/manifest.json");
    const rules = (() => { try { return json("library/image-rules.json"); } catch { return {}; } })();
    const cats = { advisors: "Advisors and work", families: "Families and lifestyle", landscapes: "Landscapes and nature", architecture: "Cities and architecture", abstract: "Thematic and abstract", details: "Still life and details" };
    for (const img of manifest) {
      const catName = cats[img.category] || img.category;
      const entry = (rules.images || rules.photos || {})[img.slug] || {};
      const hay = [img.slug, catName, entry.desc, entry.description, entry.title, ...(entry.topics || [])].filter(Boolean).join(" ").toLowerCase();
      if (q.length && q.split(/\s+/).some((part) => !looseMatch(hay, part))) continue;
      if (category && img.category !== category) continue;
      out.push({
        source: "bank",
        slug: img.slug,
        category: img.category,
        categoryLabel: catName,
        w: img.outW || img.w,
        h: img.outH || img.h,
        desc: entry.desc || entry.description || entry.title || "",
        url: rawUrl(`assets/images/library/${img.slug}.jpg`),
        thumbUrl: rawUrl(`assets/images/thumbs/${img.slug}.jpg`),
      });
    }
  }

  if (source === "print" || source === "all") {
    const manifest = json("assets/print-masters/manifest.json");
    for (const f of manifest.files) {
      const hay = f.toLowerCase();
      if (q.split(/\s+/).some((part) => !looseMatch(hay, part))) continue;
      out.push({ source: "print", slug: f.replace(/\.(jpe?g|png|webp)$/i, ""), file: f, url: rawUrl(`assets/print-masters/${f}`) });
    }
  }

  if (source === "hq" || source === "all") {
    const manifest = json("assets/hq-photo-library/manifest.json");
    for (const img of manifest.images) {
      const hay = `${img.file} ${img.title}`.toLowerCase();
      if (q.split(/\s+/).some((part) => !looseMatch(hay, part))) continue;
      out.push({ source: "hq", title: img.title, file: img.file, url: rawUrl(`assets/hq-photo-library/${img.file}`) });
    }
  }

  return out.slice(0, limit);
}

export function imageSources() {
  const bank = json("assets/images/manifest.json");
  return {
    bank: { count: bank.length, categories: ["advisors", "families", "landscapes", "architecture", "abstract", "details"] },
    print: { count: json("assets/print-masters/manifest.json").count },
    hq: { count: json("assets/hq-photo-library/manifest.json").count },
  };
}

// --------------------------------------------------------------------------
// Advisors
// --------------------------------------------------------------------------
function roster() {
  return cached("roster", () => {
    const d = json("data/advisors.json");
    return { about: d.about, lastChanged: d.lastChanged, count: d.count, advisors: d.advisors || [] };
  });
}

export function searchAdvisors(query, state, team, limit = 30) {
  const { advisors } = roster();
  const q = (query || "").toLowerCase();
  const st = (state || "").toLowerCase();
  const tm = (team || "").toLowerCase();

  return advisors
    .filter((a) => {
      const hay = [a.displayName, a.nameAsPublished, a.email, a.city, a.team?.name, a.title].filter(Boolean).join(" ").toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (st && (a.state || "").toLowerCase() !== st) return false;
      if (tm && !(a.team?.name || "").toLowerCase().includes(tm)) return false;
      return true;
    })
    .slice(0, limit)
    .map(stripAdvisor);
}

export function getAdvisor({ email, name } = {}) {
  const { advisors } = roster();
  const e = (email || "").toLowerCase().trim();
  const n = (name || "").toLowerCase().trim();
  const hit = advisors.find(
    (a) =>
      (e && a.email && a.email.toLowerCase() === e) ||
      (n && (a.displayName.toLowerCase() === n || a.nameAsPublished.toLowerCase() === n))
  );
  return hit ? stripAdvisor(hit) : null;
}

function stripAdvisor(a) {
  return {
    displayName: a.displayName,
    designations: a.designations,
    nameAsPublished: a.nameAsPublished,
    title: a.title,
    email: a.email,
    phone: a.phone,
    phoneDisplay: a.phoneDisplay,
    city: a.city,
    state: a.state,
    team: a.team?.name,
    teamUrl: a.team?.url,
    profileUrl: a.profileUrl,
    headshotUrl: a.headshotUrl,
    headshotJpgUrl: a.headshotJpgUrl,
    headshotSquareUrl: a.headshotSquareUrl,
    credentials: a.credentials,
    slug: a.slug,
  };
}

export function rosterMeta() {
  const r = roster();
  return { about: r.about, lastChanged: r.lastChanged, count: r.count };
}

// --------------------------------------------------------------------------
// Disclosure + guidelines + arbitrary (guarded) reads
// --------------------------------------------------------------------------
export function getDisclosure() {
  return cached("disclosure", () => text("guidelines/compliance/DISCLOSURE.md"));
}

export function listGuidelines() {
  return cached("guidelines", () => {
    const out = [];
    const walk = (dir, prefix = "") => {
      const abs = resolve(ROOT, dir);
      if (!existsSync(abs)) return;
      for (const f of readdirSync(abs)) {
        const full = join(abs, f);
        const rel = prefix ? `${prefix}/${f}` : f;
        if (statSync(full).isDirectory()) walk(`${dir}/${f}`, rel);
        else if (/\.(md|html|dc\.html|css|js|json)$/i.test(f)) out.push(rel);
      }
    };
    walk("guidelines");
    return out;
  });
}

const SAFE_READ_EXTS = [".md", ".css", ".json", ".html", ".js", ".txt", ".csv"];
const MAX_READ_BYTES = 256 * 1024;
const FORBIDDEN = ["data/advisors", "_ds_bundle", "package-lock", "node_modules", ".git"];

export function readDesignFile(path) {
  const rel = normalize(path || "").replace(/^\/+/, "");
  if (!rel || rel.includes("..")) return null;
  const ext = rel.slice(rel.lastIndexOf(".")).toLowerCase();
  if (!SAFE_READ_EXTS.includes(ext)) return { error: `unreadable file type '${ext || "?"}'` };
  if (FORBIDDEN.some((f) => rel.startsWith(f))) return { error: "path not allowed" };
  const abs = resolve(ROOT, rel);
  if (!abs.startsWith(ROOT) || !existsSync(abs) || statSync(abs).isDirectory()) return { error: "not found" };
  if (statSync(abs).size > MAX_READ_BYTES) return { error: "file too large" };
  return { path: rel, content: readFileSync(abs, "utf8") };
}

export function repoRoot() {
  return ROOT;
}