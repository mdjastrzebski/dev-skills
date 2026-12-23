import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./collect-deps.mjs', import.meta.url));
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('collects manifests, lockfile owners, updates, targets, and skipped references', () => {
  const root = setup({
    'package.json': {
      name: 'lib',
      engines: { node: '>=22' },
      packageManager: 'yarn@4.19.0',
      dependencies: { redent: '^3.0.0', alias: 'npm:real-name@~1.2.0' },
      devDependencies: {
        'react-native': '0.88.0-rc.1',
        git: 'github:acme/git',
        short: 'acme/short',
        url: 'https://example.com/url.tgz',
        ported: 'portal:../ported',
      },
      peerDependencies: { jest: '>=29.0.0' },
      resolutions: { '**/@scope/nested': '2.0.0' },
      workspaces: ['packages/*', '!packages/loose'],
    },
    'yarn.lock': '',
    '.yarnrc.yml': [
      "npmMinimalAgeGate: '1d'",
      'npmPreapprovedPackages:',
      '- react',
      "- '@react-native/*'",
      'npmRegistryServer: "https://registry.example.com"',
    ].join('\n'),
    'packages/a/package.json': { name: 'a', type: 'module', dependencies: { lib: '^1.0.0' } },
    'packages/a/deep/package.json': { private: true },
    'packages/loose/package.json': { private: true },
    'website/package.json': { dependencies: { redent: '^4.0.0', a: 'workspace:*' } },
    'website/yarn.lock': '',
  });
  addPackage(root, 'redent', {
    latest: '4.0.0',
    time: { modified: '2026-01-01T00:00:00.000Z', '4.0.0': '2021-05-03T00:00:00.000Z' },
    type: 'module',
    exports: './index.js',
    engines: { node: '>=12' },
  });
  addPackage(root, 'real-name', {
    latest: '1.2.9',
    main: 'index.js',
    deprecated: 'Use other-name',
    exports: { '.': { import: './index.mjs', require: './index.cjs' } },
  });
  addPackage(root, 'react-native', {
    latest: '0.89.1',
    peerDependencies: { react: '^19.3.0' },
    peerDependenciesMeta: { react: { optional: true } },
  });
  addPackage(root, 'jest', { latest: '30.0.0', exports: { import: './index.js' } });
  addPackage(root, '@scope/nested', { latest: '2.0.0' });

  const result = runJson(root);

  assert.equal(result.repo, join(root, 'repo'));
  assert.deepEqual(
    result.manifests.map((manifest) => [manifest.path, manifest.lockfile?.path ?? null]),
    [
      ['package.json', 'yarn.lock'],
      ['packages/a/deep/package.json', null],
      ['packages/a/package.json', 'yarn.lock'],
      ['packages/loose/package.json', null],
      ['website/package.json', 'website/yarn.lock'],
    ],
  );
  assert.equal(result.manifests[0].packageManager, 'yarn@4.19.0');
  assert.equal(result.manifests[0].lockfile.manager, 'yarn');
  assert.equal(result.manifests[2].type, 'module');
  assert.deepEqual(result.manifests[0].resolutions, { '**/@scope/nested': '2.0.0' });
  assert.deepEqual(result.releaseAge, [
    {
      file: '.yarnrc.yml',
      setting: 'npmMinimalAgeGate',
      value: '1d',
      unit: 'duration',
      exclude: ['react', '@react-native/*'],
    },
  ]);
  assert.match(result.warnings.join('\n'), /\.yarnrc\.yml sets a registry/);

  const redent = dependency(result, 'redent');
  assert.equal(redent.latestReleasedAt, '2021-05-03T00:00:00.000Z');
  assert.deepEqual(
    redent.declarations.map((place) => [place.manifest, place.current, place.update]),
    [
      ['package.json', '3.0.0', 'major'],
      ['website/package.json', '4.0.0', 'none'],
    ],
  );
  assert.deepEqual(redent.target, {
    version: '4.0.0',
    engines: { node: '>=12' },
    peerDependencies: null,
    esmOnlyHint: true,
  });

  const aliased = dependency(result, 'real-name');
  assert.equal(aliased.declarations[0].alias, 'alias');
  assert.equal(aliased.declarations[0].update, 'patch');
  assert.equal(aliased.deprecated, 'Use other-name');
  assert.equal(aliased.target.esmOnlyHint, false);

  const native = dependency(result, 'react-native');
  assert.equal(native.declarations[0].current, '0.88.0-rc.1');
  assert.equal(native.declarations[0].update, 'minor');
  assert.deepEqual(native.target.peerDependencies, { react: '^19.3.0' });
  assert.deepEqual(native.target.peerDependenciesMeta, { react: { optional: true } });

  assert.equal(dependency(result, 'jest').target.esmOnlyHint, true);
  assert.equal(dependency(result, '@scope/nested').declarations[0].section, 'resolutions');
  assert.equal(dependency(result, '@scope/nested').target, undefined);
  assert.deepEqual(
    result.skipped.map((entry) => [entry.name, entry.reason]),
    [
      ['git', 'git or URL reference'],
      ['short', 'git or URL reference'],
      ['url', 'git or URL reference'],
      ['ported', 'local reference (portal:)'],
      ['lib', 'package in this repo, declared with registry range ^1.0.0'],
      ['a', 'local reference (workspace:)'],
    ],
  );
});

