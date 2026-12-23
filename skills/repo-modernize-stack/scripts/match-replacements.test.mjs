import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./match-replacements.mjs', import.meta.url));
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('matches the dependencies of all tracked workspaces', () => {
  const root = setup({
    'package.json': {
      name: 'lib',
      private: true,
      engines: { node: '>=20' },
      workspaces: ['packages/*'],
      devDependencies: { tsup: '^8.0.0', local: 'workspace:*', constructor: '1.0.0' },
    },
    'packages/cli/package.json': {
      name: 'cli',
      dependencies: { chalk: '^5.0.0', tsup: 'npm:tsdown@^0.23.0' },
      peerDependencies: { 'left-pad': '^1.0.0', tsup: 'file:../tsup' },
      optionalDependencies: { 'object.assign': '^4.0.0' },
    },
  });
  writeRepoFile(root, 'untracked/package.json', { dependencies: { tsup: '1' } });
  writeRepoFile(root, 'node_modules/dep/package.json', { dependencies: { tsup: '1' } });
  git(root, ['add', '--force', 'node_modules']);
  addSubmodule(root, 'refs/other', { dependencies: { tsup: '1' } });
  writeData(root, baseData());

  const result = runJson(root);

  assert.equal(result.repo, join(root, 'repo'));
  assert.deepEqual(result.data, { package: 'module-replacements', version: '3.5.0' });
  assert.deepEqual(result.manifests, [
    { path: 'package.json', name: 'lib', private: true, engines: { node: '>=20' } },
    { path: 'packages/cli/package.json', name: 'cli', private: false, engines: null },
  ]);
  assert.deepEqual(
    result.matches.map((match) => [match.manifest, match.section, match.package]),
    [
      ['package.json', 'devDependencies', 'tsup'],
      ['packages/cli/package.json', 'dependencies', 'chalk'],
      ['packages/cli/package.json', 'peerDependencies', 'left-pad'],
      ['packages/cli/package.json', 'optionalDependencies', 'object.assign'],
    ],
  );
  assert.deepEqual(result.matches[1], {
    package: 'chalk',
    manifest: 'packages/cli/package.json',
    section: 'dependencies',
    range: '^5.0.0',
    source: 'preferred',
    replacements: [
      {
        id: 'util.styleText',
        type: 'native',
        engines: [{ engine: 'nodejs', minVersion: '20.12.0' }],
        url: 'https://nodejs.org/api/util.html#styletext',
      },
      { id: 'picocolors', type: 'documented', engines: null, url: null, replacementModule: 'pc' },
    ],
    guide: 'https://e18e.dev/docs/replacements/chalk',
  });
  assert.equal(result.matches[2].guide, null);
  assert.equal(
    result.matches[2].replacements[0].url,
    'https://developer.mozilla.org/en-US/docs/pad',
  );
  assert.equal(result.matches[3].replacements[0].url, 'https://example.com/assign');
  assert.deepEqual(result.warnings, []);
  assert.match(readFileSync(join(root, 'npm.log'), 'utf8'), /^pack module-replacements@3 /);
});

test('gives an empty list and exit code 0 for no match, and removes temp files', () => {
  const root = setup({ 'package.json': { dependencies: { react: '^19.0.0' } } });
  writeData(root, baseData());

  const result = runJson(root);

  assert.deepEqual(result.matches, []);
  assert.deepEqual(readdirSync(join(root, 'tmp')), []);
  assert.equal(git(root, ['status', '--porcelain']), '');
});

test('resolves an id from another manifest and warns about an unknown id', () => {
  const root = setup({ 'package.json': { dependencies: { cross: '1', lost: '1' } } });
  const data = baseData();
  data.preferred.mappings.cross = mapping('cross', ['String.prototype.padStart']);
  data.preferred.mappings.lost = mapping('lost', ['nowhere']);
  writeData(root, data);

  const result = runJson(root);

  assert.equal(result.matches[0].replacements[0].type, 'native');
  assert.deepEqual(result.matches[1].replacements, [
    { id: 'nowhere', type: 'unresolved', engines: null, url: null },
  ]);
  assert.deepEqual(result.warnings, [
    'Unresolved replacement "nowhere" for lost in preferred.json',
  ]);
});

