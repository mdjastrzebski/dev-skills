import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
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
  assert.equal(entry.repo, 'github.com/acme/Widget');
  assert.equal(entry.branch, 'main');
});

test('logs a repo entry under the remote slug', () => {
  const { root, repo } = setupRepo('https://github.com/acme/Widget.git');
  const result = logRepo(repo, root, 'Date test fails near midnight');
  assert.equal(result.status, 0, result.stderr);
  const [entry] = readLog(root, 'repos', 'github.com__acme__widget');
  assert.equal(entry.category, 'flaky-test');
  assert.equal(entry.skill, null);
});

test('keeps the host and the full path in the slug', () => {
  const cases = [
    ['https://gitlab.com/a/b/c.git', 'gitlab.com__a__b__c'],
    ['ssh://git@git.example.com:2222/team/app.git', 'git.example.com__team__app'],
    ['git@github.com:acme/widget', 'github.com__acme__widget'],
  ];
  for (const [remote, slug] of cases) {
    const { root, repo } = setupRepo(remote);
    assert.equal(logRepo(repo, root, 'Remote case').status, 0);
    assert.equal(readLog(root, 'repos', slug).length, 1, remote);
  }
});

test('does not mix a repo with a dash in its name and a folder', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  const dashed = join(root, 'acme-widget');
  mkdirSync(dashed);
  git(dashed, root, ['init', '-q', '-b', 'main']);
  assert.equal(logRepo(repo, root, 'In remote repo').status, 0);
  assert.equal(logRepo(dashed, root, 'In folder repo').status, 0);
  const slugs = readdirSync(join(root, 'friction', 'repos')).toSorted();
  assert.equal(slugs.length, 2);
  assert.ok(slugs.includes('github.com__acme__widget.jsonl'));
});

test('keeps repos without origin apart even when the folder names match', () => {
  const root = makeRoot();
  const first = join(root, 'one', 'app');
  const second = join(root, 'two', 'app');
  for (const folder of [first, second]) {
    mkdirSync(folder, { recursive: true });
    git(folder, root, ['init', '-q', '-b', 'main']);
  }
  assert.equal(logRepo(first, root, 'In first').status, 0);
  assert.equal(logRepo(second, root, 'In second').status, 0);
  const files = readdirSync(join(root, 'friction', 'repos'));
  assert.equal(files.length, 2);
  assert.ok(files.every((file) => /^local__app-[0-9a-f]{8}\.jsonl$/.test(file)));
  const here = run(first, root, ['show', '--here']);
  assert.match(here.stdout, /In first/);
  assert.doesNotMatch(here.stdout, /In second/);
});

test('fails when the origin remote does not parse', () => {
  const { root, repo } = setupRepo('/srv/git/widget.git');
  const result = logRepo(repo, root, 'Bad remote');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /cannot parse the origin remote/);
  assert.equal(existsSync(join(root, 'friction', 'repos')), false);
});

test('counts a repeated open entry instead of adding a new one', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  logRepo(repo, root, 'Same problem');
  const second = logRepo(repo, root, 'Same problem');
  assert.match(second.stdout, /^repeated: .* \(seen 2 times\)/);
  const entries = readLog(root, 'repos', 'github.com__acme__widget');
  assert.equal(entries.length, 1);
  assert.equal(entries[0].seen.length, 2);
});

test('a repeated entry keeps the evidence of each occurrence', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  const log = (evidence) =>
    run(repo, root, [
      'log',
      '--scope',
      'repo',
      '--category',
      'flaky-test',
      '--summary',
      'Same problem',
      '--evidence',
      evidence,
    ]);
  assert.equal(log('first failure').status, 0);
  assert.equal(log('second failure').status, 0);
  const entries = readLog(root, 'repos', 'github.com__acme__widget');
  assert.equal(entries[0].evidence, 'first failure');
  assert.equal(entries[0].laterEvidence.length, 1);
  assert.equal(entries[0].laterEvidence[0].evidence, 'second failure');
  const shown = run(repo, root, ['show', '--here']);
  assert.match(shown.stdout, /evidence: first failure/);
  assert.match(shown.stdout, /evidence \(\d{4}-\d{2}-\d{2}\): second failure/);
});

