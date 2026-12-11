// Download all S&P 500 company logos via the Logo.dev Brand API, then write
// assets/company-logos/manifest.json (ticker -> name, sector, file, bytes,
// status). Sequential with exponential backoff on 429/202 (the free tier
// throttles hard), resumable via a local progress file.
//
// Usage:
//   LOGO_DEV_SECRET_KEY=... node scripts/download_company_logos.mjs
//
// The company list is data/sp500.json (vendored). The final manifest is built
// by scanning the directory on disk, so any logo recovered by domain (or a
// different extension than expected) is reconciled correctly. Re-running is
// idempotent: already-downloaded tickers are skipped, the manifest is rebuilt.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const KEY = process.env.LOGO_DEV_SECRET_KEY;
if (!KEY) { console.error("LOGO_DEV_SECRET_KEY not set"); process.exit(1); }

const LIST = JSON.parse(readFileSync(join(ROOT, "data/sp500.json"), "utf8"));
const OUT = join(ROOT, "assets/company-logos");
const PROGRESS = join(OUT, ".progress.json");
const BASE_DELAY = 1500;   // ms between requests
const MAX_DELAY = 60000;   // ms backoff cap

mkdirSync(OUT, { recursive: true });

const results = existsSync(PROGRESS)
  ? new Map(Object.entries(JSON.parse(readFileSync(PROGRESS, "utf8"))))
  : new Map();

function saveProgress() {
  writeFileSync(PROGRESS, JSON.stringify(Object.fromEntries(results), null, 2));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function brandQuery(qs) {
  const res = await fetch(`https://api.logo.dev/v2/brands?${qs}`, {
    headers: { Authorization: `Bearer ${KEY}` },
  });
  if (res.status === 429) return { ok: false, status: "rate_limited" };
  if (res.status === 202) return { ok: false, status: "not_indexed_retry" };
  if (res.status === 404) return { ok: false, status: "not_found" };
  if (res.status === 402) return { ok: false, status: "out_of_credits" };
  if (!res.ok) return { ok: false, status: `http_${res.status}` };
  const body = await res.json();
  const data = body?.data;
  if (!data || data.status === "not_found") return { ok: false, status: "not_found" };
  const logoUrl = data.logo?.url || data.brandmark?.url || null;
  if (!logoUrl) return { ok: false, status: "no_logo_url" };
  return { ok: true, logoUrl, domain: data.domain || null };
}

function sniffExt(buf, contentType) {
  // Prefer magic bytes; fall back to the HTTP content-type header.
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 12 && buf.slice(0, 4).toString() === "RIFF" && buf.slice(8, 12).toString() === "WEBP") return "webp";
  if (buf.length >= 4 && buf.slice(0, 4).toString() === "<svg") return "svg";
  if (buf.length >= 6 && ["GIF87a", "GIF89a"].includes(buf.slice(0, 6).toString())) return "gif";
  const ct = (contentType || "").toLowerCase();
  if (ct.includes("png")) return "png";
  if (ct.includes("jpeg") || ct.includes("jpg")) return "jpg";
  if (ct.includes("webp")) return "webp";
  if (ct.includes("svg")) return "svg";
  if (ct.includes("gif")) return "gif";
  return "img";
}

async function downloadImage(url, ticker) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`img_http_${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 64) throw new Error("img_too_small");
  const ext = sniffExt(buf, res.headers.get("content-type"));
  const dest = join(OUT, `${ticker}.${ext}`);
  writeFileSync(dest, buf);
  return { ext, bytes: buf.length, url };
}

async function lookupAndDownload(item, attempt = 1) {
  const { ticker, name } = item;
  const clean = name.replace(/\s*\(.*\)\s*$/, "").trim();
  const queries = [`ticker=${encodeURIComponent(ticker)}`];
  if (clean && clean !== ticker) queries.push(`name=${encodeURIComponent(clean)}`);

  for (const qs of queries) {
    const r = await brandQuery(qs);
    if (r.ok) {
      const { ext, bytes, url } = await downloadImage(r.logoUrl, ticker);
      return { status: "downloaded", logo_url: url, domain: r.domain, bytes, ext };
    }
    if (r.status === "rate_limited") {
      const wait = Math.min(BASE_DELAY * Math.pow(2, attempt), MAX_DELAY);
      console.error(`  rate limited (${ticker}), waiting ${Math.round(wait / 1000)}s…`);
      await sleep(wait);
      return lookupAndDownload(item, attempt + 1);
    }
    if (r.status === "not_indexed_retry") {
      await sleep(BASE_DELAY * Math.pow(2, attempt));
      continue; // try the other query / next attempt
    }
    return r.status; // not_found / no_logo_url / http_xxx / out_of_credits
  }
  return "not_found";
}

function writeManifest() {
  // Reconcile the manifest from disk so recovered/renamed files are correct.
  const onDisk = new Set(readdirSync(OUT).filter((f) => !f.startsWith(".") && f !== "README.md" && f !== "manifest.json"));
  const companies = LIST.map((r) => {
    const entry = { ticker: r.ticker, name: r.name, sector: r.sector || null };
    const file = onDisk.has(`${r.ticker}.jpg`) ? `${r.ticker}.jpg`
      : onDisk.has(`${r.ticker}.png`) ? `${r.ticker}.png`
      : onDisk.has(`${r.ticker}.svg`) ? `${r.ticker}.svg`
      : [...onDisk].find((f) => f.startsWith(r.ticker + ".")) || null;
    if (file) {
      entry.file = file;
      entry.ext = file.split(".").pop();
      entry.bytes = readFileSync(join(OUT, file)).length;
      entry.status = "downloaded";
    } else {
      entry.status = "not_found";
    }
    return entry;
  }).sort((a, b) => a.ticker.localeCompare(b.ticker));

  const downloaded = companies.filter((c) => c.status === "downloaded");
  const manifest = {
    v: 1,
    source: "https://api.logo.dev/v2/brands (Logo.dev Brand API, free Community tier)",
    license: "Company logos are the respective companies' trademarks; identify only. Retain Logo.dev attribution on public/client-facing work.",
    generated: new Date().toISOString(),
    count: downloaded.length,
    total: companies.length,
    pattern: "assets/company-logos/{TICKER}.{ext}",
    fields: "ticker, name, sector, file, ext, bytes, status",
    companies,
  };
  writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1) + "\n");
  return { downloaded: downloaded.length, failed: companies.filter((c) => c.status !== "downloaded") };
}

async function main() {
  for (let i = 0; i < LIST.length; i++) {
    const item = LIST[i];
    const { ticker, name, sector } = item;
    if (results.has(ticker) && results.get(ticker).status === "downloaded") continue; // resume
    let outcome;
    try {
      outcome = await lookupAndDownload(item);
    } catch (e) {
      outcome = `error_${e.message}`;
    }
    const rec = { ticker, name, sector };
    if (typeof outcome === "object") Object.assign(rec, outcome, { status: "downloaded" });
    else rec.status = outcome;
    results.set(ticker, rec);
    saveProgress();
    const pct = Math.round(((i + 1) / LIST.length) * 100);
    console.error(`[${i + 1}/${LIST.length}] (${pct}%) ${ticker} -> ${rec.status}`);
    await sleep(BASE_DELAY);
  }
  const { downloaded, failed } = writeManifest();
  console.error(`done. manifest.json written: ${downloaded}/${LIST.length} downloaded`);
  if (failed.length) {
    console.error(`  missing (${failed.length}): ${failed.map((f) => f.ticker).join(", ")}`);
  }
}

main();
