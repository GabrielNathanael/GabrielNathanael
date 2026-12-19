#!/usr/bin/env node
/**
 * Offline integrity check for the README composition.
 *  - every local image/link target exists
 *  - every SVG is well formed (balanced tags)
 *  - every generated band is referenced exactly where expected
 *  - stats.json carries the fields the artwork reads
 * Pass --online to also probe the outbound links.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const online = process.argv.includes('--online');
const problems = [];
const notes = [];

const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
const refs = [...readme.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
const localRefs = refs.filter((r) => !/^(https?:|mailto:|#)/.test(r));
const remoteRefs = [...new Set(refs.filter((r) => /^https?:/.test(r)))];

const SVG_VOID = new Set(['br', 'hr', 'img', 'line', 'rect', 'circle', 'path', 'ellipse', 'polygon', 'polyline', 'stop', 'use']);

function checkSvg(file) {
  const s = fs.readFileSync(file, 'utf8');
  if (!s.trimStart().startsWith('<svg')) problems.push(`${file}: does not start with <svg`);
  if (!s.trimEnd().endsWith('</svg>')) problems.push(`${file}: does not end with </svg>`);
  const cleaned = s
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '');
  const stack = [];
  for (const m of cleaned.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, name, , self] = m;
    if (close) {
      const top = stack.pop();
      if (top !== name) problems.push(`${file}: </${name}> closes <${top}>`);
    } else if (!self && !SVG_VOID.has(name)) {
      stack.push(name);
    }
  }
  if (stack.length) problems.push(`${file}: unclosed ${stack.join(', ')}`);
}

for (const r of localRefs) {
  const file = path.join(ROOT, r);
  if (!fs.existsSync(file)) {
    problems.push(`missing local target: ${r}`);
    continue;
  }
  if (fs.statSync(file).size === 0) problems.push(`empty file: ${r}`);
  if (r.endsWith('.svg')) checkSvg(file);
}

const bands = fs.readdirSync(path.join(ROOT, 'assets', 'bands')).filter((f) => f.endsWith('.svg'));
for (const b of bands) {
  if (!readme.includes(`assets/bands/${b}`)) problems.push(`band not referenced in README: ${b}`);
}
notes.push(`${localRefs.length} local references checked, ${bands.length} bands present`);

const stats = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'data', 'stats.json'), 'utf8'));
for (const key of ['user', 'repos', 'contributions']) {
  if (!stats[key]) problems.push(`stats.json missing ${key}`);
}
if (!Array.isArray(stats.contributions?.days) || stats.contributions.days.length < 300) {
  problems.push('stats.json contribution days look incomplete');
}
notes.push(`stats snapshot: ${stats.contributions.total} contributions, ${stats.repos.total} repos, generated ${stats.generatedAt.slice(0, 10)}`);

if (online) {
  for (const url of remoteRefs) {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
      notes.push(`${res.status} ${url}${res.status === 999 ? ' (bot-blocked by the host, link is valid)' : ''}`);
      if (res.status >= 400 && ![403, 429, 999].includes(res.status)) problems.push(`link returned ${res.status}: ${url}`);
    } catch (err) {
      problems.push(`link unreachable: ${url} (${err.message})`);
    }
  }
}

for (const n of notes) console.log('·', n);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error('✗', p);
  process.exit(1);
}
console.log('\nAll checks passed.');