test('gives the update type from the lowest version of each declared range', () => {
  const cases = {
    exact: ['2.0.0', '2.0.0', 'none'],
    ahead: ['3.0.0-beta.1', '3.0.0-beta.1', 'ahead'],
    release: ['2.0.0-rc.2', '2.0.0-rc.2', 'patch'],
    either: ['^3.0.0 || ^1.5.0', '3.0.0', 'ahead'],
    highest: ['^1.0.0 || ^2.0.0', '2.0.0', 'none'],
    inclusive: ['<=1.0.0', null, 'unknown'],
    capped: ['>=1.0.0 <=3.0.0', '1.0.0', 'major'],
    bounds: ['>=1.5.0 >=1.0.0', '1.5.0', 'major'],
    ordered: ['>=2.0.0-rc.10 >=2.0.0-rc.2', '2.0.0-rc.10', 'patch'],
    bounded: ['>= 1.2 <3', '1.2.0', 'major'],
    above: ['>1.9.9', '1.9.10', 'major'],
    partial: ['2.x', '2.0.0', 'none'],
    hyphen: ['1.0.0 - 2.0.0', '1.0.0', 'major'],
    any: ['*', null, 'unknown'],
    upper: ['<3', null, 'unknown'],
    tag: ['next', null, 'unknown'],
  };
  const dependencies = Object.fromEntries(
    Object.entries(cases).map(([name, [range]]) => [name, range]),
  );
  const root = setup({ 'package.json': { dependencies } });
  for (const name of Object.keys(cases)) {
    addPackage(root, name, { latest: '2.0.0' });
  }

  const result = runJson(root);

  for (const [name, [, current, update]] of Object.entries(cases)) {
    const [place] = dependency(result, name).declarations;
    assert.deepEqual([place.current, place.update], [current, update], name);
  }
});

test('does not give an update to a latest version that is a prerelease', () => {
  const root = setup({ 'package.json': { dependencies: { early: '^1.0.0' } } });
  addPackage(root, 'early', { latest: '2.0.0-beta.3' });

  const result = runJson(root);

  const early = dependency(result, 'early');
  assert.equal(early.latestIsPrerelease, true);
  assert.equal(early.declarations[0].update, 'unknown');
  assert.equal(early.target, undefined);
  assert.match(result.warnings.join('\n'), /latest of early is a prerelease \(2\.0\.0-beta\.3\)/);
});

