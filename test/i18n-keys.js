// Collects every English sentence the player can see, so the Chinese dictionary can be checked for gaps.
import { readFileSync, readdirSync } from 'node:fs';
import { OBJECTS } from '../src/world/objects.js';
import { EVIDENCE, ITEMS, INSIGHTS, QUESTIONS, NOTES, notebook } from '../src/clues.js';
import { PUZZLES } from '../src/puzzles.js';
import { ACHIEVEMENTS, ENDINGS, nightReport } from '../src/report.js';
import { outroLines } from '../src/anomalies.js';
import { initialContext, STATES } from '../src/machine.js';
import { CLAUSE2, CLAUSE3, CLAUSE213 } from '../src/timing.js';

const src = (dir) => readdirSync(new URL(`../src/${dir}`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL(`../src/${dir}${f}`, import.meta.url), 'utf8'));
const files = [...src(''), ...src('ui/'), ...src('world/')].filter((f) => !f.includes('export const LANGS'));
const STR = String.raw`'((?:[^'\\\n]|\\.)*)'`;
const unq = (s) => s.replace(/\\'/g, "'");
const grab = (re, text) => [...text.matchAll(re)].map((m) => unq(m[1]));

export function collectKeys() {
  const keys = new Set();
  // player-facing text only: not identifiers (lowercase words), colours, CSS or code
  const add = (s) => {
    if (typeof s !== 'string' || !/[A-Za-z]{2,}/.test(s)) return;
    if (/^[a-z][\w-]*$/.test(s) || /^(step )?danced$|^step danced$/.test(s) || /^\d{1,2}:\d{2} AM$/.test(s) || /^\s|^\.{0,2}\/|&#|^#|calc\(|\dpx|=>|\$\{|^[A-Z][a-z]+[A-Z]\w*$/.test(s)) return;
    keys.add(s);
  };
  for (const f of files) {
    // t('...'), say('...'), alert('...'), and the story records the machine writes
    for (const re of [new RegExp(String.raw`\bt\(${STR}`, 'g'), new RegExp(String.raw`\bsay\(${STR}`, 'g'), new RegExp(String.raw`\balert\(${STR}`, 'g'),
      new RegExp(String.raw`\bedit\([^,]+, '(?:guest|ghost)', ${STR}`, 'g'), new RegExp(String.raw`\bsight\([^,]+, ${STR}`, 'g'), new RegExp(String.raw`\bobserve\([^,]+, ${STR}`, 'g'),
      new RegExp(String.raw`\?\s*${STR}\s*:\s*${STR}`, 'g'), new RegExp(String.raw`\blist\(${STR}, [^\n]*?, ${STR}\)`, 'g')]) {
      for (const m of f.matchAll(re)) { add(unq(m[1])); if (m[2]) add(unq(m[2])); }
    }
  }
  // small tables of labels written as plain object literals in main.js, lease.js, screens.js, pause.js, casefile.js
  for (const f of files) {
    for (const block of f.match(/const (?:ALERTS|FATE|FLOOR_NAMES|TITLES|NAMES|CAPTIONS|VOL_LABELS|FLOOR|PIXELS|TABS) = [\s\S]*?\n?\};|const (?:PIXELS|TABS) = \[[^\n]*\];/g) ?? []) for (const s of grab(new RegExp(STR, 'g'), block)) add(s);
  }
  [CLAUSE2, CLAUSE3, CLAUSE213, 'TENANT', 'LANDLORD', 'Guest', 'Ghost'].forEach(add);
  // data
  for (const e of Object.values(EVIDENCE)) [e.title, e.text, e.date].forEach(add);
  for (const i of Object.values(ITEMS)) [i.name, i.text, i.textOpen, i.use].forEach(add);
  for (const i of INSIGHTS) [i.title, i.text].forEach(add);
  for (const q of QUESTIONS) add(q.text);
  for (const n of Object.values(NOTES)) add(n.text);
  for (const p of Object.values(PUZZLES)) [p.title, p.text, p.label, p.hint, p.done, p.wrong, p.locked].forEach(add);
  for (const a of ACHIEVEMENTS) [a.title, a.text].forEach(add);
  for (const e of Object.values(ENDINGS)) [e.title, e.line].forEach(add);
  // objects in many situations: every state, first to third look, and the story flags that change their text
  const flags = [
    {}, { lights: 'OFF' }, { signed: true }, { burned: true }, { mode: 'story' }, { doorOpen: true },
    { items: ['b1key', 'lease1987', 'candy', 'flashlight', 'battery', 'diary'] }, { evidence: ['mimic', 'lease1987'] },
    { cat: { 4: true, 3: true, 2: true, 1: true } }, { solved: { dance4: true, fuse213: true, drawer313: true, sign1: true } }, { tenant: 'ghost' },
  ];
  for (const o of OBJECTS) {
    add(o.name);
    for (const state of STATES) for (const f of flags) for (const n of [0, 1, 2, 3]) {
      const ctx = { ...initialContext(), ...f, inspected: { [o.id]: n } };
      try { add(o.text({ state, ctx, n })); } catch { /* not reachable */ }
      try { for (const a of o.actions?.({ state, ctx }) ?? []) { add(a.label); add(a.done); } } catch { /* not reachable */ }
    }
  }
  for (const f of flags) {
    const c = { ...initialContext(), ...f };
    for (const s of notebook(c).identities) add(s);
    for (const s of outroLines(c)) add(s);
    for (const end of Object.keys(ENDINGS)) for (const [k, v] of nightReport({ ...c, insights: [] }, end).rows) { add(k); add(v); }
  }
  for (const s of outroLines({ ...initialContext(), insights: ['faceInPhoto'] })) add(s);
  for (const s of outroLines({ ...initialContext(), burned: true })) add(s);
  // static page text
  const html = readFileSync(new URL('../play/index.html', import.meta.url), 'utf8').replace(/<style>[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, '');
  for (const m of html.matchAll(/>([^<>]+)</g)) { const s = m[1].replace(/\s+/g, ' ').trim(); if (/[A-Za-z]{2,}/.test(s)) add(s); }
  for (const m of html.matchAll(/(?:aria-label|title)="([^"]+)"/g)) add(m[1]);
  return keys;
}