test('fails on invalid JSON in a manifest of the repo', () => {
  const root = setup({ 'package.json': {}, 'packages/bad/package.json': '{ "name": ' });
  writeData(root, baseData());

  assertFailure(root, /Invalid JSON in packages\/bad\/package\.json/);
});

test('fails on a manifest with a wrong dependency shape', () => {
  const list = setup({ 'package.json': { dependencies: ['chalk'] } });
  const range = setup({ 'package.json': { dependencies: { chalk: 5 } } });
  writeData(range, baseData());

  assertFailure(list, /"dependencies" is not an object/);
  assertFailure(range, /the range of "chalk" is not a string/);
});

test('fails when the registry is not reachable', () => {
  const root = setup({ 'package.json': { dependencies: { chalk: '5' } } });

  assertFailure(root, /Cannot download module-replacements@3.*\n?.*ENOTFOUND/s);
  assert.deepEqual(readdirSync(join(root, 'tmp')), []);
});

test('fails on an unknown data format', () => {
  const cases = [
    [(data) => (data.version = '4.0.0'), /version 4\.0\.0 is not 3\.x/],
    [(data) => delete data.native, /native\.json: the file is missing/],
    [(data) => (data.preferred = '['), /Invalid JSON in module-replacements manifests\/preferred/],
    [(data) => (data.preferred = {}), /"mappings" and "replacements" must be objects/],
    [(data) => (data.preferred.mappings.chalk.replacements = 'pc'), /unsupported mapping "chalk"/],
    [(data) => (data.preferred.mappings.chalk.type = 'file'), /unsupported mapping "chalk"/],
    [(data) => (data.preferred.mappings.chalk.replacements = [{}]), /unsupported mapping "chalk"/],
    [(data) => (data.preferred.mappings.chalk.url = { type: 'x', id: 'a' }), /unsupported mapping/],
    [(data) => (data.preferred.replacements.picocolors.type = 'new'), /unsupported replacement/],
  ];
  for (const [change, message] of cases) {
    const root = setup({ 'package.json': { dependencies: { chalk: '5' } } });
    const data = baseData();
    change(data);
    writeData(root, data);

    assertFailure(root, message);
    assert.deepEqual(readdirSync(join(root, 'tmp')), []);
  }
});

test('ignores an unknown format in entries that the repo does not use', () => {
  const root = setup({ 'package.json': { dependencies: { chalk: '5' } } });
  const data = baseData();
  data.preferred.mappings.other = { type: 'new' };
  data.native.replacements.other = { type: 'new' };
  writeData(root, data);

  assert.equal(runJson(root).matches.length, 1);
});

test('fails outside a git repo, without a package.json, and on wrong arguments', () => {
  const empty = setup({ 'README.md': 'none' });
  const outside = join(empty, 'outside');
  mkdirSync(outside);

  assertFailure(empty, /No tracked package\.json/);
  assert.match(run(empty, [outside]).stderr, /Not a git repo/);
  assert.match(run(empty, [join(empty, 'missing')]).stderr, /Not a folder/);
  assert.match(run(empty, ['--all']).stderr, /Unknown option: --all/);
  assert.match(run(empty, ['a', 'b']).stderr, /at most one argument/);
  assert.match(run(empty, ['--help']).stdout, /Usage: node match-replacements\.mjs/);
});

function baseData() {
  return {
    version: '3.5.0',
    native: {
      mappings: {
        'left-pad': mapping('left-pad', ['String.prototype.padStart']),
        'object.assign': mapping('object.assign', ['Object.assign']),
      },
      replacements: {
        'String.prototype.padStart': {
          id: 'String.prototype.padStart',
          type: 'native',
          url: { type: 'mdn', id: 'pad' },
        },
        'Object.assign': {
          id: 'Object.assign',
          type: 'native',
          url: 'https://example.com/assign',
        },
      },
    },
    'micro-utilities': { mappings: {}, replacements: {} },
    preferred: {
      mappings: {
        chalk: {
          ...mapping('chalk', ['util.styleText', 'picocolors']),
          url: { type: 'e18e', id: 'chalk' },
        },
        tsup: mapping('tsup', ['picocolors']),
      },
      replacements: {
        'util.styleText': {
          id: 'util.styleText',
          type: 'native',
          engines: [{ engine: 'nodejs', minVersion: '20.12.0' }],
          url: { type: 'node', id: 'api/util.html#styletext' },
        },
        picocolors: { id: 'picocolors', type: 'documented', replacementModule: 'pc' },
      },
    },
  };
}

