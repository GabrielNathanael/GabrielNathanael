#!/usr/bin/env node
/**
 * GN/IDX v2 - "Stats Bento".
 * Generates every SVG band of the profile README from live GitHub data.
 * Run `node scripts/fetch-stats.mjs` first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { W, C, D, createType, createIcons, svgDoc } from './lib/design.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'bands');

const stats = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'stats.json'), 'utf8'));
const { text: T, width, fit, drainTextBoxes } = createType(path.join(ROOT, 'assets', 'fonts'));
const icon = createIcons(path.join(ROOT, 'assets', 'icons', 'tech'));

/* --------------------------------- helpers -------------------------------- */
const P = C;
let plateTiles = [];
const tile = (x, y, w, h, fill, r = 28, o = {}) => {
  plateTiles.push({ x, y, w, h });
  return D.rect(x, y, w, h, fill, { rx: r, stroke: C.ink, sw: 1.6, ...o });
};
const label = (x, y, s, fill = C.ink, o = {}) =>
  T(s.toUpperCase(), { fam: 'mono', size: 10.5, tracking: 1.6, fill, x, y, ...o, size: Math.max(o.size ?? 10.5, 10) });
const tiny = (x, y, s, fill = C.ink, o = {}) =>
  T(s.toUpperCase(), { fam: 'mono', size: 8.5, tracking: 1.1, fill, x, y, ...o, size: Math.max(o.size ?? 8.5, 8) });
const big = (x, y, s, size, fill = C.ink, o = {}) =>
  T(s, { fam: 'display', size, fill, x, y, tracking: -2, ...o });

function asterisk(cx, cy, r, color, spokes = 6, w = 2.4) {
  return Array.from({ length: spokes }, (_, i) => {
    const a = (i / spokes) * Math.PI * 2;
    return D.line(cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, { stroke: color, width: w });
  }).join('');
}

function sparkle(cx, cy, r, color) {
  return `<path d="M ${cx} ${cy - r} Q ${cx} ${cy} ${cx + r} ${cy} Q ${cx} ${cy} ${cx} ${cy + r} Q ${cx} ${cy} ${cx - r} ${cy} Q ${cx} ${cy} ${cx} ${cy - r} Z" fill="${color}"/>`;
}

function cardStack(x, y, color) {
  return `${D.rect(x, y + 16, 52, 52, 'none', { rx: 10, stroke: color, sw: 2.5 })}
${D.rect(x + 10, y + 8, 52, 52, 'none', { rx: 10, stroke: color, sw: 2.5 })}
${D.rect(x + 20, y, 52, 52, color, { rx: 10 })}
${D.circle(x + 46, y + 26, 4, { fill: C.pink })}`;
}

function donut(cx, cy, r, thickness, segments, gap = 4) {
  const circ = 2 * Math.PI * r;
  const val = (s) => s.value ?? s.count;
  const total = segments.reduce((n, s) => n + val(s), 0);
  let offset = 0;
  return segments
    .map((s) => {
      const len = (val(s) / total) * circ;
      const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${s.color}" stroke-width="${thickness}" stroke-dasharray="${Math.max(len - gap, 1).toFixed(2)} ${circ.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
      offset += len;
      return el;
    })
    .join('');
}

const monthName = (key) => {
  const [y, m] = key.split('-');
  return `${new Date(Date.UTC(+y, +m - 1, 1)).toLocaleString('en', { month: 'short', timeZone: 'UTC' }).toUpperCase()} ${y.slice(2)}`;
};
const monthShort = (key) => monthName(key).slice(0, 3);

/** integer percentages that always add up to 100 (largest remainder) */
function shares(values) {
  const total = values.reduce((a, b) => a + b, 0);
  const raw = values.map((v) => (v / total) * 100);
  const out = raw.map(Math.floor);
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac);
  let rest = 100 - out.reduce((a, b) => a + b, 0);
  for (let k = 0; k < rest; k += 1) out[order[k].i] += 1;
  return out;
}