test('gives the ESM-only hint from type, main, and exports', () => {
  const both = { import: './a.js', require: './b.js' };
  const cases = {
    'module-type': [{ type: 'module' }, true],
    'no-metadata': [{}, false],
    'require-condition': [{ type: 'module', exports: both }, false],
    'cjs-file': [{ type: 'module', exports: { default: './a.cjs' } }, false],
    'mjs-only': [{ main: 'a.mjs' }, true],
    'import-only': [{ exports: { import: './a.js' } }, true],
    'cjs-fallback': [{ exports: { '.': [{ import: './a.mjs' }, './a.js'] } }, false],
    'cjs-folder': [{ type: 'module', exports: { import: './a.js', default: './cjs/a.js' } }, false],
  };
  const dependencies = Object.fromEntries(Object.keys(cases).map((name) => [name, '1.0.0']));
  const root = setup({ 'package.json': { dependencies } });
  for (const [name, [metadata]] of Object.entries(cases)) {
    addPackage(root, name, { latest: '2.0.0', ...metadata });
  }

  const result = runJson(root);

  for (const [name, [, expected]] of Object.entries(cases)) {
    assert.equal(dependency(result, name).target.esmOnlyHint, expected, name);
  }
});

test('warns about a lockfile inside a workspace member', () => {
  const root = setup({
    'package.json': { workspaces: ['packages/*'] },
    'yarn.lock': '',
    'packages/a/package.json': {},
    'packages/a/yarn.lock': '',
  });

  const result = runJson(root);

  assert.equal(result.manifests[1].lockfile.path, 'packages/a/yarn.lock');
  assert.deepEqual(result.warnings, [
    'packages/a/yarn.lock is inside a workspace of yarn.lock. The package manager can ignore it.',
  ]);
});

test('warns about a registry in pnpm-workspace.yaml', () => {
  const root = setup({
    'package.json': {},
    'pnpm-workspace.yaml': "registries:\n  '@acme': https://registry.example.com\n",
  });

  const result = runJson(root);

  assert.deepEqual(result.warnings, [
    'pnpm-workspace.yaml sets a registry that npm view does not read.',
  ]);
});

test('reads the top-level catalogs of yarn and bun', () => {
  const root = setup({
    'package.json': {},
    'yarn/package.json': { dependencies: { react: 'catalog:' } },
    'yarn/.yarnrc.yml': 'catalog:\n  react: 18.0.0\nnpmMinimalAgeGate: 1440\n',
    'bun/package.json': { catalog: { react: '17.0.0' }, dependencies: { react: 'catalog:' } },
  });
  addPackage(root, 'react', { latest: '19.0.0' });

  const result = runJson(root);

  assert.deepEqual(
    dependency(result, 'react').declarations.map((place) => [place.manifest, place.resolved]),
    [
      ['bun/package.json', '17.0.0'],
      ['yarn/package.json', '18.0.0'],
    ],
  );
  assert.equal(result.releaseAge[0].unit, 'minutes');
});

