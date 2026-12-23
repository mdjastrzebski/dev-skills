#!/usr/bin/env node
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';

const HELP = `Usage: node collect-deps.mjs [<repo-path>]

Prints the npm dependency data of a git repo as JSON. Read-only: no install, no edit,
no judgment. Needs git and npm. With no argument, uses the git root of the current folder.

Reads every tracked package.json, its lockfile owner, and the release age settings in
.npmrc, .yarnrc.yml, bunfig.toml, and pnpm-workspace.yaml. Asks the registry with
"npm view". A package that fails gets an "error" field.

Output fields:
  manifests     each package.json, with its lockfile and package manager
  dependencies  each registry package: name, latest, declarations (manifest, section,
                range, current, update), and target or error
  skipped       references that are not registry ranges, for example workspace and git
  releaseAge    minimum release age settings, with their unit and exceptions
  ciFiles       tracked GitHub workflow and local action files
  policyFiles   tracked deps-update.md files
  warnings, unparsed  problems to check by hand`;

const NPM_TIMEOUT_MS = 60_000;
const NPM_CONCURRENCY = 8;
const NPM_MAX_BUFFER = 64 * 1024 * 1024;
const VIEW_FIELDS = [
  'name',
  'version',
  'dist-tags',
  'time',
  'engines',
  'peerDependencies',
  'peerDependenciesMeta',
  'deprecated',
  'type',
  'main',
  'exports',
];
const DEPENDENCY_SECTIONS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];
const LOCKFILES = {
  'package-lock.json': 'npm',
  'npm-shrinkwrap.json': 'npm',
  'pnpm-lock.yaml': 'pnpm',
  'yarn.lock': 'yarn',
  'bun.lock': 'bun',
  'bun.lockb': 'bun',
};
const CONFIG_FILES = ['.npmrc', '.yarnrc.yml', 'bunfig.toml', 'pnpm-workspace.yaml'];
const CI_FILE_PATTERN = /^\.github\/(workflows\/[^/]+\.ya?ml|actions\/(.+\/)?action\.ya?ml)$/;
const PACKAGE_NAME_PATTERN = /^(?:@[\w.~-]+\/)?[A-Za-z0-9~_][\w.~-]*$/;
const CJS_PATH_PATTERN = /(^|\/)(cjs|commonjs)\/|\.cjs(\.js)?$/;
const VERSION_PATTERN =
  /^v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

await main();

async function main() {
  try {
    const argument = parseArguments(process.argv.slice(2));
    if (argument === 'help') {
      console.log(HELP);
      return;
    }
    const report = await collect(findRepoRoot(argument ?? process.cwd()));
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

function parseArguments(args) {
  if (args.includes('--help') || args.includes('-h')) {
    return 'help';
  }
  if (args.length > 1) {
    throw new Error(`Expected at most one argument, got ${args.length}. Run with --help.`);
  }
  if (args[0]?.startsWith('-')) {
    throw new Error(`Unknown option: ${args[0]}. Run with --help.`);
  }
  return args[0];
}

function findRepoRoot(folder) {
  const path = resolve(folder);
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`Not a folder: ${folder}`);
  }
  try {
    return runGit(path, ['rev-parse', '--show-toplevel']).trim();
  } catch (error) {
    const reason = firstLine(error.stderr ?? error.message);
    throw new Error(`Not a git repo: ${path}. ${reason}`, { cause: error });
  }
}

async function collect(root) {
  assertNpm(root);
  const tracked = runGit(root, ['ls-files', '-z']).split('\0').filter(Boolean);
  const context = { warnings: [], unparsed: [], releaseAge: [] };
  const manifests = readManifests(root, tracked);
  if (manifests.length === 0) {
    throw new Error(`No tracked package.json in ${root}`);
  }
  const configs = readConfigs(root, tracked, context);
  assignLockfiles(manifests, tracked, configs, context);
  const { declarations, skipped } = collectDeclarations(manifests, configs, context);
  const names = [...new Set(declarations.map((declaration) => declaration.name))].toSorted();
  const registry = await queryRegistry(root, names, hasDevEngines(manifests));
  const dependencies = names.map((name) => toDependency(name, declarations, registry.get(name)));
  for (const { name, latest } of dependencies.filter((entry) => entry.latestIsPrerelease)) {
    context.warnings.push(
      `The latest of ${name} is a prerelease (${latest}). Pick the newest stable version.`,
    );
  }
  return {
    repo: root,
    collectedAt: new Date().toISOString(),
    currentSource:
      'lowest version of the declared range (of its highest || alternative), not the installed version',
    esmOnlyNote:
      'esmOnlyHint comes from type, main, and exports metadata. Check before you decide.',
    warnings: context.warnings,
    unparsed: context.unparsed,
    releaseAge: context.releaseAge,
    ciFiles: tracked.filter((file) => CI_FILE_PATTERN.test(file)),
    policyFiles: tracked.filter((file) => posix.basename(file) === 'deps-update.md'),
    manifests: manifests.map((manifest) => toManifestReport(manifest, configs)),
    dependencies,
    skipped,
  };
}