const monthly = (() => {
  const map = new Map();
  for (const d of stats.contributions.days) {
    const k = d.date.slice(0, 7);
    const m = map.get(k) || { key: k, sum: 0, active: 0 };
    m.sum += d.level;
    if (d.level > 0) m.active += 1;
    map.set(k, m);
  }
  return [...map.values()];
})();
const peak = monthly.reduce((a, b) => (b.sum > a.sum ? b : a));

const plates = [];
function band(h, body) {
  auditPlate(h);
  plates.push({ h, body });
}

/** Flags text that leaves its tile or overlaps other text. */
function auditPlate(h) {
  const boxes = drainTextBoxes();
  const issues = [];
  for (const t of boxes) {
    const { x1, y1, x2, y2 } = t.bb;
    if (x1 < 2 || x2 > W - 2 || y1 < 2 || y2 > h - 2) issues.push(`outside canvas: "${t.str}"`);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const owner = plateTiles.find((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h);
    if (owner) {
      const m = 4;
      if (x1 < owner.x + m - 1 || x2 > owner.x + owner.w - m + 1 || y1 < owner.y + m - 1 || y2 > owner.y + owner.h - m + 1) {
        issues.push(`tile edge: "${t.str}" [${x1.toFixed(0)},${y1.toFixed(0)} → ${x2.toFixed(0)},${y2.toFixed(0)}] in tile [${owner.x},${owner.y} → ${owner.x + owner.w},${owner.y + owner.h}]`);
      }
    }
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i].bb;
      const b = boxes[j].bb;
      const ix = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
      const iy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
      if (ix > 2 && iy > 2) issues.push(`text overlap: "${boxes[i].str}" / "${boxes[j].str}" (${ix.toFixed(0)}×${iy.toFixed(0)})`);
    }
  }
  if (issues.length) {
    console.warn(`\nlayout audit: ${issues.length} issue(s)`);
    for (const s of issues) console.warn('  !', s);
  } else {
    console.log(`layout audit: ${boxes.length} text boxes, no collisions`);
  }
  plateTiles = [];
}

/* ================================= 00 HEAD ================================ */
function head() {
  const H = 120;
  const nameSize = fit('GABRIEL NATHANAEL PURBA', 'display', 690, 32);
  const body = `
${label(30, 46, 'JAKARTA / INDONESIA')}
${big(26, 92, 'GABRIEL NATHANAEL PURBA', nameSize)}
${tiny(30, 108, 'FULL-STACK DEVELOPER', C.dim)}

<g transform="rotate(-4 850 52)">
  ${D.rect(760, 30, 170, 34, C.yellow, { rx: 17, stroke: C.ink, sw: 1.4 })}
  ${T('GITHUB STATS / 2026', { fam: 'mono', size: 9, tracking: 1.6, fill: C.ink, x: 845, y: 51, anchor: 'middle' })}
</g>
${sparkle(958, 48, 14, C.coral)}
${D.circle(948, 96, 5, { fill: C.deepTeal })}
${D.circle(966, 96, 5, { fill: C.coral })}
${D.line(30, 116, 970, 116, { stroke: C.inkLineSoft, dash: '2 6' })}
`;
  band(H, body);
}

