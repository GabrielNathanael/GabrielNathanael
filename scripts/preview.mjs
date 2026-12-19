#!/usr/bin/env node
/**
 * Renders a local approximation of the README as it appears on GitHub
 * (light + dark) so the full composition can be inspected in a browser.
 * Output goes to .cache/preview-{light,dark}.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataUri = (rel) =>
  `data:image/svg+xml;base64,${fs.readFileSync(path.join(ROOT, rel)).toString('base64')}`;
const bands = fs
  .readdirSync(path.join(ROOT, 'assets', 'bands'))
  .filter((f) => f.endsWith('.svg'))
  .sort();

const links = '';

function page(theme) {
  const dark = theme === 'dark';
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>README preview (${theme})</title>
<style>
  body { margin: 0; background: ${dark ? '#0d1117' : '#ffffff'}; }
  .markdown-body {
    max-width: 880px; margin: 0 auto; padding: 32px;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
    color: ${dark ? '#e6edf3' : '#1f2328'}; line-height: 1.5; font-size: 16px;
  }
  .markdown-body p { margin: 0 0 16px; }
  .markdown-body img { max-width: 100%; box-sizing: content-box; vertical-align: baseline; }
  .markdown-body a { text-decoration: none; }
  h1 { font-size: 14px; font-weight: 500; color: ${dark ? '#7d8590' : '#656d76'}; font-family: ui-monospace, monospace; letter-spacing: 2px; }
</style></head>
<body><div class="markdown-body">
<h1>README RENDER TEST / ${theme.toUpperCase()}</h1>
<p>${bands.map((b) => `<img src="${dataUri(`assets/bands/${b}`)}" alt="${b}" width="100%">`).join('\n')}</p>
<p align="center">${links}</p>
</div></body></html>`;
}

for (const theme of ['light', 'dark']) {
  const out = path.join(ROOT, '.cache', `preview-${theme}.html`);
  fs.writeFileSync(out, page(theme));
  console.log('wrote', path.relative(ROOT, out));
}