function assertNpm(root) {
  try {
    execFileSync('npm', ['--version'], { cwd: root, stdio: 'pipe', timeout: NPM_TIMEOUT_MS });
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('npm is not installed. Install Node.js with npm.', { cause: error });
    }
    const reason = firstLine(error.stderr ?? error.message);
    throw new Error(`npm --version failed: ${reason}`, { cause: error });
  }
}

function readManifests(root, tracked) {
  return tracked
    .filter((file) => posix.basename(file) === 'package.json' && !file.includes('node_modules/'))
    .toSorted()
    .map((path) => ({ path, dir: posix.dirname(path), data: readJson(root, path) }));
}

function readJson(root, path) {
  const text = readText(root, path);
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${path}: ${error.message}`, { cause: error });
  }
  if (!isObject(data)) {
    throw new Error(`Invalid manifest in ${path}: not a JSON object`);
  }
  return data;
}

function readText(root, path) {
  try {
    return readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, '');
  } catch (error) {
    throw new Error(`Cannot read ${path}: ${error.code ?? error.message}`, { cause: error });
  }
}

function readConfigs(root, tracked, context) {
  const rootFiles = CONFIG_FILES.filter((file) => existsSync(join(root, file)));
  const paths = tracked.filter((file) => CONFIG_FILES.includes(posix.basename(file)));
  const configs = { pnpm: new Map(), yarn: new Map() };
  for (const path of [...new Set([...rootFiles, ...paths])].toSorted()) {
    const text = readText(root, path);
    const name = posix.basename(path);
    if (name === '.npmrc') {
      readNpmrc(path, text, context);
    } else if (name === 'bunfig.toml') {
      readBunfig(path, text, context);
    } else if (name === '.yarnrc.yml') {
      configs.yarn.set(posix.dirname(path), readYarnrc(path, text, context));
    } else {
      configs.pnpm.set(posix.dirname(path), readPnpmWorkspace(path, text, context));
    }
  }
  return configs;
}

function readPnpmWorkspace(path, text, context) {
  const wanted = [
    'packages',
    'catalog',
    'catalogs',
    'overrides',
    'minimumReleaseAge',
    'minimumReleaseAgeExclude',
  ];
  const { values, keys } = readYaml(path, text, wanted, context);
  if (['registry', 'registries', 'namedRegistries'].some((key) => keys.includes(key))) {
    warnAboutRegistry(path, context);
  }
  addReleaseAge(context, {
    file: path,
    setting: 'minimumReleaseAge',
    value: values.minimumReleaseAge,
    unit: 'minutes',
    exclude: values.minimumReleaseAgeExclude,
  });
  return values;
}

function readYarnrc(path, text, context) {
  const wanted = ['npmMinimalAgeGate', 'npmPreapprovedPackages', 'catalog', 'catalogs'];
  const { values, keys } = readYaml(path, text, wanted, context);
  const gate = values.npmMinimalAgeGate;
  addReleaseAge(context, {
    file: path,
    setting: 'npmMinimalAgeGate',
    value: gate,
    unit: /^\d+$/.test(gate ?? '') ? 'minutes' : 'duration',
    exclude: values.npmPreapprovedPackages,
  });
  if (keys.includes('npmRegistryServer') || keys.includes('npmScopes')) {
    warnAboutRegistry(path, context);
  }
  return values;
}

function readNpmrc(path, text, context) {
  const entries = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([^#;=\s][^=]*?)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) {
      const value = match[2].replace(/\s+[#;].*$/, '').replace(/^(["'])(.*)\1$/, '$2');
      entries.push([match[1], value]);
    }
  }
  const valuesOf = (...keys) =>
    entries.filter(([key]) => keys.includes(key)).map((entry) => entry[1]);
  const settings = [
    { setting: 'min-release-age', unit: 'days' },
    { setting: 'minimum-release-age', unit: 'minutes' },
    { setting: 'before', unit: 'date' },
  ];
  for (const { setting, unit } of settings) {
    const exclude = valuesOf(`${setting}-exclude`, `${setting}-exclude[]`).flatMap(splitList);
    addReleaseAge(context, {
      file: path,
      setting,
      value: valuesOf(setting).at(-1),
      unit,
      exclude,
    });
  }
}

function splitList(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function readBunfig(path, text, context) {
  const wanted = {
    'install.minimumReleaseAge': parseTomlInteger,
    'install.minimumReleaseAgeExcludes': parseTomlStrings,
  };
  if (/"""|'''/.test(text)) {
    context.unparsed.push({ file: path, key: '*', reason: 'multi-line TOML strings' });
    return;
  }
  const values = {};
  let hasRegistry = false;
  for (const { key, value } of tomlEntries(text)) {
    if (/^install\.(registry|scopes)(\.|$)/.test(key)) {
      hasRegistry = true;
    }
    if (key === 'install' && value.includes('minimumReleaseAge')) {
      context.unparsed.push({ file: path, key, reason: 'inline table' });
    }
    if (key in wanted) {
      const parsed = wanted[key](value);
      if (parsed === undefined) {
        context.unparsed.push({ file: path, key, reason: `unsupported value: ${value}` });
      } else {
        values[key] = parsed;
      }
    }
  }
  addReleaseAge(context, {
    file: path,
    setting: 'minimumReleaseAge',
    value: values['install.minimumReleaseAge'],
    unit: 'seconds',
    exclude: values['install.minimumReleaseAgeExcludes'],
  });
  if (hasRegistry) {
    warnAboutRegistry(path, context);
  }
}

function tomlEntries(text) {
  const lines = text.split(/\r?\n/).map((line) => stripTomlComment(line).trim());
  const entries = [];
  let section = '';
  for (let index = 0; index < lines.length; index++) {
    const header = /^\[\[?\s*([^\]]+?)\s*\]\]?$/.exec(lines[index]);
    if (header) {
      section = header[1].replace(/["']/g, '');
      continue;
    }
    const match = /^([\w."'-]+)\s*=\s*(.*)$/.exec(lines[index]);
    if (!match) {
      continue;
    }
    const name = match[1].replace(/["']/g, '');
    let value = match[2];
    while (value.startsWith('[') && !value.endsWith(']') && index + 1 < lines.length) {
      value += lines[++index];
    }
    entries.push({ key: section ? `${section}.${name}` : name, value });
  }
  return entries;
}

function stripTomlComment(line) {
  const match = /^((?:[^#"']|"(?:\\.|[^"\\])*"|'[^']*')*)/.exec(line);
  return match ? match[1] : line;
}

function parseTomlInteger(value) {
  return /^\d[\d_]*$/.test(value) ? Number(value.replaceAll('_', '')) : undefined;
}

function parseTomlStrings(value) {
  const item = `(?:"[^"\\\\]*"|'[^']*')`;
  const list = new RegExp(`^\\[\\s*(?:${item}\\s*(?:,\\s*${item}\\s*)*,?\\s*)?\\]$`);
  if (!list.test(value)) {
    return undefined;
  }
  return [...value.matchAll(new RegExp(item, 'g'))].map((match) => match[0].slice(1, -1));
}

