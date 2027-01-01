import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./sync-shared.mjs', import.meta.url));
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the copies in this repo match scripts/shared/', () => {
  const root = makeRoot();
  const result = run(root, ['--check']);
  assert.equal(result.status, 0, result.stderr);
});

test('copies shared scripts into each skill that uses them', () => {
  const root = makeRoot();
  const repo = makeRepo(root, 'shared v2\n');

  const result = run(root, ['--root', repo]);

  assert.equal(result.status, 0, result.stderr);
  for (const skill of ['summarize-changes', 'verify-in-practice']) {
    const copy = join(repo, 'skills', skill, 'scripts', 'collect-changes.mjs');
    assert.equal(readFileSync(copy, 'utf8'), 'shared v2\n');
  }
});

test('--check fails and copies nothing when a copy differs', () => {
  const root = makeRoot();
  const repo = makeRepo(root, 'shared v2\n');
  const copy = join(repo, 'skills', 'verify-in-practice', 'scripts', 'collect-changes.mjs');

  const result = run(root, ['--check', '--root', repo]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /skills\/verify-in-practice\/scripts\/collect-changes\.mjs/);
  assert.equal(readFileSync(copy, 'utf8'), 'old\n');
});

test('fails when a skill folder is missing', () => {
  const root = makeRoot();
  const repo = makeRepo(root, 'shared\n');
  rmSync(join(repo, 'skills', 'verify-in-practice'), { recursive: true });

  const result = run(root, ['--root', repo]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /skills\/verify-in-practice/);
});

test('fails when a skill has no scripts folder', () => {
  const root = makeRoot();
  const repo = makeRepo(root, 'shared\n');
  rmSync(join(repo, 'skills', 'verify-in-practice', 'scripts'), { recursive: true });

  const result = run(root, ['--root', repo]);

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /skills\/verify-in-practice\/scripts/);
  assert.doesNotMatch(result.stderr, /ENOENT/);
});

function makeRoot() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'sync-shared-')));
  tempRoots.push(root);
  mkdirSync(join(root, 'home'));
  return root;
}

function makeRepo(root, content) {
  const repo = join(root, 'repo');
  mkdirSync(join(repo, 'scripts', 'shared'), { recursive: true });
  writeFileSync(join(repo, 'scripts', 'shared', 'collect-changes.mjs'), content);
  for (const skill of ['summarize-changes', 'verify-in-practice']) {
    mkdirSync(join(repo, 'skills', skill, 'scripts'), { recursive: true });
    writeFileSync(join(repo, 'skills', skill, 'scripts', 'collect-changes.mjs'), 'old\n');
  }
  writeFileSync(join(repo, 'scripts', 'shared', 'prepare-review.mjs'), content);
  for (const skill of ['review-own', 'review-pr']) {
    mkdirSync(join(repo, 'skills', skill, 'scripts'), { recursive: true });
  }
  return repo;
}

function run(root, args) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  env.GIT_CONFIG_GLOBAL = '/dev/null';
  env.GIT_CONFIG_NOSYSTEM = '1';
  return spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...env, HOME: join(root, 'home') },
  });
}