test('a repeat waits for the lock and keeps an entry appended meanwhile', async () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  logRepo(repo, root, 'Same problem');
  const file = join(root, 'friction', 'repos', 'github.com__acme__widget.jsonl');
  const before = readFileSync(file, 'utf8');
  writeFileSync(`${file}.lock`, '');
  const repeat = runAsync(repo, root, [
    'log',
    '--scope',
    'repo',
    '--category',
    'flaky-test',
    '--summary',
    'Same problem',
  ]);
  await delay(300);
  assert.equal(readFileSync(file, 'utf8'), before);
  appendFileSync(file, `${JSON.stringify({ id: 'other', status: 'open', seen: [] })}\n`);
  rmSync(`${file}.lock`);
  const result = await repeat;
  assert.equal(result.status, 0, result.stderr);
  const entries = readLog(root, 'repos', 'github.com__acme__widget');
  assert.deepEqual(
    entries.map((entry) => entry.id),
    [entries[0].id, 'other'],
  );
  assert.equal(entries[0].seen.length, 2);
  assert.equal(existsSync(`${file}.lock`), false);
});

test('resolve waits for the lock and keeps an entry appended meanwhile', async () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  logRepo(repo, root, 'To resolve');
  const file = join(root, 'friction', 'repos', 'github.com__acme__widget.jsonl');
  const [first] = readLog(root, 'repos', 'github.com__acme__widget');
  writeFileSync(`${file}.lock`, '');
  const resolve = runAsync(repo, root, ['resolve', '--id', first.id, '--status', 'done']);
  await delay(300);
  assert.equal(readLog(root, 'repos', 'github.com__acme__widget')[0].status, 'open');
  appendFileSync(file, `${JSON.stringify({ id: 'other', status: 'open', seen: [] })}\n`);
  rmSync(`${file}.lock`);
  const result = await resolve;
  assert.equal(result.status, 0, result.stderr);
  const entries = readLog(root, 'repos', 'github.com__acme__widget');
  assert.deepEqual(
    entries.map((entry) => [entry.id, entry.status]),
    [
      [first.id, 'done'],
      ['other', 'open'],
    ],
  );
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
  const [first] = readLog(root, 'repos', 'github.com__acme__widget');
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
  assert.match(open.stdout, /## repo: github.com__acme__widget/);
  assert.match(open.stdout, /Second/);
  assert.doesNotMatch(open.stdout, /First/);

  const all = run(repo, root, ['show', '--all']);
  assert.match(all.stdout, /\[done\]: First/);
  assert.match(all.stdout, /note: PR 4/);
});

test('show --here includes skill entries logged in this repo only', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  const otherRepo = join(root, 'other-repo');
  mkdirSync(otherRepo);
  git(otherRepo, root, ['init', '-q', '-b', 'main']);
  git(otherRepo, root, ['remote', 'add', 'origin', 'git@github.com:acme/other.git']);
  const logSkill = (cwd, summary) =>
    run(cwd, root, [
      'log',
      '--scope',
      'skill',
      '--skill',
      'implement-spec',
      '--category',
      'unclear-docs',
      '--summary',
      summary,
    ]);
  assert.equal(logSkill(repo, 'Logged here').status, 0);
  assert.equal(logSkill(otherRepo, 'Logged elsewhere').status, 0);
  logRepo(repo, root, 'Repo problem');

  const result = run(repo, root, ['show', '--here']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /## skill: implement-spec/);
  assert.match(result.stdout, /Logged here/);
  assert.doesNotMatch(result.stdout, /Logged elsewhere/);
  assert.match(result.stdout, /## repo: github.com__acme__widget/);
  assert.match(result.stdout, /Repo problem/);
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
  writeFileSync(join(root, 'friction', 'repos', 'github.com__acme__widget.jsonl'), '{not json\n');
  const result = run(repo, root, ['show']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /invalid JSON on line 1/);
});

test('log adds a newline when a hand edit removed the final one', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  assert.equal(logRepo(repo, root, 'First entry').status, 0);
  const file = join(root, 'friction', 'repos', 'github.com__acme__widget.jsonl');
  writeFileSync(file, readFileSync(file, 'utf8').trimEnd());
  assert.equal(logRepo(repo, root, 'Second entry').status, 0);
  assert.equal(readLog(root, 'repos', 'github.com__acme__widget').length, 2);
});

test('an empty FRICTION_DIR uses the default folder under HOME', () => {
  const { root, repo } = setupRepo('git@github.com:acme/widget.git');
  const result = spawnSync(
    process.execPath,
    [script, 'log', '--scope', 'repo', '--category', 'flaky-test', '--summary', 'Empty dir'],
    { cwd: repo, encoding: 'utf8', env: { ...isolatedEnv(root), FRICTION_DIR: '' } },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(root, 'home', '.agents', 'friction', 'repos')));
  assert.equal(existsSync(join(repo, 'repos')), false);
});

const LINE =
  '- When you notice friction in a skill or in this repo (flaky or low-value test, broken tooling, unclear docs, a workaround), use the `friction` skill to log it, then continue the task.';

