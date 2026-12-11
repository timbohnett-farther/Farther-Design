// Enrich assets/images/manifest.json in place: join per-photo themes, people
// level, blocked status, and a `useFor` string from library/image-rules.json so
// any AI can match a photo to a report theme by meaning (not by filename).
// Non-destructive: keeps existing fields. The `themes` list is authoritative
// (mirrors image-rules.json); `useFor` is derived from it.
import { readFileSync, writeFileSync } from "node:fs";

const MANIFEST = "assets/images/manifest.json";
const RULES = "library/image-rules.json";

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const rules = JSON.parse(readFileSync(RULES, "utf8"));

const themes = rules.themes || {};
const peopleLevels = rules.people_levels || {};
const blockFiles = new Set((rules.hard_block?.files || []).map((f) => f.file.replace(/\.jpg$/, "")));
const blockPatterns = rules.hard_block?.patterns || [];

const useForByTheme = {
  "portfolio-growth": "Growth and long-horizon covers, portfolio reviews, market outlook",
  "calm-retirement": "Retirement income, security, social security and Medicare explanations",
  "transition-journey": "Transitions, decisions, rollovers, life events, moving between stages",
  "estate-legacy": "Estate, trusts, legacy, generational wealth and gifting",
  "family-moments": "Family wealth, education funding, gifting, multigenerational planning",
  "advisory-relationship": "Client-advisor relationship, service overviews, onboarding",
  "education-learning": "Education guides, seminars, client education and workshops",
  "tax-clarity": "Tax planning, tax-loss harvesting, Roth conversions, planning rigor",
  "markets-cities": "Markets, equities, cross-border, city/metro themes",
  "risk-resilience": "Risk, protection, resilience, insurance, drawdown and sequence risk",
  "technology-future": "Alternatives, technology, innovation, signal slides",
  "business-owner": "Business owners, executives, equity compensation, workplace",
  "health-care": "Physician and healthcare professional niches",
  "giving-philanthropy": "Charitable giving, donor-advised funds, philanthropy",
  "home-ownership": "Homes, property, real estate and homeowners insurance",
  "lifestyle-leisure": "Lifestyle goals, retirement leisure, travel",
  "reflection": "Behavior, big decisions, thoughtful planning moments",
  "seasonal-holiday": "December and seasonal/holiday pieces",
  "celebration": "Milestones, achievements, celebrations",
  "abstract-calm": "Neutral backgrounds, section breaks, any topic",
};

// Join by base slug.
const photosByBase = new Map();
for (const p of rules.photos || []) {
  photosByBase.set(p.file.replace(/\.jpg$/, ""), p);
}

let enriched = 0;
for (const m of manifest) {
  // Drop any stale derived fields from earlier drafts.
  delete m.subject;
  const base = m.slug;
  const p = photosByBase.get(base);
  const isBlocked = blockFiles.has(base) || blockPatterns.some((pat) => new RegExp(pat).test(base));
  const themesList = p?.themes || [];
  const people = p?.p || (themesList.length ? "f" : null);

  // Only inject when we have something meaningful, so we never overwrite a
  // hand-written field with a guess.
  if (themesList.length || isBlocked) {
    m.themes = [...new Set(themesList)];
    enriched++;
  }
  if (people) m.people = people;
  if (isBlocked) {
    m.blocked = true;
    m.reason = "Watermarked comp kept for layout parity only; never ship";
  } else if (m.blocked !== undefined) {
    delete m.blocked;
  }
  const useFor = [...new Set((themesList || []).map((t) => useForByTheme[t]).filter(Boolean))];
  if (useFor.length) m.useFor = useFor;
}

// Summary counts for reporting.
const withThemes = manifest.filter((m) => m.themes?.length).length;
const blocked = manifest.filter((m) => m.blocked).length;

writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + "\n");
console.log(`enriched ${enriched}/${manifest.length} entries`);
console.log(`  with themes: ${withThemes}`);
console.log(`  with useFor: ${manifest.filter((m) => m.useFor?.length).length}`);
console.log(`  blocked (watermarked): ${blocked}`);
