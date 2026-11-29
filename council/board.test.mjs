import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEvent, parseArchive, parseInbox, parseNtfy, parseTasks, dedupe, buildBoard, main } from './board.mjs';

const T0 = Date.parse('2026-11-29T01:10:00Z');

test('CLAIM in the body takes the next word as seat', () => {
  const e = parseEvent({ message: 'CLAIM T01 claude-code', time: T0 });
  assert.equal(e.verb, 'CLAIM'); assert.equal(e.task, 'T01'); assert.equal(e.seat, 'claude-code');
});

test('seat and verb from the ntfy title, note from the body', () => {
  const e = parseEvent({ title: 'DONE T07 claude-code', message: 'https://github.com/x/y/pull/3 Whitney runs on Ubuntu 24.04', time: T0 });
  assert.equal(e.verb, 'DONE'); assert.equal(e.task, 'T07'); assert.equal(e.seat, 'claude-code');
  assert.match(e.note, /pull\/3 Whitney/);
});

test('BLOCKED without a seat does not mistake the reason for a seat', () => {
  const e = parseEvent({ message: 'BLOCKED T03 needs a Cloudflare token', time: T0 });
  assert.equal(e.seat, '?'); assert.equal(e.note, 'needs a Cloudflare token');
});

test('DONE with a known seat word right after the id', () => {
  assert.equal(parseEvent({ message: 'DONE T09 codex https://x/pr/1', time: T0 }).seat, 'codex');
});

test('lines without a verb are ignored, verbs need a task id', () => {
  assert.equal(parseEvent({ message: 'just a DUMP of thoughts', time: T0 }), null);
  assert.equal(parseEvent({ message: 'we are DONE for tonight', time: T0 }), null);
});

test('archive headings parse, STEER blocks are skipped', () => {
  const md = '\n### 🎼 STEER conductor · 01:00 UTC\n\nCLAIM T09 nobody\n\n### 🧠 CLAIM T04 claude-code · 01:20 UTC\n\nstarting stats\n\n### 🧠 idea · 01:30 UTC\n\nfree text\n';
  const ev = parseArchive('2026-11-29', md);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].task, 'T04'); assert.equal(ev[0].seat, 'claude-code');
  assert.equal(ev[0].time, Date.parse('2026-11-29T01:20:00Z'));
});

test('inbox fallback lines carry the seat column', () => {
  const ev = parseInbox('2026-11-29', '# x\n01:05 UTC · claude-code · CLAIM T01 claude-code · shared brain\n01:50 UTC · codex · DONE T02 https://x/pull/185 merged\nnoise\n');
  assert.deepEqual(ev.map(e => [e.verb, e.task, e.seat]), [['CLAIM', 'T01', 'claude-code'], ['DONE', 'T02', 'codex']]);
});

test('ntfy json lines, bad lines and keepalives are skipped', () => {
  const body = [
    JSON.stringify({ event: 'open' }),
    'not json',
    JSON.stringify({ event: 'message', time: T0 / 1000, title: 'CLAIM T05 claude-code', message: 'court' }),
  ].join('\n');
  const ev = parseNtfy(body);
  assert.equal(ev.length, 1); assert.equal(ev[0].task, 'T05');
});

test('the same line from ntfy and inbox counts once', () => {
  const a = { verb: 'CLAIM', task: 'T01', seat: '?', time: T0, note: '' };
  const b = { verb: 'CLAIM', task: 'T01', seat: 'claude-code', time: T0 + 60000, note: '' };
  const out = dedupe([a, b]);
  assert.equal(out.length, 1); assert.equal(out[0].seat, 'claude-code');
});

test('task table parse', () => {
  const t = parseTasks('| ID | Task | Owner | Where |\n|---|---|---|---|\n| T01 | Shared brain | Claude Code (cloud) | repo |\n| T11 | Review | Grok + free council | all |\n');
  assert.deepEqual(t.map(x => x.id), ['T01', 'T11']); assert.equal(t[1].owner, 'Grok + free council');
});

test('board keeps the newest event per task and flags silent claims', () => {
  const tasks = [{ id: 'T01', title: 'Brain', owner: 'Claude Code' }, { id: 'T02', title: 'Donations', owner: 'Codex' }, { id: 'T03', title: 'Sec', owner: 'Claude Code' }];
  const ev = [
    { verb: 'CLAIM', task: 'T01', seat: 'claude-code', time: T0, note: '' },
    { verb: 'DONE', task: 'T01', seat: 'claude-code', time: T0 + 3600e3, note: 'https://x/pull/10 live' },
    { verb: 'CLAIM', task: 'T02', seat: 'codex', time: T0, note: '' },
  ];
  const md = buildBoard(tasks, ev, T0 + 3 * 3600e3);
  assert.match(md, /\| T01 \| Brain \| Claude Code \| DONE \| claude-code \| 2026-11-29 02:10 UTC \| https:\/\/x\/pull\/10 live \|/);
  assert.match(md, /\| T02 .*CLAIM \(silent >2 h\) \| codex/);
  assert.match(md, /\| T03 \| Sec \| Claude Code \| open \|/);
});

test('pipes in notes do not break the table', () => {
  const md = buildBoard([], [{ verb: 'DONE', task: 'T09', seat: 'codex', time: T0, note: 'a | b' }], T0);
  assert.match(md, /a \\\| b/);
});

test('main merges git copies and ntfy, survives a 429', async () => {
  const root = await mkdtemp(join(tmpdir(), 'board-'));
  await mkdir(join(root, 'brain/inbox'), { recursive: true });
  await mkdir(join(root, 'tasks'));
  await writeFile(join(root, 'tasks/README.md'), '| T01 | Shared brain | Claude Code | here |\n| T02 | Donations | Codex | there |\n');
  await writeFile(join(root, 'brain/inbox/2026-11-29.md'), '01:05 UTC · claude-code · CLAIM T01 claude-code\n');
  await writeFile(join(root, 'brain/2026-11-29.md'), '\n### 🧠 CLAIM T02 codex · 01:15 UTC\n\ndonations\n');
  const md = await main({ root, now: T0, fetchImpl: async () => ({ ok: false, status: 429 }) });
  assert.match(md, /\| T01 .*CLAIM \| claude-code/);
  assert.match(md, /\| T02 .*CLAIM \| codex/);
  assert.equal(await readFile(join(root, 'tasks/STATUS.md'), 'utf8'), md);
});

test('DONE and BLOCKED posted in the same minute: DONE is the state', () => {
  const ev = [
    { verb: 'DONE', task: 'T01', seat: 'claude-code', time: T0, note: 'pr' },
    { verb: 'BLOCKED', task: 'T01', seat: 'claude-code', time: T0, note: 'optional secret' },
  ];
  assert.match(buildBoard([], ev, T0), /\| T01 .*\| DONE \| claude-code/);
});
