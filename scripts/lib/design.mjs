/**
 * Design system for the GN/IDX profile README.
 * Everything is generated as self-contained SVG: text is converted to
 * outlines so it renders identically on every machine.
 */
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';

export const W = 1000;

export const C = {
  ink: '#17120F',
  cream: '#FFF6E7',
  paper: '#FFF6E7',
  coral: '#FF6B4A',
  yellow: '#FFD23F',
  teal: '#3DDCBF',
  lavender: '#B9A7FF',
  pink: '#FF9EC4',
  creamTile: '#FFF0D2',
  deepTeal: '#0E7C6B',
  ash: '#8C8478',
  dim: '#6B6257',
  line: 'rgba(23,18,15,0.20)',
  lineSoft: 'rgba(23,18,15,0.10)',
  creamLine: 'rgba(255,246,231,0.24)',
  creamLineSoft: 'rgba(255,246,231,0.12)',
  inkLine: 'rgba(23,18,15,0.22)',
  inkLineSoft: 'rgba(23,18,15,0.10)',
};

function readFont(file) {
  const buf = fs.readFileSync(file);
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

export function createType(fontDir) {
  const fonts = {
    display: readFont(path.join(fontDir, 'DelaGothicOne-Regular.ttf')),
    mono: readFont(path.join(fontDir, 'Barlow-Regular.ttf')),
    monoMed: readFont(path.join(fontDir, 'Barlow-SemiBold.ttf')),
    serif: readFont(path.join(fontDir, 'Barlow-Regular.ttf')),
  };
  const textBoxes = [];

  function width(str, fam, size, tracking = 0) {
    const f = fonts[fam];
    let w = 0;
    for (const ch of str) w += f.getAdvanceWidth(ch, size) + tracking;
    return w - (str.length ? tracking : 0);
  }

  /** Text as vector outlines. Returns an SVG <path>. */
  function text(str, opts = {}) {
    const {
      fam = 'mono', size = 11, x = 0, y = 0, fill = C.paper, tracking = 0,
      anchor = 'start', stroke = null, strokeWidth = 1, opacity = 1, dx = 0, dy = 0,
    } = opts;
    const f = fonts[fam];
    const total = width(str, fam, size, tracking);
    let cx = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
    const parts = [];
    const acc = new opentype.Path();
    const missing = new Set();
    for (const ch of str) {
      const glyph = f.charToGlyph(ch);
      const draw = glyph.index === 0 && ch.trim() ? ' ' : ch;
      if (draw !== ch && !missing.has(ch)) {
        missing.add(ch);
        console.warn(`missing glyph ${JSON.stringify(ch)} in ${fam}${str ? ` (in ${JSON.stringify(str)})` : ''}`);
      }
      const gp = f.getPath(draw, cx, y, size);
      parts.push(gp.toPathData(2));
      acc.extend(gp);
      cx += f.getAdvanceWidth(draw, size) + tracking;
    }
    textBoxes.push({ str, bb: acc.getBoundingBox() });
    const paint = stroke
      ? `fill="none" stroke="${stroke}" stroke-width="${strokeWidth}"`
      : `fill="${fill}"`;
    return `<g transform="translate(${dx} ${dy})"><path d="${parts.join(' ')}" ${paint} opacity="${opacity}"/></g>`;
  }

  function fit(str, fam, maxWidth, maxSize = 200, tracking = 0) {
    const at100 = width(str, fam, 100, tracking);
    return Math.min(maxSize, (maxWidth / at100) * 100);
  }

  function drainTextBoxes() {
    const out = textBoxes.slice();
    textBoxes.length = 0;
    return out;
  }

  return { fonts, width, text, fit, drainTextBoxes };
}

export function createIcons(iconDir) {
  const cache = new Map();
  return function icon(slug, x, y, size, fill = C.paper) {
    if (!cache.has(slug)) {
      const src = fs.readFileSync(path.join(iconDir, `${slug}.svg`), 'utf8');
      const ds = [...src.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
      if (!ds.length) throw new Error(`no path in icon ${slug}`);
      cache.set(slug, ds.join(' '));
    }
    return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path d="${cache.get(slug)}" fill="${fill}"/></g>`;
  };
}

export function svgDoc(w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">
<title>${title}</title>
<defs>
<pattern id="dots-paper" width="14" height="14" patternUnits="userSpaceOnUse">
<circle cx="1" cy="1" r="0.7" fill="${C.paper}" opacity="0.10"/>
</pattern>
<pattern id="dots-ink" width="14" height="14" patternUnits="userSpaceOnUse">
<circle cx="1" cy="1" r="0.7" fill="${C.ink}" opacity="0.13"/>
</pattern>
<pattern id="hatch-paper" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
<line x1="0" y1="0" x2="0" y2="6" stroke="${C.paper}" stroke-width="0.6" opacity="0.22"/>
</pattern>
</defs>
${body}
</svg>
`;
}

/* ------------------------------- primitives ------------------------------ */

export const D = {
  rect: (x, y, w, h, fill, o = {}) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${o.rx ? ` rx="${o.rx}"` : ''}${o.opacity != null ? ` opacity="${o.opacity}"` : ''}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 1}"` : ''}/>`,

  line: (x1, y1, x2, y2, o = {}) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.stroke || C.line}" stroke-width="${o.width || 1}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} opacity="${o.opacity ?? 1}"/>`,

  circle: (cx, cy, r, o = {}) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" ${o.fill ? `fill="${o.fill}"` : 'fill="none"'}${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.width || 1}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} opacity="${o.opacity ?? 1}"/>`,

  dots: (x, y, w, h, tone = 'paper') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#dots-${tone})"/>`,

  barcode: (x, y, w, h, seed, fill = C.paper) => {
    let hash = 2166136261;
    for (const ch of seed) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619) >>> 0;
    const out = [];
    let cx = x;
    let i = 0;
    while (cx < x + w) {
      hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
      const bw = 1 + (hash % 3);
      const gap = 1 + ((hash >> 7) % 3);
      if (i % 2 === 0) out.push(`<rect x="${cx.toFixed(1)}" y="${y}" width="${bw}" height="${h}" fill="${fill}"/>`);
      cx += bw + gap;
      i += 1;
    }
    return out.join('');
  },

  ruler: (x, y, w, o = {}) => {
    const step = o.step || 10;
    const parts = [];
    let i = 0;
    for (let cx = x; cx <= x + w; cx += step) {
      const major = i % 5 === 0;
      parts.push(D.line(cx, y, cx, y + (major ? 8 : 4), { stroke: o.stroke || C.line, width: 0.8 }));
      i += 1;
    }
    return parts.join('');
  },

  crosshair: (cx, cy, r, o = {}) =>
    D.line(cx - r, cy, cx + r, cy, { stroke: o.stroke || C.line, width: 0.8 }) +
    D.line(cx, cy - r, cx, cy + r, { stroke: o.stroke || C.line, width: 0.8 }) +
    D.circle(cx, cy, o.dot || 2, { fill: o.fill || C.verm }),

  arrow: (x, y, len, o = {}) => {
    const s = o.stroke || C.paper;
    const d = o.dir === 'up-right' ? -1 : 1;
    return (
      D.line(x, y, x + len, y, { stroke: s, width: o.width || 1.2 }) +
      `<path d="M ${x + len - 8} ${y - 8 * d} L ${x + len} ${y} L ${x + len - 8} ${y + 8 * d}" fill="none" stroke="${s}" stroke-width="${o.width || 1.2}"/>`
    );
  },

  /** blocky corner registration marks */
  corners: (x, y, w, h, len = 12, stroke = C.line) =>
    [
      [x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1],
    ].map(([cx, cy, sx, sy]) => D.line(cx, cy, cx + len * sx, cy, { stroke, width: 1 }) + D.line(cx, cy, cx, cy + len * sy, { stroke, width: 1 })).join(''),
};
