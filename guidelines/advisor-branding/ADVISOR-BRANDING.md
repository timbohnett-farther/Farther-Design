---
title: Advisor branding
kind: farther-design-guideline
status: canonical
---

# How to brand an advisor

This is the single source of truth for how an advisor is named, titled and
pictured anywhere in a Farther deliverable — reports, decks, one-pagers, fact
sheets, guides, emails and library pieces. It does not replace the roster; it
tells every builder *how to render* the roster. If this file and another file
disagree about advisor branding, this file wins.

The companion machine-readable file is `advisor-branding.json` (same folder).
Read it when the field rules below must be applied by code rather than by hand.

## Non-negotiables (hard rules)

1. **Every fact comes from the roster.** `data/advisors.json` is the only
   source for name, designations, title, email, phone, location, team and
   headshot. Never invent, shorten to a guessed form, or pull from a search
   engine or LinkedIn. If there is no match, stop and say so.
2. **Ask for the email only.** Match the advisor in the roster by email
   (case-insensitive; some records have `email: null`, so guard for it, then
   fall back to name). Never ask an advisor to type or upload their own name,
   title, phone or photo.
3. **Keep the ® marks.** Designations like `CLU®`, `ChFC®`, `CFP®` ship with
   their symbols, exactly as in the roster. Never drop or re-order them.
4. **Headshot from the roster, never an upload.** The cover/block headshot is
   `headshotSquareUrl` (600×600 JPG) for cards, grids, social and small
   placements; `headshotJpgUrl` (full-size JPG) for print and anything going
   into an Office file; `headshotUrl` (original, usually AVIF) only when a
   tool that understands AVIF is the target. If no headshot loads, use the
   advisor's initials on a Steel-700 circle — never a placeholder person.
5. **Leave missing lines out, never a blank.** If the advisor has no email,
   phone or location on file, omit that line rather than rendering an empty
   slot. `personalize.js` already does this; hand-built markup must too.
6. **The independent-author rule.** Do not render the advisor's name on
   educational/informational pieces the advisor did not author, and never
   imply a general-education piece is personalized investment advice. Group
   education decks name the presenter only when a presenter is given.

## Field mapping (roster → display)

| Roster field | Use | Where |
|---|---|---|
| `displayName` | Name without designations, e.g. "Alan Gappinger". Keeps Jr./Sr. | Headlines, cards, greetings, cover name |
| `designations` | Letter marks after the name, ® kept, e.g. `["CLU®","ChFC®","CFP®"]`. May include MBA, JD, PhD. | Under or beside the name, or footer "name, designations" |
| `nameAsPublished` | Full formal name exactly as on farther.com | Footer "advisor name, designations", formal/legal contexts |
| `title` | Job title | Under the name; blank for a few advisors (leave out) |
| `email` | Farther email | Contact line; blank for ~1 in 10 (leave out) |
| `phoneDisplay` | "(602) 555-1234" | Contact line; blank for ~4 in 10 (leave out) |
| `phone` | `+16025551234` (machine) | QR, tel: links, structured data |
| `city`, `state` | Office location, joined "City, ST" | Contact or footer |
| `team` | `name`, `url`, `logoUrl` (about a third of advisors); some teams lack a logo | Team attribution only when applicable |
| `profileUrl` | Public farther.com profile | QR code, "visit my profile" links |
| `headshotSquareUrl` | 600×600 JPG | Cards, grids, social, cover slot, closing block |
| `headshotJpgUrl` | Full-size JPG | Print, Office files |
| `headshotUrl` | Original (usually AVIF) | Only AVIF-capable targets |
| `credentials` | Free-text education/licenses ("BA, University of Miami", "Series 65") | Credential list only; not a designation line — use `designations` for the letters |
| `slug` | Stable ID | Internal matching, never displayed |

## The two standard placements

### 1. Cover advisor slot (`data-advisor-slot`)

Bottom-left of the cover (reports, decks, one-pagers). Filled by
`personalize.js` from `data/advisors.json`. Order and fields:

1. Headshot — `headshotSquareUrl`, rounded-full, `object-fit:cover`, `object-position:top`.
2. Name — `displayName` (Arizona Text Light).
3. Title — `title` (small, uppercased, Bronze/Clay).
4. Contact — `email` and/or `phoneDisplay`; location `City, ST` where the piece shows it.

On dark covers the slot uses the light treatment (Limestone text, light
headshot ring) from the deck covers; on light covers it uses the Steel/Charcoal
treatment. The exact sized markup is already in each template — copy it, don't
re-invent the layout.

### 2. "Your Farther advisor" closing block

The canonical markup is `guidelines/client-report/advisor-closing.html`. Paste
it on the last page of every client report, one-pager, fact sheet and guide,
**directly above the disclosure**, in addition to the cover slot. For decks it
goes on the closing slide before the disclosure slide. It holds headshot, name,
title, email, phone and location. One block per piece, always the advisor who
owns the relationship, using their roster record.

## Designations: exact ordering rules

- Take `designations` verbatim from the roster and render in the given order.
- If `designations` is empty but `nameAsPublished` includes trailing letters
  (e.g. "… III", "… CFA"), use `nameAsPublished` for the formal name and do not
  mint a designation list from `credentials`.
- `credentials` is education/licenses free text, not a designation string; use
  it for a "Credentials" list in the Why Farther deck's advisor slide only, and
  cap at four items (as `personalize.js` already does).

## Placement of the ® mark and casing

- "CLU® ChFC® CFP®" — the ® sits directly after the letters with no space.
- Sentence case everywhere else (name is already cased correctly in the roster;
  do not re-case it).

## Where NOT to brand an advisor

- **Internal layers** (advisor meeting brief, IPS QA page): name is fine,
  headshot and contact are optional.
- **Group education / seminar decks**: label as general education; name the
  presenter only when one is supplied, and never present it as personalized
  advice.
- **Sensitive life-event pieces** (death, divorce, incapacity): keep the piece
  calm and people-light; the advisor brand appears in the closing block only,
  never as a hero portrait.

## Filling programmatically

`library/tools/personalize.js` fills every `data-advisor="…"` field in a page:

```js
eval(await readFile(PATH_TO('library/tools/personalize.js')));
html = personalize(html, advisorRecord); // one record from data/advisors.json
```

It sets `name` from `nameAsPublished || displayName`, `title`, `email`, `phone`
(`phoneDisplay`), `location` (`City, ST`), `credentials` (first 4), the
`profile` link/QR, and the `headshot` img (`headshotJpgUrl || headshotUrl`),
leaving any line out when its field is missing. See the fields it reads in
`advisor-branding.json`.

## What never changes

- The roster is the system of record; this spec only describes how to render it.
- "Your Farther advisor" is the fixed heading of the closing block.
- The wordmark is the Farther Intelligent Wealth lockup (`wordmark-iw-dark.svg`
  or `-light.svg`), never the retired plain wordmarks.
