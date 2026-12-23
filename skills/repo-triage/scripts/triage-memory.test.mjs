import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./triage-memory.mjs', import.meta.url));
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('shows all items when there is no memory', () => {
  const root = setup();
  const report = apply(root, [issue(1), issue(2)]);
  assert.deepEqual(numbers(report.items), [1, 2]);
  assert.deepEqual(report.stillOpen, []);
  assert.equal(report.skipped, 0);
});

test('a second run separates open results, waiting items, and new items', () => {
  const root = setup();
  record(root, [issue(1), issue(2)], [result(1, 'close'), result(2, 'wait')]);

  const report = apply(root, [issue(1), issue(2), issue(3)]);

  assert.deepEqual(numbers(report.items), [3]);
  assert.deepEqual(report.stillOpen, [
    { number: 1, title: 'Item 1', url: 'https://x.test/1', step: 'close', note: 'Note 1' },
  ]);
  assert.equal(report.skipped, 1);
});

test('a kept item stays away until another person acts', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'close')]);
  succeed(root, ['decide', 'Acme/App', '1', 'keep', 'Still useful']);

  assert.equal(apply(root, [issue(1)]).skipped, 1);

  const [item] = apply(root, [issue(1, { at: '2026-02-01T00:00:00Z' })]).items;
  assert.equal(item.previous.decision, 'keep');
  assert.equal(item.previous.reason, 'Still useful');
});

test('a new result keeps the earlier decision', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'close')]);
  succeed(root, ['decide', 'acme/app', '1', 'keep', 'Still useful']);
  const changed = [issue(1, { at: '2026-02-01T00:00:00Z' })];
  record(root, changed, [result(1, 'reply')]);
  assert.equal(apply(root, changed).skipped, 1);
});

test('an item that the viewer answered is skipped', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'reply')]);
  const answered = issue(1, { at: '2026-02-01T00:00:00Z', role: 'viewer' });
  assert.equal(apply(root, [answered]).skipped, 1);
});

test('a new stale warning brings an item back', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'wait')]);
  const warned = { ...issue(1), staleWarning: { at: '2026-03-01T00:00:00Z' } };
  assert.deepEqual(numbers(apply(root, [warned]).items), [1]);
});

test('own PRs are always shown', () => {
  const root = setup();
  const own = { ...issue(1), type: 'pr', authorRole: 'viewer' };
  record(root, [own], [result(1, 'continue')]);
  const [item] = apply(root, [own]).items;
  assert.equal(item.previous.step, 'continue');
});

test('record removes closed items only when the data is complete', () => {
  const root = setup();
  record(root, [issue(1), issue(2)], [result(1, 'close'), result(2, 'close')]);
  record(root, [issue(2)], [], { truncated: true });
  assert.deepEqual(Object.keys(memory(root).items), ['1', '2']);
  record(root, [issue(2)], [], { scope: 'mine' });
  assert.deepEqual(Object.keys(memory(root).items), ['1', '2']);
  record(root, [issue(2)], []);
  assert.deepEqual(Object.keys(memory(root).items), ['2']);
});

test('fails on bad input and leaves the memory unchanged', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'close')]);
  const before = memory(root);
  const collected = writeJson(root, 'c.json', collectedData([issue(1)]));

  const unknownItem = writeJson(root, 'r1.json', [result(9, 'close')]);
  assertFails(run(root, ['record', collected, unknownItem]), /Item 9 is not in/);
  const badStep = writeJson(root, 'r2.json', [result(1, 'merge')]);
  assertFails(run(root, ['record', collected, badStep]), /Each result needs/);
  assertFails(run(root, ['decide', 'acme/app', '9', 'keep']), /no recorded result/);
  assertFails(run(root, ['decide', 'acme/app', '1', 'maybe']), /must be keep or close/);
  assertFails(run(root, ['apply', badStep]), /Not the output of collect-open-items/);
  assertFails(run(root, ['apply', join(root, 'none.json')]), /Cannot read/);
  assertFails(run(root, ['apply']), /Wrong number of arguments/);
  assertFails(run(root, ['other']), /Unknown command/);
  assert.deepEqual(memory(root), before);
});

test('does not overwrite a broken memory file', () => {
  const root = setup();
  record(root, [issue(1)], [result(1, 'close')]);
  const path = memoryFile(root);
  writeFileSync(path, '{ broken');
  const collected = writeJson(root, 'c.json', collectedData([issue(1)]));
  const results = writeJson(root, 'r.json', [result(1, 'close')]);
  assertFails(run(root, ['record', collected, results]), /Not valid JSON/);
  assert.equal(readFileSync(path, 'utf8'), '{ broken');
  writeFileSync(path, '{"version": 9, "items": {}}');
  assertFails(run(root, ['apply', collected]), /Unknown memory format/);
});

test('prints help', () => {
  assert.match(succeed(setup(), ['--help']), /^Usage:/);
});

function issue(number, { at = '2026-01-01T00:00:00Z', role = 'other' } = {}) {
  return {
    type: 'issue',
    number,
    title: `Item ${number}`,
    url: `https://x.test/${number}`,
    authorRole: 'other',
    lastActivity: { kind: 'comment', by: 'alex', role, at },
  };
}

function result(number, step) {
  return { number, step, note: `Note ${number}` };
}

function collectedData(items, overrides = {}) {
  const collectedAt = '2026-01-10T00:00:00Z';
  return { repo: 'acme/app', scope: 'all', truncated: false, collectedAt, items, ...overrides };
}

function apply(root, items) {
  const path = writeJson(root, 'collected.json', collectedData(items));
  return JSON.parse(succeed(root, ['apply', path]));
}

function record(root, items, results, overrides) {
  const collected = writeJson(root, 'collected.json', collectedData(items, overrides));
  succeed(root, ['record', collected, writeJson(root, 'results.json', results)]);
}

function numbers(items) {
  return items.map((item) => item.number);
}

function memoryFile(root) {
  const folder = join(root, 'home', '.agents', 'triage');
  assert.deepEqual(readdirSync(folder), ['acme__app.json']);
  return join(folder, 'acme__app.json');
}

function memory(root) {
  return JSON.parse(readFileSync(memoryFile(root), 'utf8'));
}

function writeJson(root, name, value) {
  const path = join(root, name);
  writeFileSync(path, JSON.stringify(value));
  return path;
}

function assertFails(outcome, pattern) {
  assert.equal(outcome.status, 1);
  assert.equal(outcome.stdout, '');
  assert.match(outcome.stderr, pattern);
}

function succeed(root, args) {
  const outcome = run(root, args);
  assert.equal(outcome.status, 0, outcome.stderr);
  return outcome.stdout;
}

function run(root, args) {
  const env = { ...process.env, HOME: join(root, 'home') };
  delete env.TRIAGE_DIR;
  return spawnSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8', env });
}

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'triage-memory-test-'));
  tempRoots.push(root);
  mkdirSync(join(root, 'home'));
  return root;
}