function mapping(moduleName, replacements) {
  return { type: 'module', moduleName, replacements };
}

function setup(files) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'match-replacements-test-')));
  tempRoots.push(root);
  for (const folder of ['home', 'bin', 'tmp', 'repo']) {
    mkdirSync(join(root, folder));
  }
  const npm = join(root, 'bin', 'npm');
  writeFileSync(
    npm,
    [
      '#!/bin/sh',
      'echo "$*" >> "$FAKE_NPM_LOG"',
      '[ -f "$FAKE_ARCHIVE" ] || { printf "npm warn config\\n%.0s" 1 2 3 4 5 6 >&2; echo "npm error code ENOTFOUND" >&2; exit 1; }',
      'cp "$FAKE_ARCHIVE" ./module-replacements-3.5.0.tgz',
      '',
    ].join('\n'),
  );
  chmodSync(npm, 0o755);
  git(root, ['init', '--quiet']);
  for (const [path, content] of Object.entries(files)) {
    writeRepoFile(root, path, content);
  }
  git(root, ['add', '.']);
  commit(join(root, 'repo'), root);
  return root;
}

function writeData(root, { version, ...manifests }) {
  const folder = join(root, 'data', 'package');
  writeText(join(folder, 'package.json'), { version });
  mkdirSync(join(folder, 'manifests'));
  for (const [source, manifest] of Object.entries(manifests)) {
    writeText(join(folder, 'manifests', `${source}.json`), manifest);
  }
  execFileSync('tar', ['-czf', join(root, 'archive.tgz'), 'package'], {
    cwd: join(root, 'data'),
    env: isolatedEnv(root),
  });
}

function writeRepoFile(root, path, content) {
  writeText(join(root, 'repo', path), content);
}

function writeText(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));
}

function addSubmodule(root, path, manifest) {
  const folder = join(root, 'repo', path);
  writeText(join(folder, 'package.json'), manifest);
  execFileSync('git', ['init', '--quiet'], { cwd: folder, env: isolatedEnv(root) });
  execFileSync('git', ['add', '.'], { cwd: folder, env: isolatedEnv(root) });
  commit(folder, root);
  execFileSync('git', ['add', path], {
    cwd: join(root, 'repo'),
    env: isolatedEnv(root),
    stdio: 'pipe',
  });
}

function commit(cwd, root) {
  const identity = ['-c', 'user.name=test', '-c', 'user.email=test@example.com'];
  execFileSync('git', [...identity, 'commit', '--quiet', '--allow-empty', '-m', 'init'], {
    cwd,
    env: isolatedEnv(root),
  });
}

function git(root, args) {
  return execFileSync('git', args, {
    cwd: join(root, 'repo'),
    env: isolatedEnv(root),
    encoding: 'utf8',
  });
}

function run(root, args = []) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: join(root, 'repo'),
    env: isolatedEnv(root),
    encoding: 'utf8',
  });
}

function runJson(root) {
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function assertFailure(root, message) {
  const result = run(root);
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, message);
}

function isolatedEnv(root) {
  const inherited = Object.entries(process.env).filter(([key]) => !/^(GIT_|npm_)/i.test(key));
  return {
    ...Object.fromEntries(inherited),
    HOME: join(root, 'home'),
    XDG_CONFIG_HOME: join(root, 'home'),
    TMPDIR: join(root, 'tmp'),
    PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH}`,
    FAKE_ARCHIVE: join(root, 'archive.tgz'),
    FAKE_NPM_LOG: join(root, 'npm.log'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
}