function warnAboutRegistry(path, context) {
  context.warnings.push(`${path} sets a registry that npm view does not read.`);
}

function addReleaseAge(context, { file, setting, value, unit, exclude }) {
  const excluded = [exclude ?? []].flat();
  const hasValue = value !== undefined && value !== null;
  if (!hasValue && excluded.length === 0) {
    return;
  }
  context.releaseAge.push({
    file,
    setting,
    value: hasValue ? value : null,
    unit,
    exclude: excluded,
  });
}

function readYaml(path, text, wanted, context) {
  const values = {};
  let blocks;
  try {
    blocks = splitYamlBlocks(text);
  } catch (error) {
    context.unparsed.push({ file: path, key: '*', reason: error.message });
    return { values, keys: [] };
  }
  for (const key of wanted) {
    const block = blocks.get(key);
    if (!block) {
      continue;
    }
    try {
      values[key] = parseYamlNode(block.inline, block.lines);
    } catch (error) {
      context.unparsed.push({ file: path, key, reason: error.message });
    }
  }
  return { values, keys: [...blocks.keys()] };
}

function splitYamlBlocks(text) {
  const blocks = new Map();
  let current;
  for (const [index, line] of text.split(/\r?\n/).entries()) {
    if (isBlankYaml(line) || (!current && /^---\s*$/.test(line))) {
      continue;
    }
    if (/^\s/.test(line) || (/^-(\s|$)/.test(line) && current)) {
      if (!current) {
        throw new Error(`unsupported indented line ${index + 1}`);
      }
      current.lines.push(line);
      continue;
    }
    const entry = splitYamlEntry(line);
    if (!entry || blocks.has(entry.key)) {
      throw new Error(`unsupported line ${index + 1}`);
    }
    current = { inline: entry.rest, lines: [] };
    blocks.set(entry.key, current);
  }
  return blocks;
}