test('reads pnpm workspaces, catalogs, overrides, and the release age', () => {
  const root = setup({
    'package.json': { name: 'root', pnpm: { overrides: { 'a>child@1': '1.0.0' } } },
    'pnpm-lock.yaml': '',
    'pnpm-workspace.yaml': [
      '# workspace',
      'packages:',
      "  - 'apps/**'",
      'catalog:',
      '  react: ^19.0.0',
      'catalogs:',
      '  tools:',
      "    '@scope/tool': 1.0.0 # pinned",
      'minimumReleaseAge: 1440',
      'minimumReleaseAgeExclude: [react, "@scope/*"]',
      'packageExtensions:',
      "  'x@1':",
      '    dependencies:',
      "      'y': 1.0.0",
      'overrides:',
      "  'glob@>=9.0.0 <14.0.2': 14.0.4",
      '  dropped: "-"',
    ].join('\n'),
    'apps/web/app/package.json': {
      name: 'app',
      dependencies: {
        react: 'catalog:',
        '@scope/tool': 'catalog:tools',
        missing: 'catalog:nope',
      },
    },
  });
  for (const name of ['react', '@scope/tool', 'glob', 'child', 'missing']) {
    addPackage(root, name, { latest: '19.0.0' });
  }

  const result = runJson(root);

  assert.deepEqual(result.unparsed, []);
  assert.equal(result.manifests[0].lockfile.path, 'pnpm-lock.yaml');
  assert.deepEqual(result.manifests[1].pnpmOverrides, { 'a>child@1': '1.0.0' });
  assert.equal(result.manifests[1].pnpmWorkspaceOverrides['glob@>=9.0.0 <14.0.2'], '14.0.4');
  assert.deepEqual(result.releaseAge, [
    {
      file: 'pnpm-workspace.yaml',
      setting: 'minimumReleaseAge',
      value: '1440',
      unit: 'minutes',
      exclude: ['react', '@scope/*'],
    },
  ]);
  const [react] = dependency(result, 'react').declarations;
  assert.deepEqual([react.range, react.resolved, react.current], ['catalog:', '^19.0.0', '19.0.0']);
  assert.equal(dependency(result, '@scope/tool').declarations[0].resolved, '1.0.0');
  assert.equal(dependency(result, 'missing').declarations[0].update, 'unknown');
  assert.match(result.warnings.join('\n'), /Unresolved catalog:nope for missing/);
  assert.equal(dependency(result, 'glob').declarations[0].current, '14.0.4');
  assert.equal(dependency(result, 'child').declarations[0].section, 'pnpm.overrides');
  assert.equal(
    result.dependencies.some((entry) => entry.name === 'dropped'),
    false,
  );
});

test('reports YAML syntax that it does not support as unparsed', () => {
  const root = setup({
    'package.json': { dependencies: { react: 'catalog:' } },
    'pnpm-workspace.yaml': [
      'catalog:',
      '  react: *version',
      'overrides: {a: 1}',
      'minimumReleaseAge: 10',
      "minimumReleaseAgeExclude: [don't, react]",
    ].join('\n'),
    '.npmrc': '\uFEFFmin-release-age=2 # days\n',
    '.yarnrc.yml': '\uFEFFnpmMinimalAgeGate: 5\n',
    'nested/pnpm-workspace.yaml': 'a: [\n]\n',
  });
  addPackage(root, 'react', { latest: '19.0.0' });

  const result = runJson(root);

  assert.deepEqual(
    result.unparsed.map(({ file, key }) => [file, key]),
    [
      ['nested/pnpm-workspace.yaml', '*'],
      ['pnpm-workspace.yaml', 'catalog'],
      ['pnpm-workspace.yaml', 'overrides'],
      ['pnpm-workspace.yaml', 'minimumReleaseAgeExclude'],
    ],
  );
  assert.deepEqual(
    result.releaseAge.map(({ file, value, exclude }) => [file, value, exclude]),
    [
      ['.npmrc', '2', []],
      ['.yarnrc.yml', '5', []],
      ['pnpm-workspace.yaml', '10', []],
    ],
  );
  assert.equal(dependency(result, 'react').declarations[0].current, null);
  assert.match(result.warnings.join('\n'), /Unresolved catalog:/);
});

