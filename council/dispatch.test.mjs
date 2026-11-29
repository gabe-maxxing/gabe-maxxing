import { test } from 'node:test';
import assert from 'node:assert/strict';
import { councilTasks, recentlyDumped, oneLine } from './dispatch.mjs';

test('only tasks owned by the free council are dispatched', () => {
  const readme = '| T01 | Brain | Claude Code (cloud) | x |\n| T11 | Review | Grok + ChatGPT Go + free council | all |\n';
  const files = { T01: '# T01\nOwner: Claude Code (cloud)\n', T11: '# T11\nOwners: Grok (30), ChatGPT Go, free council\n', T15: '# T15\nOwner: free-council\n' };
  assert.deepEqual(councilTasks(readme, files).map(t => t.id), ['T11', 'T15']);
});

test('cooldown: one DUMP per task per window', () => {
  const now = Date.parse('2026-11-29T06:00:00Z');
  const lines = [{ time: now - 2 * 3600e3, text: 'DUMP T11 free-council · groq/llama ideas' }];
  assert.equal(recentlyDumped('T11', lines, now, 6), true);
  assert.equal(recentlyDumped('T11', lines, now, 1), false);
  assert.equal(recentlyDumped('T12', lines, now, 6), false);
});

test('inbox lines are flattened to one line', () => {
  assert.equal(oneLine('a\n\n b  c', 4), 'a b ');
});
