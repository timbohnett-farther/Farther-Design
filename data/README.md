# Farther advisor roster

This is every active Farther advisor, pulled nightly from the Sanity CMS behind
farther.com. The same data powers the public advisor profile pages. It is
vendored **in this design system** so every builder reads one source of truth.

| File | Use it for |
|---|---|
| `advisors.json` | Full roster. The file Claude should read. |
| `advisors.csv` | The same data as a flat table. Opens cleanly in Excel. |

`advisors.json` is an object: `{ about, lastChanged, count, advisors: [ … ] }`.
Read `advisors` for the list. Both files are rewritten only when the roster
actually changes, so the commit history works as a change log.

## Field guide

| Field | What it is | Notes |
|---|---|---|
| `displayName` | Name without designations, e.g. "Alan Gappinger" | Use this in headlines, greetings, and cards. Keeps Jr./Sr. |
| `designations` | Letters after the name, e.g. `["CLU®", "ChFC®", "CFP®"]` | Taken from the published name, marks included. Can also include degrees like MBA, JD, PhD. |
| `nameAsPublished` | Name exactly as it appears on farther.com | Use this when the full formal name is needed. |
| `title` | Job title | Blank for a couple of advisors. |
| `email` | Farther email | Blank for about 1 in 10. |
| `phone` | Phone in one standard format, e.g. `+16025551234` | Blank for about 4 in 10. Sanity stores ten different formats; this is cleaned up. |
| `phoneExt` | Extension, if any | Rare. |
| `phoneDisplay` | Phone formatted for print, e.g. "(602) 555-1234" | Use this in anything a person will read. |
| `city`, `state` | Office location | A few are blank. |
| `team` | `name`, `url`, `logoUrl` of the advisor's team, or blank | About a third of advisors belong to a team. Some teams have no logo. |
| `profileUrl` | Public profile page on farther.com | |
| `headshotUrl` | Original photo file | Most are AVIF, which PowerPoint, Word and many older tools can't open. |
| `headshotJpgUrl` | Same photo as a full-size JPG | Use for print or anything going into Office files. |
| `headshotSquareUrl` | 600 × 600 JPG, cropped square | Use for cards, grids, and social graphics. |
| `credentials` | Education, licenses, and affiliations as listed on the profile | Free text, e.g. "BA, University of Miami" or "Series 65". Not a clean designation list; use `designations` for that. |
| `slug` | The advisor's unique ID (end of the profile link) | Stays the same even if a name changes. |

### Headshot sizes

Headshots are served by Sanity, which resizes and converts them on request. You
can build any size by changing the numbers after the original `headshotUrl`:

```
<headshotUrl>?w=1200&h=1200&fit=crop&fm=jpg&q=90    large square
<headshotUrl>?w=300&fm=jpg                           small, original shape
```

`fm=jpg` converts to JPG. `fit=crop` crops to the exact width and height.

## How the nightly refresh works

`.github/workflows/refresh-advisors.yml` runs every night at 2:00 AM Phoenix
time. It runs `scripts/refresh_advisors.py`, which sends the query in
`scripts/advisors.groq` to Sanity, cleans the results, and rewrites
`data/advisors.json` / `data/advisors.csv` only if something changed. No keys
are required — the data is already public on farther.com.

- **Safety check:** if Sanity returns nothing, or the roster shrinks by more
  than 15% in one pull, the run stops and writes nothing. To accept a big drop
  on purpose, run the workflow by hand with **force** checked.
- **Run by hand:** Actions → Refresh advisor roster → Run workflow (about 20
  seconds).