import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./friction.mjs', import.meta.url));
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('logs a skill entry with repo context', () => {
  const { root, repo } = setupRepo('git@github.com:acme/Widget.git');
  const result = run(repo, root, [
    'log',
    '--scope',
    'skill',
    '--skill',
    'implement-spec',
    '--category',
    'unclear-docs',
    '--summary',
    'Step 3 does not say where the output goes',
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^logged: \d{8}-\d{6}-[0-9a-f]{4} in /);
  const [entry] = readLog(root, 'skills', 'implement-spec');
  assert.equal(entry.status, 'open');
  assert.equal(entry.skill, 'implement-spec');
  assert.equal(entry.repo, 'acme/Widget');
  assert.equal(entry.branch, 'main');
});

test('logs a repo entry under the remote slug', () => {
  const { root, repo } = setupRepo('https://github.com/acme/Widget.git');
  const result = logRepo(repo, root, 'Date test fails near midnight');
  assert.equal(result.status, 0, result.stderr);
  const [entry] = readLog(root, 'repos', 'acme-widget');
  assert.equal(entry.category, 'flaky-test');
  assert.equal(entry.skill, null);
});

test('uses the folder name when the repo has no origin', () => {
  const { root, repo } = setupRepo(null);
  assert.equal(logRepo(repo, root, 'No origin').status, 0);
  assert.equal(readLog(root, 'repos', 'repo').length, 1);
});

test('counts a repeated open entry instead of adding a new one', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  logRepo(repo, root, 'Same problem');
  const second = logRepo(repo, root, 'Same problem');
  assert.match(second.stdout, /^repeated: .* \(seen 2 times\)/);
  const entries = readLog(root, 'repos', 'acme-widget');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].seen.length, 2);
});

test('rejects a repo entry outside git', () => {
  const root = makeRoot();
  const folder = join(root, 'plain');
  mkdirSync(folder);
  const result = logRepo(folder, root, 'Anything');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /needs a git repository/);
});

test('rejects a skill entry without a skill name', () => {
  const { root, repo } = setupRepo(null);
  const result = run(repo, root, [
    'log',
    '--scope',
    'skill',
    '--category',
    'bug',
    '--summary',
    'x',
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing --skill/);
});

test('rejects an unknown category', () => {
  const { root, repo } = setupRepo(null);
  const result = run(repo, root, ['log', '--scope', 'repo', '--category', 'meh', '--summary', 'x']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid --category "meh"/);
});

test('show lists open entries and hides resolved ones', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  logRepo(repo, root, 'First');
  logRepo(repo, root, 'Second');
  const [first] = readLog(root, 'repos', 'acme-widget');
  const resolved = run(repo, root, [
    'resolve',
    '--id',
    first.id,
    '--status',
    'done',
    '--note',
    'PR 4',
  ]);
  assert.equal(resolved.status, 0, resolved.stderr);

  const open = run(repo, root, ['show', '--here']);
  assert.match(open.stdout, /## repo: acme-widget/);
  assert.match(open.stdout, /Second/);
  assert.doesNotMatch(open.stdout, /First/);

  const all = run(repo, root, ['show', '--all']);
  assert.match(all.stdout, /\[done\]: First/);
  assert.match(all.stdout, /note: PR 4/);
});

test('show reports an empty log', () => {
  const { root, repo } = setupRepo(null);
  const result = run(repo, root, ['show']);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /^no open friction entries/);
});

test('resolve fails for an unknown id', () => {
  const { root, repo } = setupRepo(null);
  const result = run(repo, root, ['resolve', '--id', 'nope', '--status', 'dropped']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /no entry with id nope/);
});

test('fails on a corrupt log line', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  mkdirSync(join(root, 'friction', 'repos'), { recursive: true });
  writeFileSync(join(root, 'friction', 'repos', 'acme-widget.jsonl'), '{not json\n');
  const result = run(repo, root, ['show']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid JSON on line 1/);
});

function logRepo(cwd, root, summary) {
  return run(cwd, root, [
    'log',
    '--scope',
    'repo',
    '--category',
    'flaky-test',
    '--summary',
    summary,
  ]);
}

function setupRepo(remote) {
  const root = makeRoot();
  const repo = join(root, 'repo');
  mkdirSync(repo);
  git(repo, root, ['init', '-q', '-b', 'main']);
  if (remote) {
    git(repo, root, ['remote', 'add', 'origin', remote]);
  }
  return { root, repo };
}

function makeRoot() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'friction-')));
  tempRoots.push(root);
  mkdirSync(join(root, 'home'));
  return root;
}

function readLog(root, dir, name) {
  return readFileSync(join(root, 'friction', dir, `${name}.jsonl`), 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

function run(cwd, root, args) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: 'utf8',
    env: isolatedEnv(root),
  });
}

function git(cwd, root, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env: isolatedEnv(root) }).trim();
}

function isolatedEnv(root) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith('GIT_') && name !== 'FRICTION_DIR',
    ),
  );
  return {
    ...env,
    HOME: join(root, 'home'),
    FRICTION_DIR: join(root, 'friction'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CEILING_DIRECTORIES: root,
  };
}