test('install --check reports each target and changes no file', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  mkdirSync(join(root, 'codex'));
  writeFileSync(join(root, 'codex', 'AGENTS.md'), `# Rules\n${LINE}\n`);
  const result = run(root, root, ['install', '--check']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `line: ${LINE}\nmissing: ${join(root, 'claude', 'CLAUDE.md')}\npresent: ${join(root, 'codex', 'AGENTS.md')}\n`,
  );
  assert.equal(existsSync(join(root, 'claude', 'CLAUDE.md')), false);
  assert.equal(readFileSync(join(root, 'codex', 'AGENTS.md'), 'utf8'), `# Rules\n${LINE}\n`);
});

test('install and install --check print the instruction line first', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  const check = run(root, root, ['install', '--check']);
  assert.equal(check.status, 0, check.stderr);
  assert.ok(check.stdout.startsWith(`line: ${LINE}\n`));
  const write = run(root, root, ['install']);
  assert.equal(write.status, 0, write.stderr);
  assert.ok(write.stdout.startsWith(`line: ${LINE}\n`));
});

test('install --check skips a folder that does not exist', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'codex'));
  const result = run(root, root, ['install', '--check']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    result.stdout,
    `line: ${LINE}\nskipped: Claude Code: ${join(root, 'claude')} does not exist\nmissing: ${join(root, 'codex', 'AGENTS.md')}\n`,
  );
});

test('install creates a missing file in an existing folder', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  const result = run(root, root, ['install']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^line: .*\nadded: .*claude\/CLAUDE\.md\nskipped: Codex: /);
  assert.equal(readFileSync(join(root, 'claude', 'CLAUDE.md'), 'utf8'), `${LINE}\n`);
  assert.equal(existsSync(join(root, 'codex')), false);
});

test('install appends after existing content and adds a separating newline', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  mkdirSync(join(root, 'codex'));
  writeFileSync(join(root, 'claude', 'CLAUDE.md'), '# Notes\n- Keep it short.\n');
  writeFileSync(join(root, 'codex', 'AGENTS.md'), '# Notes');
  const result = run(root, root, ['install']);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(
    readFileSync(join(root, 'claude', 'CLAUDE.md'), 'utf8'),
    `# Notes\n- Keep it short.\n${LINE}\n`,
  );
  assert.equal(readFileSync(join(root, 'codex', 'AGENTS.md'), 'utf8'), `# Notes\n${LINE}\n`);
});

test('install two times leaves one copy of the line in each file', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  mkdirSync(join(root, 'codex'));
  run(root, root, ['install']);
  const second = run(root, root, ['install']);
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stdout, /^line: .*\npresent: .*CLAUDE\.md\npresent: .*AGENTS\.md\n$/);
  for (const file of [join(root, 'claude', 'CLAUDE.md'), join(root, 'codex', 'AGENTS.md')]) {
    assert.equal(readFileSync(file, 'utf8').split(LINE).length - 1, 1);
  }
});

test('install uses the default folders under HOME when the overrides are not set', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'home', '.claude'));
  const env = { ...isolatedEnv(root) };
  delete env.CLAUDE_CONFIG_DIR;
  delete env.CODEX_HOME;
  const result = spawnSync(process.execPath, [script, 'install'], {
    cwd: root,
    encoding: 'utf8',
    env,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(root, 'home', '.claude', 'CLAUDE.md'), 'utf8'), `${LINE}\n`);
  assert.match(result.stdout, /skipped: Codex: .*home\/\.codex does not exist/);
});

test('install fails on an unknown option', () => {
  const root = makeRoot();
  const result = run(root, root, ['install', '--remove']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /^error: /);
});

test('install fails when the file cannot be written', () => {
  const root = makeRoot();
  mkdirSync(join(root, 'claude'));
  mkdirSync(join(root, 'claude', 'CLAUDE.md'));
  const result = run(root, root, ['install']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /^error: /);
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

function runAsync(cwd, root, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { cwd, env: isolatedEnv(root) });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function git(cwd, root, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env: isolatedEnv(root) }).trim();
}

function isolatedEnv(root) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) =>
        !name.startsWith('GIT_') &&
        !['FRICTION_DIR', 'CLAUDE_CONFIG_DIR', 'CODEX_HOME'].includes(name),
    ),
  );
  return {
    ...env,
    HOME: join(root, 'home'),
    FRICTION_DIR: join(root, 'friction'),
    CLAUDE_CONFIG_DIR: join(root, 'claude'),
    CODEX_HOME: join(root, 'codex'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CEILING_DIRECTORIES: root,
  };
}