/* =============================== 01 NUMBERS ============================== */
function numbers() {
  const H = 336;
  const maxSum = Math.max(...monthly.map((m) => m.sum));
  const barW = 24;
  const gap = 14;
  const bx = 40;
  const baseY = 288;
  const sMain = fit('355', 'display', 500, 138);
  const sRepos = fit('47', 'display', 220, 78);
  const sStreak = fit('13', 'display', 140, 62);
  const sActive = fit('97', 'display', 140, 62);
  const bars = monthly
    .map((m, i) => {
      const h = Math.max(6, (m.sum / maxSum) * 54);
      return D.rect(bx + i * (barW + gap), baseY - h, barW, h, m.key === peak.key ? C.coral : C.ink, { rx: 4 });
    })
    .join('');

  const body = `
${tile(16, 16, 560, 304, C.yellow)}
${label(40, 50, 'CONTRIBUTIONS / LAST YEAR')}
${big(34, 178, String(stats.contributions.total), sMain)}
${tiny(40, 202, `${stats.contributions.from.replaceAll('-', '.')}  -  ${stats.contributions.to.replaceAll('-', '.')}`, C.ink, { size: 8 })}
${asterisk(516, 62, 18, C.coral, 6, 3)}
${tiny(40, 220, 'MONTHLY ACTIVITY', C.ink, { size: 6.5 })}
${bars}
${tiny(40, 302, monthShort(monthly[0].key), C.ink, { size: 6 })}
${tiny(516, 302, monthShort(monthly[monthly.length - 1].key), C.ink, { size: 6, anchor: 'end' })}

${tile(592, 16, 392, 144, C.coral)}
${big(612, 100, String(stats.repos.total), sRepos)}
${label(614, 122, 'PUBLIC REPOS')}
${tiny(614, 138, `${stats.repos.original} ORIGINAL  /  ${stats.repos.forks} FORKS`, C.ink, { size: 6.5 })}
${cardStack(862, 42, C.ink)}

${tile(592, 176, 188, 144, C.teal)}
${big(610, 250, String(stats.contributions.longestStreak).padStart(2, '0'), sStreak, C.ink)}
${tiny(612, 274, 'LONGEST STREAK', C.ink, { size: 6.5 })}
${asterisk(742, 204, 9, C.coral, 5, 2)}

${tile(796, 176, 188, 144, C.lavender)}
${big(814, 250, String(stats.contributions.activeDays), sActive)}
${tiny(816, 274, 'ACTIVE DAYS', C.ink, { size: 6.5 })}
`;
  band(H, body);
}

/* ================================ 02 INDEX =============================== */
function languages() {
  const H = 296;
  const langs = stats.repos.languages;
  const shown = langs.slice(0, 6);
  const other = stats.repos.original - shown.reduce((n, l) => n + l.count, 0);
  const colors = [C.coral, C.yellow, C.teal, C.deepTeal, C.lavender, C.ash, '#C9B8A8'];
  const segs = [...shown.map((l, i) => ({ ...l, color: colors[i] })), { name: 'Other', count: other, color: colors[6] }];
  const yearSize = fit('2022', 'display', 272, 64);

  const pct = shares(segs.map((s) => s.count));
  const legend = segs
    .map((s, i) => {
      const y = 88 + i * 22;
      return `${D.rect(300, y - 6.5, 7, 7, s.color, { rx: 2 })}
${tiny(314, y, s.name, C.ink, { size: 8.5 })}
${tiny(620, y, `${String(s.count).padStart(2, '0')} / ${pct[i]}%`, C.ink, { size: 8, anchor: 'end' })}`;
    })
    .join('');

  const body = `
${tile(16, 16, 632, 264, C.pink)}
${label(40, 48, 'LANGUAGES', C.ink)}
${D.circle(170, 158, 66, { stroke: 'rgba(23,18,15,0.08)', width: 22 })}
${donut(170, 158, 66, 22, segs, 3.5)}
${big(170, 170, String(stats.repos.original), 34, C.ink, { anchor: 'middle' })}
${tiny(170, 186, 'ORIGINAL REPOS', C.ink, { size: 7, anchor: 'middle' })}
${tiny(300, 64, 'TOP LANGUAGES', C.dim, { size: 7 })}
${tiny(620, 64, 'REPOS / SHARE', C.dim, { size: 7, anchor: 'end' })}
${legend}

${tile(664, 16, 320, 264, C.creamTile)}
${label(688, 48, 'ON GITHUB SINCE')}
${big(684, 120, '2022', yearSize)}
${tiny(688, 142, '4 YEARS ON GITHUB', C.ink, { size: 6.5 })}
${tiny(688, 158, 'JAKARTA / INDONESIA', C.ink, { size: 6.5 })}
${tiny(688, 194, 'REPOS CREATED PER YEAR', C.ink, { size: 6, opacity: 0.6 })}
${(() => {
  const years = stats.repos.byYear;
  const maxY = Math.max(...years.map((d) => d.count), 1);
  const bw = 34;
  const gapY = 16;
  return years
    .map((d, i) => {
      const h = Math.max(4, (d.count / maxY) * 34);
      const x = 688 + i * (bw + gapY);
      return `${D.rect(x, 246 - h, bw, h, d.year === '2022' ? C.coral : C.ink, { rx: 4 })}
${tiny(x + bw / 2, 258, d.year.slice(2), C.ink, { size: 6, anchor: 'middle', opacity: 0.7 })}`;
    })
    .join('');
})()}
`;
  band(H, body);
}