function parseYamlNode(inline, lines) {
  const value = stripYamlComment(inline).trim();
  if (value !== '') {
    if (lines.length > 0) {
      throw new Error('multi-line value');
    }
    return parseYamlInline(value);
  }
  if (lines.length === 0) {
    return null;
  }
  const indent = indentOf(lines[0]);
  if (lines[0].slice(indent).startsWith('-')) {
    return parseYamlList(lines, indent);
  }
  return parseYamlMap(lines, indent);
}

function parseYamlList(lines, indent) {
  return lines.map((line) => {
    const match = /^-\s+(.*)$/.exec(line.slice(indent));
    if (indentOf(line) !== indent || !match) {
      throw new Error('unsupported list item');
    }
    return parseYamlScalar(stripYamlComment(match[1]).trim());
  });
}

function parseYamlMap(lines, indent) {
  const entries = new Map();
  let index = 0;
  while (index < lines.length) {
    const entry = indentOf(lines[index]) === indent && splitYamlEntry(lines[index].slice(indent));
    if (!entry || entries.has(entry.key)) {
      throw new Error('unsupported map entry');
    }
    index++;
    const children = [];
    while (index < lines.length && indentOf(lines[index]) > indent) {
      children.push(lines[index++]);
    }
    entries.set(entry.key, parseYamlNode(entry.rest, children));
  }
  return Object.fromEntries(entries);
}

function parseYamlInline(value) {
  if (value === '{}') {
    return {};
  }
  if (!value.startsWith('[')) {
    return parseYamlScalar(value);
  }
  if (!value.endsWith(']')) {
    throw new Error('multi-line list');
  }
  const inner = value.slice(1, -1).trim();
  if (inner === '') {
    return [];
  }
  return splitYamlList(inner).map((item) => parseYamlScalar(item));
}

function splitYamlList(inner) {
  const pattern = /\s*('(?:[^']|'')*'|"(?:\\.|[^"\\])*"|[^,'"[\]{}]+)\s*(?:,|$)/y;
  const items = [];
  while (pattern.lastIndex < inner.length) {
    const match = pattern.exec(inner);
    if (!match) {
      throw new Error(`unsupported list: [${inner}]`);
    }
    items.push(match[1].trim());
  }
  return items;
}

