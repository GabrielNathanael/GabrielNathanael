#!/usr/bin/env node
/**
 * Pulls live profile data into assets/data/stats.json.
 *
 * Sources
 *  - GitHub REST API  (profile, repositories, languages)
 *  - GitHub public contribution calendar (HTML fragment, no auth needed)
 *
 * Set GITHUB_TOKEN in the environment to raise API rate limits
 * (the refresh workflow does this automatically).
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOGIN = process.env.PROFILE_LOGIN || 'GabrielNathanael';
const OUT = join(ROOT, 'assets', 'data', 'stats.json');
const TOKEN = process.env.GITHUB_TOKEN || '';

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': `${LOGIN}-profile-index`,
  'X-GitHub-Api-Version': '2022-11-28',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};

async function getJSON(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

function parseContributions(html) {
  const days = [];
  for (const tag of html.match(/<td[^>]*>/g) || []) {
    if (!tag.includes('ContributionCalendar-day')) continue;
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const level = tag.match(/data-level="(\d)"/)?.[1];
    if (date && level) days.push({ date, level: Number(level) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const total = Number(
    html.match(/([\d,]+)\s*contributions?\s*in the last year/)?.[1]?.replace(/,/g, '') || 0,
  );
  return { days, total };
}

function streaks(days) {
  const active = (d) => d.level > 0;
  let longest = 0;
  let longestRange = { from: null, to: null };
  let run = 0;
  let runStart = null;
  for (const d of days) {
    if (active(d)) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestRange = { from: runStart, to: d.date };
      }
    } else {
      run = 0;
    }
  }
  // current streak: walk back from the last day; a pending (empty) today
  // does not break yesterday's streak
  let i = days.length - 1;
  if (i >= 0 && !active(days[i])) i -= 1;
  const currentEnd = i;
  let current = 0;
  while (i >= 0 && active(days[i])) {
    current += 1;
    i -= 1;
  }
  const currentRange = {
    from: current ? days[i + 1].date : null,
    to: current ? days[currentEnd].date : null,
  };
  const activeDays = days.filter(active).length;
  return { current, longest, activeDays, longestRange, currentRange };
}

async function main() {
  const user = await getJSON(`https://api.github.com/users/${LOGIN}`);
  const repos = await getJSON(`https://api.github.com/users/${LOGIN}/repos?per_page=100&type=owner`);

  const own = repos.filter((r) => !r.fork);
  const langCount = new Map();
  for (const r of own) {
    if (!r.language) continue;
    langCount.set(r.language, (langCount.get(r.language) || 0) + 1);
  }
  const byYearMap = new Map();
  for (const r of own) {
    const y = r.created_at.slice(0, 4);
    byYearMap.set(y, (byYearMap.get(y) || 0) + 1);
  }
  const byYear = [...byYearMap.entries()].sort().map(([year, count]) => ({ year, count }));
  const languages = [...langCount.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const res = await fetch(`https://github.com/users/${LOGIN}/contributions`, {
    headers: { 'User-Agent': headers['User-Agent'] },
  });
  if (!res.ok) throw new Error(`contributions: ${res.status}`);
  const { days, total } = parseContributions(await res.text());
  const { current, longest, activeDays, longestRange, currentRange } = streaks(days);

  const bestLevel = Math.max(...days.map((d) => d.level));
  const data = {
    generatedAt: new Date().toISOString(),
    login: LOGIN,
    user: {
      name: user.name,
      location: user.location,
      website: user.blog?.startsWith('http') ? user.blog : `https://${user.blog}`,
      followers: user.followers,
      following: user.following,
      publicRepos: user.public_repos,
      createdAt: user.created_at,
    },
    repos: {
      total: repos.length,
      original: own.length,
      forks: repos.length - own.length,
      stars: repos.reduce((n, r) => n + (r.stargazers_count || 0), 0),
      languages,
      byYear,
    },
    contributions: {
      total,
      from: days[0]?.date,
      to: days[days.length - 1]?.date,
      days,
      currentStreak: current,
      longestStreak: longest,
      longestRange,
      currentRange,
      activeDays,
      bestLevel,
    },
  };

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 2) + '\n');
  console.log(
    `wrote ${OUT}\n  ${data.contributions.total} contributions · ${data.repos.total} repos · ` +
      `streak ${current}/${longest} · ${languages[0]?.name} leads`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