test('reads bun and npm settings without printing secrets', () => {
  const root = setup({
    'package.json': {
      workspaces: { packages: ['docs'], catalog: { react: '18.0.0' } },
      overrides: { parent: { '.': '1.0.0', child: '1.0.0' }, ref: '$react' },
    },
    'bun.lock': '',
    'bunfig.toml': [
      '[install]',
      'minimumReleaseAge = 259_200 # three days',
      'minimumReleaseAgeExcludes = [',
      '  "react",',
      ']',
      '[install.scopes]',
      'acme = { token = "bun-secret" }',
    ].join('\n'),
    '.npmrc': [
      '//registry.npmjs.org/:_authToken=npm-secret',
      'min-release-age=2',
      'minimum-release-age-exclude[]=a',
      'minimum-release-age-exclude[]=b',
    ].join('\n'),
    'docs/package.json': { dependencies: { react: 'catalog:' } },
  });
  for (const name of ['react', 'parent', 'child']) {
    addPackage(root, name, { latest: '18.0.0' });
  }

  const result = runScript(root);

  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout, /secret/);
  const report = JSON.parse(result.stdout);
  assert.deepEqual(
    report.releaseAge.map(({ file, setting, value, unit, exclude }) => [
      file,
      setting,
      value,
      unit,
      exclude,
    ]),
    [
      ['.npmrc', 'min-release-age', '2', 'days', []],
      ['.npmrc', 'minimum-release-age', null, 'minutes', ['a', 'b']],
      ['bunfig.toml', 'minimumReleaseAge', 259_200, 'seconds', ['react']],
    ],
  );
  assert.equal(report.manifests[0].lockfile.path, 'bun.lock');
  assert.equal(dependency(report, 'react').declarations[0].resolved, '18.0.0');
  assert.equal(dependency(report, 'child').declarations[0].key, 'parent > child');
  assert.equal(dependency(report, 'parent').declarations[0].section, 'overrides');
  assert.match(report.warnings.join('\n'), /bunfig\.toml sets a registry/);
});

test('puts a registry failure on the package and keeps the other packages', () => {
  const root = setup({ 'package.json': { dependencies: { good: '1.0.0', gone: '1.0.0' } } });
  addPackage(root, 'good', { latest: '1.0.0' });

  const result = runJson(root);

  assert.equal(dependency(result, 'good').latest, '1.0.0');
  assert.equal(dependency(result, 'gone').error, 'Not Found: gone');
  assert.equal(dependency(result, 'gone').declarations[0].update, 'unknown');
});

test('runs npm view in the repo and uses --force only when devEngines is set', () => {
  const plain = setup({ 'package.json': { dependencies: { one: '1.0.0' } } });
  const strict = setup({
    'package.json': { devEngines: { packageManager: { name: 'pnpm' } } },
    'sub/package.json': { dependencies: { one: '1.0.0' } },
  });
  for (const root of [plain, strict]) {
    addPackage(root, 'one', { latest: '1.0.0' });
    runJson(root);
  }

  const [plainCall] = viewCalls(plain);
  const [strictCall] = viewCalls(strict);
  assert.equal(plainCall.cwd, join(plain, 'repo'));
  assert.equal(plainCall.args[1], 'one@latest');
  assert.equal(plainCall.args.includes('--force'), false);
  assert.equal(strictCall.args.includes('--force'), true);
});

test('does not give a package name that looks like an option to npm', () => {
  const root = setup({
    'package.json': { dependencies: { '--registry=https://evil.example': '1.0.0' } },
  });

  const result = runJson(root);

  assert.equal(result.skipped[0].reason, 'invalid package name');
  assert.deepEqual(viewCalls(root), []);
});

test('uses the git root of the current folder by default', () => {
  const root = setup({ 'package.json': {}, 'sub/file.txt': '' });

  const result = runJson(root, [], join(root, 'repo', 'sub'));

  assert.equal(result.repo, join(root, 'repo'));
});

test('fails with a message on invalid input', () => {
  const empty = setup({ 'README.md': '' });
  const broken = setup({ 'package.json': '{' });
  const outside = setup({});
  const cases = [
    [empty, [], /No tracked package\.json/],
    [broken, [], /Invalid JSON in package\.json/],
    [empty, ['a', 'b'], /at most one argument/],
    [empty, ['--all'], /Unknown option/],
    [empty, ['nowhere'], /Not a folder/],
    [outside, [outside], /Not a git repo/],
  ];

  for (const [root, args, message] of cases) {
    const result = runScript(root, args);
    assert.equal(result.status, 1, result.stdout);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, '');
  }
});

test('fails with a message when npm is missing', () => {
  const root = setup({ 'package.json': {} });
  rmSync(join(root, 'bin', 'npm'));

  const result = runScript(root, [], join(root, 'repo'), join(root, 'bin'));

  assert.equal(result.status, 1);
  assert.match(result.stderr, /npm is not installed/);
});