/* =============================== 03 GARDEN =============================== */
function garden() {
  const H = 280;
  const c = stats.contributions;
  const x0 = 48;
  const y0 = 88;
  const pitch = 13.2;
  const cell = 10;
  const days = c.days;
  const startDow = new Date(`${days[0].date}T00:00:00Z`).getUTCDay();
  const ramp = ['#F1E6D2', '#FFE08A', '#FFB067', '#FF6B4A', '#C22900'];
  const peakSize = fit(monthShort(peak.key), 'display', 160, 46);
  const cells = days
    .map((d, i) => {
      const dow = new Date(`${d.date}T00:00:00Z`).getUTCDay();
      const week = Math.floor((i + startDow) / 7);
      return D.rect(x0 + week * pitch, y0 + dow * pitch, cell, cell, ramp[d.level], { rx: 2.5 });
    })
    .join('');

  const months = [];
  let prev = '';
  days.forEach((d, i) => {
    const m = d.date.slice(0, 7);
    if (m !== prev) {
      const week = Math.floor((i + startDow) / 7);
      if (week > 0) months.push(tiny(x0 + week * pitch, y0 - 12, monthShort(m), C.ink, { size: 6.5, opacity: 0.6 }));
      prev = m;
    }
  });

  const body = `
${tile(16, 16, 968, 248, '#FBF6EC', 28)}
${label(36, 46, 'CONTRIBUTIONS', C.ink)}
${tiny(964, 46, `${days.length} DAYS  ·  ${c.activeDays} ACTIVE`, C.ink, { size: 6.5, anchor: 'end' })}
${months.join('')}
${['MON', 'WED', 'FRI'].map((d, i) => tiny(42, y0 + (1 + i * 2) * pitch + 8, d, C.ink, { size: 5.5, anchor: 'end', opacity: 0.5 })).join('')}
${cells}
${tiny(48, 202, 'LESS', C.ink, { size: 6 })}
${ramp.map((col, i) => D.rect(76 + i * 14, 194, 9, 9, col, { rx: 2 })).join('')}
${tiny(152, 202, 'MORE', C.ink, { size: 6 })}

${D.line(780, 76, 780, 232, { stroke: C.inkLine, width: 0.8 })}
${tiny(800, 92, 'MOST ACTIVE MONTH', C.ink, { size: 6.5 })}
${big(796, 142, monthShort(peak.key), peakSize, C.coral)}
${tiny(800, 160, peak.key.slice(0, 4), C.ink, { size: 7 })}
${tiny(800, 194, `LONGEST STREAK  ${c.longestStreak}D`, C.ink, { size: 6.5 })}
${tiny(800, 210, `CURRENT STREAK  ${c.currentStreak}D`, C.ink, { size: 6.5 })}
${tiny(800, 226, `TOTAL  ${c.total}`, C.ink, { size: 6.5, opacity: 0.7 })}
`;
  band(H, body);
}

/* ================================ assemble =============================== */
head();
numbers();
languages();
garden();

// One continuous sheet: every plate stacked edge to edge, no gaps.
{
  const total = plates.reduce((n, p) => n + p.h, 0);
  let y = 0;
  const body = plates
    .map((p) => {
      const g = `<g transform="translate(0 ${y})">${p.body}</g>`;
      y += p.h;
      return g;
    })
    .join('\n');
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(
    path.join(OUT, '00-index.svg'),
    svgDoc(
      W,
      total,
      `${D.rect(0, 0, W, total, '#FFFFFF')}${body}`,
      'Stats Bento: Gabriel Nathanael Purba - contributions, repositories, streaks, languages and contribution calendar',
    ),
  );
  console.log(`wrote assets/bands/00-index.svg (${W} x ${total})`);
}

console.log('\ncomposition complete.');


