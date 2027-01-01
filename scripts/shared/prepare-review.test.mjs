import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./prepare-review.mjs', import.meta.url));

test('fetches a fork PR into a detached worktree and preserves the original checkout', (t) => {
  const { run, git, base, head, repo } = fixture(t);
  const target = run('origin', 'refs/heads/main', 'refs/pull/42/head');
  assert.equal(target.temporary, true);
  assert.equal(target.range, base + '..' + head);
  assert.equal(git(target.path, 'rev-parse', 'HEAD'), head);
  assert.equal(git(target.path, 'branch', '--show-current'), '');
  assert.equal(git(repo, 'rev-parse', 'HEAD'), base);
  git(repo, 'worktree', 'remove', target.path);
  assert.equal(git(repo, 'worktree', 'list', '--porcelain').split('worktree ').length, 2);
});

test('pins the head fetched after a force push', (t) => {
  const { run, git, repo, root, env, remote, base } = fixture(t);
  git(remote, 'switch', '--detach', base);
  git(remote, 'commit', '--allow-empty', '-m', 'replacement');
  const replacement = git(remote, 'rev-parse', 'HEAD');
  const refs = git(repo, 'show-ref');
  writeFileSync(
    join(root, 'git'),
    `#!/bin/sh
export PATH="$ORIGINAL_PATH"
if [ "$1" = fetch ]; then
  git -C "$HOME/remote" update-ref refs/pull/42/head HEAD || exit 1
fi
exec git "$@"
`,
    { mode: 0o755 },
  );
  env.ORIGINAL_PATH = env.PATH;
  env.PATH = root + ':' + env.PATH;
  const target = run('origin', 'refs/heads/main', 'refs/pull/42/head');
  assert.equal(target.range, base + '..' + replacement);
  assert.equal(git(target.path, 'rev-parse', 'HEAD'), replacement);
  assert.equal(git(repo, 'show-ref'), refs);
});

test('reuses a clean matching checkout but isolates untracked and tracked edits', (t) => {
  const { run, git, repo, base } = fixture(t);
  const prepare = () => run('origin', 'refs/heads/main', 'refs/heads/main');
  assert.deepEqual(prepare(), { path: repo, temporary: false, range: base + '..' + base });
  for (const file of ['notes', 'tracked']) {
    const path = join(repo, file);
    writeFileSync(path, 'mine');
    const target = prepare();
    assert.equal(target.temporary, true);
    assert.equal(git(target.path, 'status', '--porcelain'), '');
    assert.equal(readFileSync(path, 'utf8'), 'mine');
    git(repo, 'worktree', 'remove', target.path);
    if (file === 'notes') rmSync(path);
  }
});

test('excludes upstream changes from an unpublished branch when local main is stale', (t) => {
  const { run, git, repo, remote, base, head } = fixture(t);
  git(remote, 'update-ref', 'refs/heads/main', head);
  git(repo, 'fetch', 'origin', 'refs/pull/42/head');
  git(repo, 'switch', '-c', 'topic', 'FETCH_HEAD');
  git(repo, 'commit', '--allow-empty', '-m', 'local');
  const target = run('.', 'refs/heads/main', 'refs/heads/topic');
  assert.equal(target.range, head + '..' + git(repo, 'rev-parse', 'HEAD'));
  assert.equal(git(repo, 'rev-parse', 'main'), base);
});

test('supports unpublished local branches', (t) => {
  const { run, git, repo, base } = fixture(t);
  git(repo, 'branch', '--unset-upstream', 'main');
  git(repo, 'switch', '-c', 'topic');
  git(repo, 'commit', '--allow-empty', '-m', 'local');
  const target = run('.', 'refs/heads/main', 'refs/heads/topic');
  assert.equal(target.range, base + '..' + git(repo, 'rev-parse', 'HEAD'));
  assert.equal(target.temporary, false);
});

test('rejects unknown remotes, invalid refspecs and missing targets without switching branches', (t) => {
  const { run, git, repo } = fixture(t);
  assert.throws(() => run('other', 'refs/heads/main', 'refs/heads/topic'), /Unknown remote/);
  assert.throws(
    () => run('origin', 'refs/heads/main', 'refs/heads/main:refs/heads/other'),
    /check-ref-format/,
  );
  assert.throws(() => run('origin', 'refs/heads/main', 'refs/pull/9/head'), /refs\/pull\/9\/head/);
  assert.equal(git(repo, 'branch', '--show-current'), 'main');
});

function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'prepare-review-test-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = {
    PATH: process.env.PATH,
    HOME: root,
    TMPDIR: root,
    CODEX_HOME: root,
    CLAUDE_CONFIG_DIR: root,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
  const git = (cwd, ...args) =>
    execFileSync('git', args, { cwd, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  const remote = join(root, 'remote');
  const repo = join(root, 'repo');
  git(root, 'init', '-b', 'main', remote);
  writeFileSync(join(remote, 'tracked'), 'original');
  git(remote, 'add', 'tracked');
  git(remote, 'commit', '-m', 'base');
  const base = git(remote, 'rev-parse', 'HEAD');
  git(root, 'clone', remote, repo);
  git(remote, 'switch', '--detach');
  git(remote, 'commit', '--allow-empty', '-m', 'change');
  const head = git(remote, 'rev-parse', 'HEAD');
  git(remote, 'update-ref', 'refs/pull/42/head', head);
  function run(...args) {
    const result = spawnSync(process.execPath, [script, ...args], {
      cwd: repo,
      env,
      encoding: 'utf8',
    });
    if (result.status !== 0) throw new Error(result.stderr);
    return JSON.parse(result.stdout);
  }
  return { run, git, base, head, repo, root, env, remote };
}