function parseYamlScalar(value) {
  if (value.startsWith("'")) {
    const match = /^'((?:[^']|'')*)'$/.exec(value);
    if (match) {
      return match[1].replaceAll("''", "'");
    }
    throw new Error(`unsupported quoted value: ${value}`);
  }
  if (value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`unsupported quoted value: ${value}`);
    }
  }
  if (/^[&*!|>%@`[\]{}]/.test(value) || /:(\s|$)/.test(value)) {
    throw new Error(`unsupported value: ${value}`);
  }
  return value === 'null' || value === '~' || value === '' ? null : value;
}

function splitYamlEntry(text) {
  const quoted = /^('(?:[^']|'')*'|"(?:\\.|[^"\\])*")\s*:(?=\s|$)(.*)$/.exec(text);
  if (quoted) {
    return { key: parseYamlScalar(quoted[1]), rest: quoted[2] };
  }
  const plain = /^([^\s'"#&*!?|>%[\]{}-].*?|-[^\s].*?):(?=\s|$)(.*)$/.exec(text);
  if (!plain || plain[1] === '<<' || plain[1].includes(' #')) {
    return null;
  }
  return { key: plain[1].trim(), rest: plain[2] };
}

function stripYamlComment(text) {
  const match = /^((?:(?<![^\s[,])(?:'(?:[^']|'')*'|"(?:\\.|[^"\\])*")|(?<!\s)#|[^#])*)/.exec(text);
  return match ? match[1].replace(/^#.*$/, '') : text;
}

function isBlankYaml(line) {
  return /^\s*(#.*)?$/.test(line);
}

function indentOf(line) {
  return line.length - line.replace(/^ +/, '').length;
}

function assignLockfiles(manifests, tracked, configs, context) {
  const lockfiles = new Map();
  for (const path of tracked.filter((file) => posix.basename(file) in LOCKFILES).toSorted()) {
    const dir = posix.dirname(path);
    const lockfile = { path, manager: LOCKFILES[posix.basename(path)] };
    lockfiles.set(dir, [...(lockfiles.get(dir) ?? []), lockfile]);
  }
  for (const [dir, list] of lockfiles) {
    if (list.length > 1) {
      const paths = list.map((lockfile) => lockfile.path).join(', ');
      context.warnings.push(`More than one lockfile in ${dir}: ${paths}`);
    }
  }
  const byDir = new Map(manifests.map((manifest) => [manifest.dir, manifest]));
  for (const manifest of manifests) {
    const workspaceDir = findWorkspaceDir(manifest.dir, lockfiles, byDir, configs);
    const own = lockfiles.get(manifest.dir);
    const inherited = lockfiles.get(workspaceDir);
    if (own && inherited) {
      context.warnings.push(
        `${own[0].path} is inside a workspace of ${inherited[0].path}. The package manager can ignore it.`,
      );
    }
    manifest.lockfiles = own ?? inherited ?? [];
  }
}

function findWorkspaceDir(dir, lockfiles, byDir, configs) {
  return ancestorsOf(dir).find((ancestor) => {
    if (!lockfiles.has(ancestor)) {
      return false;
    }
    const workspaces = byDir.get(ancestor)?.data.workspaces;
    const patterns = [
      ...[workspaces?.packages ?? workspaces ?? []].flat(),
      ...[configs.pnpm.get(ancestor)?.packages ?? []].flat(),
    ];
    return matchesWorkspace(posix.relative(ancestor, dir), patterns);
  });
}

function ancestorsOf(dir) {
  const ancestors = [];
  let current = dir;
  while (current !== '.') {
    current = posix.dirname(current);
    ancestors.push(current);
  }
  return ancestors;
}

function matchesWorkspace(relativeDir, patterns) {
  let matched = false;
  for (const pattern of patterns.filter((item) => typeof item === 'string')) {
    const negated = pattern.startsWith('!');
    const glob = pattern
      .replace(/^!/, '')
      .replace(/^\.\//, '')
      .replace(/(\/package\.json)?\/?$/, '');
    if (globToRegExp(glob).test(relativeDir)) {
      matched = !negated;
    }
  }
  return matched;
}

function globToRegExp(glob) {
  const source = glob.replace(
    /\*\*\/|\/\*\*|\*\*|\*|\?|\{([^{}]*)\}|[.+^$()|[\]\\{}]/g,
    (token, choices) => {
      if (choices !== undefined) {
        return `(?:${choices.split(',').map(escapeRegExp).join('|')})`;
      }
      const wildcards = {
        '**/': '(?:.*/)?',
        '/**': '(?:/.*)?',
        '**': '.*',
        '*': '[^/]*',
        '?': '[^/]',
      };
      return wildcards[token] ?? `\\${token}`;
    },
  );
  return new RegExp(`^${source}$`);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function collectDeclarations(manifests, configs, context) {
  const localNames = new Set(manifests.map((manifest) => manifest.data.name).filter(Boolean));
  const declarations = [];
  const skipped = [];
  for (const manifest of manifests) {
    for (const raw of declaredRanges(manifest, configs)) {
      if (typeof raw.range !== 'string') {
        skipped.push({ ...raw, reason: 'range is not a string' });
        continue;
      }
      const catalogRange = resolveCatalog(raw, manifest, manifests, configs);
      if (catalogRange === null) {
        context.warnings.push(
          `Unresolved ${raw.range} for ${raw.name} in ${raw.manifest} (${raw.section})`,
        );
      }
      const target = classifyRange(raw.name, catalogRange ?? raw.range, localNames);
      if (target.reason) {
        skipped.push({ ...raw, reason: target.reason });
        continue;
      }
      declarations.push({
        ...raw,
        name: target.name,
        alias: target.name === raw.name ? undefined : raw.name,
        resolved: catalogRange ?? undefined,
        versionRange: catalogRange === null ? '' : target.range,
      });
    }
  }
  return { declarations, skipped };
}

function declaredRanges(manifest, configs) {
  const { data, path, dir } = manifest;
  const declared = [];
  const add = (section, name, range, key) => {
    declared.push({
      name,
      manifest: path,
      section,
      range,
      key: key === name ? undefined : key,
    });
  };
  for (const section of DEPENDENCY_SECTIONS) {
    for (const [name, range] of Object.entries(data[section] ?? {})) {
      add(section, name, range);
    }
  }
  for (const [key, range] of Object.entries(data.resolutions ?? {})) {
    add('resolutions', resolutionName(key), range, key);
  }
  for (const { name, range, key } of npmOverrides(data.overrides)) {
    add('overrides', name, range, key);
  }
  const pnpmSections = {
    'pnpm.overrides': data.pnpm?.overrides,
    'pnpm-workspace.yaml overrides': configs.pnpm.get(dir)?.overrides,
  };
  for (const [section, overrides] of Object.entries(pnpmSections)) {
    for (const [key, range] of Object.entries(overrides ?? {})) {
      add(section, pnpmOverrideName(key), range, key);
    }
  }
  return declared.filter(({ range }) => !/^(\$|-$)/.test(String(range)));
}

function resolutionName(key) {
  const segments = key.split('/');
  const last = segments.at(-1);
  const scope = segments.at(-2);
  return stripRange(scope?.startsWith('@') ? `${scope}/${last}` : last);
}

function pnpmOverrideName(key) {
  return stripRange(key.split(/(?<=[^ |@])>/).at(-1));
}

function npmOverrides(overrides, parent = '') {
  return Object.entries(overrides ?? {}).flatMap(([key, value]) => {
    const path = key === '.' ? parent : [parent, key].filter(Boolean).join(' > ');
    if (isObject(value)) {
      return npmOverrides(value, path);
    }
    const name = stripRange(key === '.' ? parent.split(' > ').at(-1) : key);
    return [{ name, range: value, key: path }];
  });
}

function stripRange(spec) {
  return spec.replace(/(?<=.)@.*$/, '');
}

function resolveCatalog({ name, range }, manifest, manifests, configs) {
  if (!range.startsWith('catalog:')) {
    return undefined;
  }
  const wanted = range.slice('catalog:'.length) || 'default';
  for (const dir of [manifest.dir, ...ancestorsOf(manifest.dir)]) {
    const data = manifests.find((item) => item.dir === dir)?.data;
    const sources = [configs.pnpm.get(dir), configs.yarn.get(dir), data?.workspaces, data];
    for (const source of sources) {
      const catalog =
        source?.catalogs?.[wanted] ?? (wanted === 'default' ? source?.catalog : undefined);
      if (typeof catalog?.[name] === 'string') {
        return catalog[name];
      }
    }
  }
  return null;
}

function classifyRange(name, range, localNames) {
  const value = range.trim();
  const protocol = /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1];
  if (['workspace', 'file', 'link', 'portal'].includes(protocol)) {
    return { reason: `local reference (${protocol}:)` };
  }
  if (
    /^(git|git\+.+|github|gitlab|bitbucket|gist|ssh|https?)$/.test(protocol) ||
    value.startsWith('git@')
  ) {
    return { reason: 'git or URL reference' };
  }
  if (protocol && protocol !== 'npm' && protocol !== 'catalog') {
    return { reason: `unsupported protocol (${protocol}:)` };
  }
  if (/^[./]/.test(value)) {
    return { reason: 'local path' };
  }
  if (!protocol && value.includes('/')) {
    return { reason: 'git or URL reference' };
  }
  const target = protocol === 'npm' ? parseAlias(name, value.slice(4)) : { name, range: value };
  if (localNames.has(target.name)) {
    return { reason: `package in this repo, declared with registry range ${target.range}` };
  }
  if (!PACKAGE_NAME_PATTERN.test(target.name)) {
    return { reason: 'invalid package name' };
  }
  return target;
}

function parseAlias(name, spec) {
  const at = spec.lastIndexOf('@');
  if (at > 0) {
    return { name: spec.slice(0, at), range: spec.slice(at + 1) };
  }
  if (/^([\^~<>=*]|v?\d)/.test(spec)) {
    return { name, range: spec };
  }
  return { name: spec, range: '*' };
}

function hasDevEngines(manifests) {
  return manifests.some((manifest) => manifest.dir === '.' && manifest.data.devEngines);
}

async function queryRegistry(root, names, force) {
  const results = new Map();
  const queue = [...names];
  const worker = async () => {
    while (queue.length > 0) {
      const name = queue.shift();
      results.set(name, await viewPackage(root, name, force));
    }
  };
  await Promise.all(Array.from({ length: NPM_CONCURRENCY }, worker));
  return results;
}

function viewPackage(root, name, force) {
  const args = ['view', `${name}@latest`, ...VIEW_FIELDS, '--json', '--no-update-notifier'];
  if (force) {
    args.push('--force');
  }
  const options = {
    cwd: root,
    encoding: 'utf8',
    timeout: NPM_TIMEOUT_MS,
    maxBuffer: NPM_MAX_BUFFER,
  };
  return new Promise((done) => {
    execFile('npm', args, options, (error, stdout, stderr) => {
      done(parseView(error, stdout, stderr));
    });
  });
}

function parseView(error, stdout, stderr) {
  let data;
  try {
    data = JSON.parse(stdout);
  } catch {
    data = undefined;
  }
  if (error?.killed) {
    return { error: `npm view timed out or printed too much data (${NPM_TIMEOUT_MS / 1000}s)` };
  }
  if (error) {
    const message = data?.error?.summary ?? stderr ?? error.message;
    return { error: firstLine(message) || `npm view exited with code ${error.code}` };
  }
  if (!isObject(data) || typeof data['dist-tags']?.latest !== 'string') {
    return { error: 'npm view did not print one package with a latest tag' };
  }
  return { data };
}

function toDependency(name, declarations, result) {
  const latest = result.data?.['dist-tags'].latest ?? null;
  const latestIsPrerelease = latest !== null && parseVersion(latest)?.prerelease.length > 0;
  const places = declarations
    .filter((declaration) => declaration.name === name)
    .map(({ manifest, section, range, resolved, alias, key, versionRange }) => {
      const current = currentVersion(versionRange);
      return {
        manifest,
        section,
        range,
        resolved,
        alias,
        key,
        current: current ? formatVersion(current) : null,
        update: latestIsPrerelease ? 'unknown' : updateType(current, latest),
      };
    });
  if (result.error) {
    return { name, error: result.error, declarations: places };
  }
  const { data } = result;
  const needsTarget =
    !latestIsPrerelease && places.some((place) => !['none', 'ahead'].includes(place.update));
  return {
    name,
    latest,
    latestIsPrerelease: latestIsPrerelease || undefined,
    latestReleasedAt: data.time?.[latest] ?? null,
    deprecated: data.deprecated,
    declarations: places,
    target: needsTarget
      ? {
          version: latest,
          engines: data.engines ?? null,
          peerDependencies: data.peerDependencies ?? null,
          peerDependenciesMeta: data.peerDependenciesMeta,
          esmOnlyHint: isEsmOnly(data),
        }
      : undefined,
  };
}

function isEsmOnly({ type, main: mainEntry, exports }) {
  const root =
    isObject(exports) && Object.keys(exports).some((key) => key.startsWith('.'))
      ? exports['.']
      : exports;
  const { conditions, targets } = describeExports(root);
  const entries = targets.length > 0 ? targets : [mainEntry].filter(Boolean);
  if (conditions.has('require') || entries.some((entry) => CJS_PATH_PATTERN.test(entry))) {
    return false;
  }
  if (type === 'module') {
    return true;
  }
  if (entries.length > 0 && entries.every((entry) => String(entry).endsWith('.mjs'))) {
    return true;
  }
  return conditions.has('import') && !conditions.has('default') && !conditions.has('node');
}

function describeExports(node, found = { conditions: new Set(), targets: [] }) {
  if (typeof node === 'string') {
    if (!/\.(json|d\.[cm]?ts)$/.test(node)) {
      found.targets.push(node);
    }
  } else if (Array.isArray(node)) {
    for (const item of node) {
      if (typeof item === 'string') {
        found.conditions.add('default');
      }
      describeExports(item, found);
    }
  } else if (isObject(node)) {
    for (const [condition, value] of Object.entries(node)) {
      if (condition !== 'types') {
        found.conditions.add(condition);
        describeExports(value, found);
      }
    }
  }
  return found;
}

function updateType(current, latestText) {
  const latest = latestText ? parseVersion(latestText) : null;
  if (!current || !latest) {
    return 'unknown';
  }
  const order = compareVersions(current, latest);
  if (order === 0) {
    return 'none';
  }
  if (order > 0) {
    return 'ahead';
  }
  if (current.numbers[0] !== latest.numbers[0]) {
    return 'major';
  }
  return current.numbers[1] !== latest.numbers[1] ? 'minor' : 'patch';
}

function currentVersion(range) {
  const lows = range.split('||').map((alternative) => lowestOfAlternative(alternative.trim()));
  if (lows.includes(null)) {
    return null;
  }
  return lows.toSorted(compareVersions).at(-1);
}

function lowestOfAlternative(alternative) {
  const hyphen = /^(\S+)\s+-\s+\S+$/.exec(alternative);
  const comparators = hyphen
    ? [hyphen[1]]
    : alternative
        .replace(/(>=|<=|>|<|\^|~>|~|=)\s+/g, '$1')
        .split(/\s+/)
        .filter(Boolean);
  const bounds = [];
  for (const comparator of comparators) {
    const [, operator, text] = /^(>=|<=|>|<|\^|~>|~|=)?(.*)$/.exec(comparator);
    const version = parseVersion(text);
    if (!version) {
      return null;
    }
    if (!operator?.startsWith('<')) {
      bounds.push(operator === '>' ? nextVersion(version) : version);
    }
  }
  return bounds.toSorted(compareVersions).at(-1) ?? null;
}

function parseVersion(text) {
  const match = VERSION_PATTERN.exec(text);
  if (!match || !/^\d/.test(match[1])) {
    return null;
  }
  const parts = match.slice(1, 4);
  const known = parts.findIndex((part) => part === undefined || !/^\d/.test(part));
  return {
    numbers: parts.map((part) => (/^\d/.test(part ?? '') ? Number(part) : 0)),
    precision: known === -1 ? 3 : known,
    prerelease: match[4]?.split('.') ?? [],
  };
}

function nextVersion(version) {
  if (version.prerelease.length > 0) {
    return version;
  }
  const numbers = [...version.numbers];
  numbers[version.precision - 1] += 1;
  return { numbers, precision: 3, prerelease: [] };
}

function formatVersion({ numbers, prerelease }) {
  const suffix = prerelease.length > 0 ? `-${prerelease.join('.')}` : '';
  return `${numbers.join('.')}${suffix}`;
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index++) {
    if (left.numbers[index] !== right.numbers[index]) {
      return left.numbers[index] - right.numbers[index];
    }
  }
  return comparePrereleases(left.prerelease, right.prerelease);
}

function comparePrereleases(left, right) {
  if (left.length === 0 || right.length === 0) {
    return right.length - left.length;
  }
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const order = left[index].localeCompare(right[index], 'en', { numeric: true });
    if (order !== 0) {
      return order;
    }
  }
  return left.length - right.length;
}

function toManifestReport({ path, dir, data, lockfiles }, configs) {
  return {
    path,
    name: data.name ?? null,
    private: data.private === true,
    type: data.type ?? 'commonjs',
    engines: data.engines ?? null,
    packageManager: data.packageManager ?? null,
    devEngines: data.devEngines,
    lockfile: lockfiles[0] ?? null,
    resolutions: data.resolutions,
    overrides: data.overrides,
    pnpmOverrides: data.pnpm?.overrides,
    pnpmWorkspaceOverrides: configs.pnpm.get(dir)?.overrides,
  };
}

function runGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: 'pipe',
    maxBuffer: NPM_MAX_BUFFER,
  });
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function firstLine(text) {
  return String(text ?? '')
    .trim()
    .split('\n')[0];
}
