#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';

const HELP = `Usage: node match-replacements.mjs [<repo-path>]

Prints as JSON the dependencies of a git repo that the e18e module-replacements data
lists. Read-only: no install, no edit, no judgment. Needs git, npm, and tar. With no
argument, uses the git root of the current folder.

Reads every tracked package.json. Skips submodules, node_modules, and local references.
Downloads module-replacements@3 with "npm pack" into a temp folder, and removes it.`;

const DATA_PACKAGE = 'module-replacements';
const DATA_MAJOR = 3;
const SOURCES = ['native', 'micro-utilities', 'preferred'];
const REPLACEMENT_TYPES = ['native', 'documented', 'simple', 'removal'];
const DEPENDENCY_SECTIONS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
];
const LOCAL_RANGE_PATTERN = /^(workspace|file|link|portal):/;
const URL_PREFIXES = {
  mdn: 'https://developer.mozilla.org/en-US/docs/',
  node: 'https://nodejs.org/',
  e18e: 'https://e18e.dev/docs/replacements/',
};
const COMMAND_TIMEOUT_MS = 120_000;
const MAX_BUFFER = 64 * 1024 * 1024;

main();

function main() {
  try {
    const argument = parseArguments(process.argv.slice(2));
    if (argument === 'help') {
      console.log(HELP);
      return;
    }
    const report = buildReport(findRepoRoot(argument ?? process.cwd()));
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

function buildReport(root) {
  const manifests = readManifests(root);
  const data = downloadData();
  const warnings = [];
  const matches = manifests.flatMap((manifest) => matchManifest(manifest, data, warnings));
  return {
    repo: root,
    data: { package: DATA_PACKAGE, version: data.version },
    manifests: manifests.map(toManifestReport),
    matches,
    warnings,
  };
}

function findRepoRoot(folder) {
  const path = resolve(folder);
  if (!existsSync(path) || !statSync(path).isDirectory()) {
    throw new Error(`Not a folder: ${folder}`);
  }
  return run('git', ['rev-parse', '--show-toplevel'], path, `Not a git repo: ${path}`).trim();
}

function readManifests(root) {
  const tracked = run('git', ['ls-files', '-z'], root, 'git ls-files failed').split('\0');
  const paths = tracked.filter(
    (file) => posix.basename(file) === 'package.json' && !file.split('/').includes('node_modules'),
  );
  if (paths.length === 0) {
    throw new Error(`No tracked package.json in ${root}`);
  }
  return paths.toSorted().map((path) => readManifest(root, path));
}

function readManifest(root, path) {
  const data = readJson(join(root, path), path);
  for (const section of DEPENDENCY_SECTIONS) {
    if (data[section] !== undefined && !isObject(data[section])) {
      throw new Error(`Invalid manifest in ${path}: "${section}" is not an object`);
    }
  }
  return { path, data };
}

function toManifestReport({ path, data }) {
  return {
    path,
    name: data.name ?? null,
    private: data.private === true,
    engines: data.engines ?? null,
  };
}

function matchManifest({ path, data }, replacementData, warnings) {
  return DEPENDENCY_SECTIONS.flatMap((section) =>
    Object.entries(data[section] ?? {})
      .toSorted(([left], [right]) => left.localeCompare(right, 'en'))
      .flatMap(([key, range]) => {
        const declaration = toDeclaration(path, section, key, range);
        return declaration ? matchDeclaration(declaration, replacementData, warnings) : [];
      }),
  );
}

function toDeclaration(manifest, section, key, range) {
  if (typeof range !== 'string') {
    throw new Error(`Invalid manifest in ${manifest}: the range of "${key}" is not a string`);
  }
  if (LOCAL_RANGE_PATTERN.test(range)) {
    return null;
  }
  const target = range.startsWith('npm:') ? aliasTarget(range.slice(4)) : null;
  if (target && target !== key) {
    return { package: target, alias: key, manifest, section, range };
  }
  return { package: key, manifest, section, range };
}

function aliasTarget(spec) {
  const at = spec.lastIndexOf('@');
  if (at > 0) {
    return spec.slice(0, at);
  }
  return /^([\^~<>=*]|v?\d)/.test(spec) ? null : spec;
}

function matchDeclaration(declaration, data, warnings) {
  return data.manifests
    .filter(({ mappings }) => Object.hasOwn(mappings, declaration.package))
    .map(({ source, mappings }) => {
      const mapping = mappings[declaration.package];
      return {
        ...declaration,
        source,
        replacements: mapping.replacements.map((id) =>
          toReplacement(id, source, declaration, data, warnings),
        ),
        guide: toUrl(mapping.url),
      };
    });
}

function toReplacement(id, source, declaration, data, warnings) {
  const own = data.manifests.find((manifest) => manifest.source === source);
  const owner = [own, ...data.manifests].find(({ replacements }) =>
    Object.hasOwn(replacements, id),
  );
  if (!owner) {
    const warning = `Unresolved replacement "${id}" for ${declaration.package} in ${source}.json`;
    if (!warnings.includes(warning)) {
      warnings.push(warning);
    }
    return { id, type: 'unresolved', engines: null, url: null };
  }
  const { type, engines, url, replacementModule, description, example } = owner.replacements[id];
  return {
    id,
    type,
    engines: engines ?? null,
    url: toUrl(url),
    replacementModule,
    description,
    example,
  };
}

function toUrl(url) {
  if (url === undefined) {
    return null;
  }
  return typeof url === 'string' ? url : `${URL_PREFIXES[url.type]}${url.id}`;
}

function downloadData() {
  const folder = mkdtempSync(join(tmpdir(), 'match-replacements-'));
  try {
    const archive = downloadArchive(folder);
    run('tar', ['-xzf', archive], folder, `Cannot unpack ${DATA_PACKAGE}`);
    return readData(join(folder, 'package'));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

function downloadArchive(folder) {
  const spec = `${DATA_PACKAGE}@${DATA_MAJOR}`;
  run(
    'npm',
    ['pack', spec, '--ignore-scripts', '--no-update-notifier'],
    folder,
    `Cannot download ${spec} from the npm registry`,
  );
  const archives = readdirSync(folder).filter((file) => file.endsWith('.tgz'));
  if (archives.length !== 1) {
    throw new Error(`Cannot download ${spec}: npm pack wrote ${archives.length} archives`);
  }
  return archives[0];
}

function readData(folder) {
  const { version } = readDataFile(folder, 'package.json');
  if (typeof version !== 'string' || !version.startsWith(`${DATA_MAJOR}.`)) {
    throw unknownFormat('package.json', `version ${version} is not ${DATA_MAJOR}.x`);
  }
  const manifests = SOURCES.map((source) => {
    const file = `manifests/${source}.json`;
    const manifest = readDataFile(folder, file);
    validateDataManifest(manifest, file);
    return { source, mappings: manifest.mappings, replacements: manifest.replacements };
  });
  return { version, manifests };
}

function readDataFile(folder, file) {
  const label = `${DATA_PACKAGE} ${file}`;
  if (!existsSync(join(folder, file))) {
    throw unknownFormat(file, 'the file is missing');
  }
  return readJson(join(folder, file), label);
}

function validateDataManifest({ mappings, replacements }, file) {
  if (!isObject(mappings) || !isObject(replacements)) {
    throw unknownFormat(file, '"mappings" and "replacements" must be objects');
  }
  for (const [name, mapping] of Object.entries(mappings)) {
    const isValid =
      isObject(mapping) &&
      mapping.type === 'module' &&
      Array.isArray(mapping.replacements) &&
      mapping.replacements.every((id) => typeof id === 'string') &&
      isKnownUrl(mapping.url);
    if (!isValid) {
      throw unknownFormat(file, `unsupported mapping "${name}"`);
    }
  }
  for (const [id, replacement] of Object.entries(replacements)) {
    const isValid =
      isObject(replacement) &&
      REPLACEMENT_TYPES.includes(replacement.type) &&
      areKnownEngines(replacement.engines) &&
      isKnownUrl(replacement.url);
    if (!isValid) {
      throw unknownFormat(file, `unsupported replacement "${id}"`);
    }
  }
}

function areKnownEngines(engines) {
  return (
    engines === undefined ||
    (Array.isArray(engines) && engines.every((item) => typeof item?.engine === 'string'))
  );
}

function isKnownUrl(url) {
  return (
    url === undefined ||
    typeof url === 'string' ||
    (isObject(url) && Object.hasOwn(URL_PREFIXES, url.type) && typeof url.id === 'string')
  );
}

function unknownFormat(file, reason) {
  return new Error(`Unknown data format in ${DATA_PACKAGE} ${file}: ${reason}`);
}

function readJson(path, label) {
  let text;
  try {
    text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  } catch (error) {
    throw new Error(`Cannot read ${label}: ${error.code ?? error.message}`, { cause: error });
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${label}: ${error.message}`, { cause: error });
  }
  if (!isObject(data)) {
    throw new Error(`Invalid manifest in ${label}: not a JSON object`);
  }
  return data;
}

function run(command, args, cwd, failure) {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: 'utf8',
      stdio: 'pipe',
      timeout: COMMAND_TIMEOUT_MS,
      maxBuffer: MAX_BUFFER,
    });
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error(`${failure}: ${command} is not installed`, { cause: error });
    }
    if (error.code === 'ETIMEDOUT') {
      throw new Error(`${failure}: ${command} timed out`, { cause: error });
    }
    const reason = String(error.stderr || error.message).trim();
    throw new Error(`${failure}: ${reason.split('\n').slice(0, 5).join('\n')}`, { cause: error });
  }
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
