#!/usr/bin/env node
// Fails when two places on the site that must say the same thing do not.
//
//   node scripts/check-site.mjs
//
// index.html repeats the Swedish text of data.js for crawlers that run no JavaScript. In
// September 2026 four roles were corrected there and not in data.js, so visitors kept seeing the
// old ones for three months. Stdlib only; no network.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(repo, p), 'utf8');
const problems = [];

const ctx = vm.createContext({});
vm.runInContext(`${read('data.js')};globalThis.out = { T, CASES, ROLES };`, ctx);
const { T, CASES, ROLES } = ctx.out;

const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const index = read('index.html');
const crawler = index.slice(index.indexOf('<div id="root">'));
const section = (id) => new RegExp(`<section id="${id}">([\\s\\S]*?)</section>`).exec(crawler)?.[1] ?? '';
const headings = (id) => [...section(id).matchAll(/<li><strong>([\s\S]*?)<\/strong>/g)].map((m) => text(m[1]));

function sameList(what, inIndex, inData) {
  const norm = (s) => s.toLowerCase().replace(/\s+/g, '');
  for (let i = 0; i < Math.max(inIndex.length, inData.length); i++) {
    if (norm(inIndex[i] ?? '') !== norm(inData[i] ?? '')) {
      problems.push(`${what} ${i + 1}: index.html says "${inIndex[i] ?? '(nothing)'}", data.js says "${inData[i] ?? '(nothing)'}"`);
    }
  }
}
sameList('role', headings('roles'), ROLES.map((r) => `${r.when} · ${r.org} · ${r.title.sv}`));
sameList('build', headings('work'), CASES.map((c) => c.name.join('')));
for (const key of ['heroSub', 'aboutP1', 'aboutP2', 'casesIntro', 'rolesP']) {
  if (!text(crawler).includes(T.sv[key])) problems.push(`index.html does not have the text of T.sv.${key}`);
}

// Every text exists in both languages.
function sameShape(sv, en, path) {
  if (sv === null || typeof sv !== 'object') {
    if (typeof sv !== typeof en || Boolean(sv) !== Boolean(en)) problems.push(`${path}: missing in one language`);
    return;
  }
  for (const k of new Set([...Object.keys(sv), ...Object.keys(en ?? {})])) sameShape(sv[k], en?.[k], `${path}.${k}`);
}
sameShape(T.sv, T.en, 'T');
for (const item of [...CASES, ...ROLES]) {
  for (const [k, v] of Object.entries(item)) {
    if (v && typeof v === 'object' && ('sv' in v || 'en' in v)) sameShape(v.sv, v.en, `${item.num ?? item.when}.${k}`);
  }
}

const artists = [...read('Music.jsx').matchAll(/open\.spotify\.com\/artist\/\w+/g)].map((m) => m[0]);
if (new Set(artists).size !== artists.length) problems.push('Music.jsx: two artists have the same Spotify link');

// Local links and files exist.
const isFile = (p) => existsSync(p) && statSync(p).isFile();
const pages = ['index.html', ...readdirSync(repo).map((d) => join(d, 'index.html')).filter((p) => isFile(join(repo, p)))];
for (const page of pages) {
  const html = read(page);
  for (const [, url] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    if (/^([a-z]+:|\/\/)/i.test(url)) continue;
    const [path, anchor] = url.split('#');
    const at = path === '' ? join(repo, page) : path.startsWith('/') ? join(repo, path) : join(repo, dirname(page), path);
    const file = [at, join(at, 'index.html')].find(isFile);
    if (!file) problems.push(`${page}: ${url} does not exist`);
    else if (anchor && !readFileSync(file, 'utf8').includes(`id="${anchor}"`)) problems.push(`${page}: ${url} has no such place on the page`);
  }
}

for (const p of problems) console.error(p);
if (problems.length > 0) process.exit(1);
console.log(`${ROLES.length} roles, ${CASES.length} builds and ${pages.length} pages agree`);