test('lists the tracked CI files and policy files', () => {
  const root = setup({
    'package.json': { name: 'lib' },
    '.github/workflows/main.yml': '',
    '.github/workflows/release.yaml': '',
    '.github/workflows/README.md': '',
    '.github/actions/setup/action.yml': '',
    '.github/dependabot.yml': '',
    'docs/agents/deps-update.md': '',
  });
  writeFileSync(join(root, 'repo', '.github/workflows/untracked.yml'), '');

  const result = runJson(root);

  assert.deepEqual(result.ciFiles, [
    '.github/actions/setup/action.yml',
    '.github/workflows/main.yml',
    '.github/workflows/release.yaml',
  ]);
  assert.deepEqual(result.policyFiles, ['docs/agents/deps-update.md']);
});

test('prints help', () => {
  const root = setup({});

  const result = runScript(root, ['--help']);

  assert.equal(result.status, 0);
  assert.match(result.stdout, /Usage: node collect-deps\.mjs/);
  assert.match(result.stdout, /Output fields:/);
});

function setup(files) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'collect-deps-')));
  tempRoots.push(root);
  const repo = join(root, 'repo');
  for (const folder of [repo, join(root, 'bin'), join(root, 'registry'), join(root, 'home')]) {
    mkdirSync(folder, { recursive: true });
  }
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    const text = typeof content === 'string' ? content : JSON.stringify(content);
    writeFileSync(join(repo, path), text);
  }
  symlinkSync(findGit(), join(root, 'bin', 'git'));
  writeFakeNpm(root);
  if (Object.keys(files).length > 0) {
    git(root, ['init', '--quiet']);
    git(root, ['add', '--all']);
  }
  return root;
}

function findGit() {
  const folders = process.env.PATH.split(delimiter);
  return folders.map((folder) => join(folder, 'git')).find((path) => existsSync(path));
}

function git(root, args) {
  execFileSync('git', args, { cwd: join(root, 'repo'), env: isolatedEnv(root), stdio: 'pipe' });
}

function writeFakeNpm(root) {
  const path = join(root, 'bin', 'npm');
  writeFileSync(
    path,
    `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] === '--version') {
  console.log('11.0.0');
  process.exit(0);
}
const call = JSON.stringify({ cwd: process.cwd(), args });
fs.appendFileSync(${JSON.stringify(join(root, 'calls.log'))}, call + '\\n');
const name = args[1].replace(/@latest$/, '');
const file = ${JSON.stringify(join(root, 'registry'))} + '/' + encodeURIComponent(name);
if (!fs.existsSync(file)) {
  console.log(JSON.stringify({ error: { code: 'E404', summary: 'Not Found: ' + name } }));
  process.exit(1);
}
process.stdout.write(fs.readFileSync(file));
`,
  );
  chmodSync(path, 0o755);
}

function addPackage(root, name, { latest, ...fields }) {
  const data = { name, version: latest, 'dist-tags': { latest }, ...fields };
  writeFileSync(join(root, 'registry', encodeURIComponent(name)), JSON.stringify(data));
}

function viewCalls(root) {
  const log = join(root, 'calls.log');
  if (!existsSync(log)) {
    return [];
  }
  return readFileSync(log, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}

function dependency(result, name) {
  return result.dependencies.find((entry) => entry.name === name);
}

function runJson(root, args, cwd) {
  const result = runScript(root, args, cwd);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function runScript(root, args = [], cwd = join(root, 'repo'), path) {
  const env = isolatedEnv(root);
  if (path) {
    env.PATH = path;
  }
  return spawnSync(process.execPath, [script, ...args], { cwd, env, encoding: 'utf8' });
}

function isolatedEnv(root) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_') && !/^npm_/i.test(key)),
  );
  return {
    ...env,
    PATH: `${join(root, 'bin')}${delimiter}${process.env.PATH}`,
    HOME: join(root, 'home'),
    XDG_CONFIG_HOME: join(root, 'home'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CEILING_DIRECTORIES: root,
  };
}
