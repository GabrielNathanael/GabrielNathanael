# Stats Bento - design notes

A colorful, stats-first bento README for **Gabriel Nathanael Purba**
([@GabrielNathanael](https://github.com/GabrielNathanael)).

> Iteration note: an earlier Swiss/technical, ink-and-paper direction was rejected as not
> feeling like a creative, colorful bento. It was archived and rebuilt as this: GitHub
> statistics only, in a playful bento of rounded, saturated tiles.

---

## 1. Concept

**A pop data collage.** The README behaves like a sticker sheet of GitHub numbers: a warm paper
ground, fat rounded color tiles of different sizes outlined in ink, chunky display numerals,
monospaced annotations, a saturated contribution heatmap and a language donut. No biography, no
project showcase, no generic stats cards - just the profile's real data, art-directed.

Identity is reduced to one header line (name, role, location) so the statistics stay the subject.

## 2. Visual system

**Canvas** 1000 units wide per band; 1,032 units tall in total. Tiles sit on a 16-unit gutter with
28-unit corner radii.

**Palette** - a vivid pop set with 1.6-unit ink outlines; every tile uses a bright ground with ink type, and there are no dark panels.

| token | hex | role |
|---|---|---|
| INK | `#17120F` | all type, marks and tile outlines |
| WHITE | `#FFFFFF` | page ground |
| CORAL | `#FF6B4A` | repositories tile, heatmap high, language #1, GitHub tile |
| YELLOW | `#FFD23F` | contributions tile, sticker, language #2, website tile |
| TEAL | `#3DDCBF` | streak tile, language #3, Instagram tile |
| LAVENDER | `#B9A7FF` | active-days tile, language #5, LinkedIn tile |
| PINK | `#FF9EC4` | languages tile |
| CREAM TILE | `#FFF0D2` | GitHub-age tile |
| DEEP TEAL | `#0E7C6B` | heatmap peak, accents, language #4 |

**Typography**
- Dela Gothic One - numerals, name, month. Heavy, wide, characterful.
- Barlow - every label, coordinate and unit. Uppercase with wide tracking; at 8-10.5 units
  rather than the usual 6, so the small copy stays readable.

All text is converted to outlines with opentype.js, so nothing depends on fonts installed on the
viewer's machine.

**Motifs** - sparkles, asterisks, dotted rules, rounded heatmap cells, a stacked-cards doodle,
year bars.

## 3. Band map

Everything is composed into one continuous sheet - no separate cards, no gaps:

| # | file | size | content |
|---|------|------|---------|
| 00 | `assets/bands/00-index.svg` | 1000×1032 | four plates stacked edge to edge: header · big numbers · languages · contribution calendar |

## 4. Data

Everything numeric is real, pulled at build time:

- **GitHub REST API** - profile fields, 47 public repositories (37 original, 10 forks), primary language per repo.
- **Public contribution calendar** (`github.com/users/GabrielNathanael/contributions`) - the live contribution total, 371 daily levels, active days, current and longest streaks, and the rolling date range at snapshot time.

`scripts/fetch-stats.mjs` writes `assets/data/stats.json`; `scripts/build-assets.mjs` derives the
peak month, monthly pulse, donut segments, repos-per-year bars and heatmap from it.

### Stats services evaluated

| service | status | used |
|---|---|---|
| github-readme-stats | 200 OK | no - can't be styled into the bento |
| github-readme-streak-stats | 200 OK | no - streak is drawn inline |
| github-readme-activity-graph | **402 Payment Required** | no - not usable |
| ghchart.rshah.org | 200 OK | no - fixed single-color layout |
| github-profile-summary-cards | 200 OK | no - fixed themes only |

The data is rendered directly into the artwork instead of pasting widgets into it.

## 5. Repository structure

```
README.md                     the composition (image bands + real links)
assets/
  bands/                      generated SVG band
  data/stats.json             live data snapshot
  fonts/                      Dela Gothic One + Barlow (OFL) and licenses
  icons/tech/                 GitHub, LinkedIn and Instagram marks (Simple Icons, CC0)
scripts/
  fetch-stats.mjs             GitHub API + contribution calendar → stats.json
  build-assets.mjs            all SVG generation
  preview.mjs                 local GitHub-style preview (light + dark, inlined SVG)
  verify.mjs                  asset/link/SVG integrity checks
.github/workflows/refresh-profile.yml   daily stats refresh
```

## 6. Build

```bash
npm install
node scripts/fetch-stats.mjs     # network; GITHUB_TOKEN optional
node scripts/build-assets.mjs
node scripts/verify.mjs --online
node scripts/preview.mjs          # .cache/preview-{light,dark}.html
```

The workflow runs the first steps daily and commits changed artwork.

## 7. Verification

- Every band rendered in headless Chrome and in Orca's built-in browser, then inspected as a
  bitmap; text collisions and overflow were fixed after inspection.
- `scripts/build-assets.mjs` runs a layout audit on every plate: each text outline's bounding
  box is checked against its tile and against every other text box (70 boxes, no collisions).
- Full composition previewed in light and dark at 880 units and at a 390-unit mobile viewport.
- Big numerals are auto-fitted to their tile (`fit()`), so a longer number can never overflow.
- The footer ticker was removed and the follower/following ledger dropped on request.
- `node scripts/verify.mjs --online` passes: all local references exist, all bands are referenced,
  every SVG is well formed, the stats snapshot is complete, and the outbound links return 200.

## 8. Limitations

- Image-led by design: alt text summarizes each band; micro-labels become tiny at phone widths
  (the display numerals stay legible).
- Contribution counts depend on GitHub's public calendar and only include private work at the
  level GitHub exposes.
- The snapshot stays frozen until the refresh workflow runs.
- The brief listed `gabrielnathanael.site`, but it did not resolve during this build; the live site
  on the GitHub profile is `https://www.gabrielnathanael.com`, which the artwork and links use.

## 9. Credits

Typefaces: Dela Gothic One and Barlow (SIL Open Font License). Technology marks:
[Simple Icons](https://simpleicons.org) (CC0); marks remain trademarks of their owners. Data:
GitHub API and the public contribution calendar.
