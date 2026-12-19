#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';

const SCOPES = ['skill', 'repo'];
const CATEGORIES = [
  'bug',
  'flaky-test',
  'low-value-test',
  'broken-tooling',
  'unclear-docs',
  'workaround',
  'paper-cut',
];
const STATUSES = ['done', 'dropped'];
const NAME_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;
const LOCK_TIMEOUT_MS = 5000;
const LOCK_RETRY_MS = 20;
const INSTRUCTION_LINE =
  '- When you notice friction in a skill or in this repo (flaky or low-value test, broken tooling, unclear docs, a workaround), use the `friction` skill to log it, then continue the task.';

main();

function main() {
  const [command, ...rest] = process.argv.slice(2);
  try {
    if (command === 'log') {
      runLog(rest);
    } else if (command === 'show') {
      runShow(rest);
    } else if (command === 'resolve') {
      runResolve(rest);
    } else if (command === 'setup') {
      runSetup(rest);
    } else {
      fail('usage: friction.mjs <log|show|resolve|setup> [options]');
    }
  } catch (error) {
    fail(error.message);
  }
}

function runLog(args) {
  const { values } = parseArgs({
    args,
    options: {
      scope: { type: 'string' },
      skill: { type: 'string' },
      category: { type: 'string' },
      summary: { type: 'string' },
      evidence: { type: 'string' },
      'skill-dir': { type: 'string' },
    },
  });
  const scope = requireChoice('scope', values.scope, SCOPES);
  const category = requireChoice('category', values.category, CATEGORIES);
  const summary = requireText('summary', values.summary);
  const skill = values.skill === undefined ? null : requireName('skill', values.skill);
  if (scope === 'skill' && skill === null) {
    throw new Error('missing --skill: scope skill needs the skill name');
  }
  if (values['skill-dir'] !== undefined && skill === null) {
    throw new Error('--skill-dir needs --skill');
  }
  const explicitDir =
    values['skill-dir'] === undefined ? null : requireSkillDir(values['skill-dir'], skill);
  const context = readGitContext();
  if (scope === 'repo' && context === null) {
    throw new Error('scope repo needs a git repository in the current folder');
  }
  const name = scope === 'skill' ? skill : context.slug;
  const file = logFile(scope, name);
  const version =
    skill === null ? null : readSkillVersion(skill, explicitDir, context?.top ?? null);
  mkdirSync(join(frictionRoot(), dirFor(scope)), { recursive: true });
  const message = withLock(file, () =>
    logEntry(file, { scope, category, summary, skill, context, version }, values.evidence),
  );
  console.log(`${message}${versionSuffix(version)}`);
}

function logEntry(file, { scope, category, summary, skill, context, version }, evidence) {
  const entries = readEntries(file);
  const now = new Date().toISOString();
  const repeated = entries.find(
    (entry) => entry.status === 'open' && entry.category === category && entry.summary === summary,
  );
  if (repeated) {
    repeated.seen.push(now);
    if (evidence !== undefined) {
      repeated.laterEvidence = [...(repeated.laterEvidence ?? []), { date: now, evidence }];
    }
    if (versionChanged(repeated, version)) {
      const { commit, dirty } = version.skillVersion;
      repeated.laterVersions = [...(repeated.laterVersions ?? []), { date: now, commit, dirty }];
    }
    writeEntries(file, entries);
    return `repeated: ${repeated.id} (seen ${repeated.seen.length} times) in ${file}`;
  }
  const entry = {
    id: makeId(now),
    status: 'open',
    date: now,
    seen: [now],
    scope,
    category,
    summary,
    evidence: evidence ?? null,
    skill,
    ...version,
    repo: context?.repo ?? null,
    branch: context?.branch ?? null,
    cwd: process.cwd(),
  };
  const separator = endsWithoutNewline(file) ? '\n' : '';
  appendFileSync(file, `${separator}${JSON.stringify(entry)}\n`);
  return `logged: ${entry.id} in ${file}`;
}

function versionChanged(entry, version) {
  if (!version?.skillVersion || !entry.skillVersion) {
    return false;
  }
  const last = entry.laterVersions?.at(-1) ?? entry.skillVersion;
  return last.commit !== version.skillVersion.commit || last.dirty !== version.skillVersion.dirty;
}

function versionSuffix(version) {
  if (version === null) {
    return '';
  }
  if (version.skillVersion === null) {
    return ` (no version: ${version.skillVersionError})`;
  }
  return ` (version ${shortVersion(version.skillVersion)})`;
}

function endsWithoutNewline(file) {
  if (!existsSync(file)) {
    return false;
  }
  const content = readFileSync(file, 'utf8');
  return content !== '' && !content.endsWith('\n');
}

function runShow(args) {
  const { values } = parseArgs({
    args,
    options: {
      scope: { type: 'string' },
      name: { type: 'string' },
      here: { type: 'boolean', default: false },
      all: { type: 'boolean', default: false },
    },
  });
  if (values.here && (values.scope !== undefined || values.name !== undefined)) {
    throw new Error('--here does not combine with --scope or --name');
  }
  const scopes =
    values.scope === undefined ? SCOPES : [requireChoice('scope', values.scope, SCOPES)];
  const name = values.name === undefined ? null : requireName('name', values.name);
  let here = null;
  if (values.here) {
    here = readGitContext();
    if (here === null) {
      throw new Error('--here needs a git repository in the current folder');
    }
  }
  const versions = currentVersions(git(['rev-parse', '--show-toplevel']));
  const sections = [];
  for (const scope of scopes) {
    for (const file of listLogFiles(scope)) {
      const fileName = basename(file, '.jsonl');
      if (name !== null && fileName !== name) {
        continue;
      }
      const entries = readEntries(file).filter(
        (entry) =>
          (values.all || entry.status === 'open') && belongsHere(here, scope, fileName, entry),
      );
      if (entries.length > 0) {
        sections.push(formatSection(scope, fileName, file, entries, versions));
      }
    }
  }
  if (sections.length === 0) {
    console.log(`no ${values.all ? '' : 'open '}friction entries in ${frictionRoot()}`);
    return;
  }
  console.log(sections.join('\n\n'));
}

function belongsHere(here, scope, fileName, entry) {
  if (here === null) {
    return true;
  }
  if (scope === 'repo') {
    return fileName === here.slug;
  }
  return entry.repo === here.repo;
}

function runResolve(args) {
  const { values } = parseArgs({
    args,
    options: {
      id: { type: 'string' },
      status: { type: 'string' },
      note: { type: 'string' },
    },
  });
  const id = requireText('id', values.id);
  const status = requireChoice('status', values.status, STATUSES);
  for (const scope of SCOPES) {
    for (const file of listLogFiles(scope)) {
      const resolved = withLock(file, () => resolveEntry(file, id, status, values.note));
      if (resolved) {
        console.log(`resolved: ${id} as ${status} in ${file}`);
        return;
      }
    }
  }
  throw new Error(`no entry with id ${id} in ${frictionRoot()}`);
}

function resolveEntry(file, id, status, note) {
  const entries = readEntries(file);
  const entry = entries.find((candidate) => candidate.id === id);
  if (!entry) {
    return false;
  }
  entry.status = status;
  entry.resolved = new Date().toISOString();
  entry.note = note ?? null;
  writeEntries(file, entries);
  return true;
}

function runSetup(args) {
  const { values } = parseArgs({
    args,
    options: {
      check: { type: 'boolean', default: false },
    },
  });
  console.log(`line: ${INSTRUCTION_LINE}`);
  for (const target of setupTargets()) {
    console.log(setupTarget(target, values.check));
  }
}

function setupTarget(target, checkOnly) {
  if (!isDirectory(target.folder)) {
    return `skipped: ${target.agent}: ${target.folder} does not exist`;
  }
  const content = existsSync(target.file) ? readFileSync(target.file, 'utf8') : '';
  if (hasInstructionLine(content)) {
    return `present: ${target.file}`;
  }
  if (checkOnly) {
    return `missing: ${target.file}`;
  }
  const separator = content === '' || content.endsWith('\n') ? '' : '\n';
  appendFileSync(target.file, `${separator}${INSTRUCTION_LINE}\n`);
  return `added: ${target.file}`;
}

function setupTargets() {
  const claudeFolder = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  const codexFolder = process.env.CODEX_HOME || join(homedir(), '.codex');
  return [
    { agent: 'Claude Code', folder: claudeFolder, file: join(claudeFolder, 'CLAUDE.md') },
    { agent: 'Codex', folder: codexFolder, file: join(codexFolder, 'AGENTS.md') },
  ];
}

function hasInstructionLine(content) {
  return content.split(/\r?\n/).some((line) => line.trim() === INSTRUCTION_LINE);
}

function isDirectory(folder) {
  return existsSync(folder) && statSync(folder).isDirectory();
}

function formatSection(scope, name, file, entries, versions) {
  const lines = [`## ${scope}: ${name}`, `\`${file}\``, ''];
  for (const entry of entries) {
    const count = entry.seen.length > 1 ? ` (seen ${entry.seen.length}×)` : '';
    const status = entry.status === 'open' ? '' : ` [${entry.status}]`;
    lines.push(`- **${entry.category}**${status}: ${entry.summary}${count}`);
    lines.push(`  - id: ${entry.id}, date: ${entry.date.slice(0, 10)}`);
    const context = [
      entry.skill && `skill: ${entry.skill}`,
      entry.repo && `repo: ${entry.repo}`,
      entry.branch && `branch: ${entry.branch}`,
    ].filter(Boolean);
    if (context.length > 0) {
      lines.push(`  - ${context.join(', ')}`);
    }
    const version = entry.skill ? versionLine(entry, versions) : null;
    if (version) {
      lines.push(`  - version: ${version}`);
    }
    for (const later of entry.laterVersions ?? []) {
      lines.push(
        `  - seen again at version ${shortVersion(later)} (${later.date.slice(0, 10)}): the problem stayed after a skill change`,
      );
    }
    if (entry.evidence) {
      lines.push(`  - evidence: ${entry.evidence}`);
    }
    for (const later of entry.laterEvidence ?? []) {
      lines.push(`  - evidence (${later.date.slice(0, 10)}): ${later.evidence}`);
    }
    if (entry.note) {
      lines.push(`  - note: ${entry.note}`);
    }
  }
  return lines.join('\n');
}

function versionLine(entry, versions) {
  if (entry.skillVersion === null) {
    return `none (${entry.skillVersionError})`;
  }
  if (entry.skillVersion === undefined) {
    return legacyVersionLine(entry, versions);
  }
  const stored = shortVersion(entry.skillVersion);
  const current = versions.lookup(entry.skill, entry.skillVersion.dir);
  if (current.skillVersion === null) {
    return `${stored}, current version unknown (${current.skillVersionError})`;
  }
  if (current.skillVersion.commit === entry.skillVersion.commit) {
    return stored;
  }
  const count = gitIn(current.skillVersion.dir, [
    'rev-list',
    '--count',
    `${entry.skillVersion.commit}..HEAD`,
    '--',
    '.',
  ]);
  if (!count.ok) {
    return `${stored}, older version: commit not found`;
  }
  const commits = Number(count.out);
  if (commits === 0) {
    return `${stored}, not on the current branch of the skill`;
  }
  const noun = commits === 1 ? 'commit' : 'commits';
  return `${stored}, older version: ${commits} ${noun} to the skill since`;
}

function legacyVersionLine(entry, versions) {
  const current = versions.lookup(entry.skill, null);
  if (current.skillVersion === null) {
    return null;
  }
  const changed = gitIn(current.skillVersion.dir, [
    'show',
    '-s',
    '--no-show-signature',
    '--format=%cI',
    current.skillVersion.commit,
  ]);
  if (!changed.ok || new Date(changed.out) <= new Date(entry.date)) {
    return null;
  }
  return `unknown, logged before the last skill change (${changed.out.slice(0, 10)})`;
}

function currentVersions(repoTop) {
  const cache = new Map();
  return {
    lookup(skill, storedDir) {
      const key = `${skill}\0${storedDir ?? ''}`;
      if (!cache.has(key)) {
        const dir =
          storedDir !== null && isSkillDir(storedDir)
            ? storedDir
            : findSkillDir(skill, null, repoTop);
        cache.set(key, dir === null ? notFound() : versionAt(dir));
      }
      return cache.get(key);
    },
  };
}

function readSkillVersion(skill, explicitDir, repoTop) {
  const dir = findSkillDir(skill, explicitDir, repoTop);
  return dir === null ? notFound() : versionAt(dir);
}

function findSkillDir(skill, explicitDir, repoTop) {
  if (explicitDir !== null) {
    return explicitDir;
  }
  const claudeFolder = process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
  const agentsSkills = process.env.AGENTS_SKILLS_DIR || join(homedir(), '.agents', 'skills');
  const codexFolder = process.env.CODEX_HOME || join(homedir(), '.codex');
  const candidates = [
    repoTop && join(repoTop, '.claude', 'skills', skill),
    repoTop && join(repoTop, '.agents', 'skills', skill),
    join(claudeFolder, 'skills', skill),
    join(agentsSkills, skill),
    join(codexFolder, 'skills', skill),
  ].filter(Boolean);
  const found = candidates.find(isSkillDir);
  return found === undefined ? null : realpathSync(found);
}

function versionAt(dir) {
  const inside = gitIn(dir, ['rev-parse', '--is-inside-work-tree']);
  if (!inside.ok) {
    const reason = /not a git repository/i.test(inside.error)
      ? 'not in a git repository'
      : inside.error;
    return { skillVersion: null, skillVersionError: reason };
  }
  const commit = gitIn(dir, ['rev-list', '-1', 'HEAD', '--', '.']);
  if (!commit.ok) {
    return { skillVersion: null, skillVersionError: commit.error };
  }
  if (commit.out === '') {
    return { skillVersion: null, skillVersionError: 'no commit for the skill folder' };
  }
  if (!/^[0-9a-f]{40,64}$/.test(commit.out)) {
    return { skillVersion: null, skillVersionError: `unexpected commit "${commit.out}"` };
  }
  const status = gitIn(dir, ['status', '--porcelain', '--', '.']);
  if (!status.ok) {
    return { skillVersion: null, skillVersionError: status.error };
  }
  return { skillVersion: { commit: commit.out, dirty: status.out !== '', dir } };
}

function notFound() {
  return { skillVersion: null, skillVersionError: 'skill folder not found' };
}

function shortVersion(version) {
  return `${version.commit.slice(0, 7)}${version.dirty ? ', dirty' : ''}`;
}

function isSkillDir(dir) {
  return isDirectory(dir) && existsSync(join(dir, 'SKILL.md'));
}

function requireSkillDir(value, skill) {
  if (!isSkillDir(value)) {
    throw new Error(`invalid --skill-dir "${value}": use a folder that contains SKILL.md`);
  }
  const dir = realpathSync(value);
  const name = skillName(dir);
  if (name !== skill) {
    throw new Error(
      `invalid --skill-dir "${value}": the folder is for skill "${name}", not "${skill}"`,
    );
  }
  return dir;
}

function skillName(dir) {
  const content = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  const name = frontmatter && /^name:\s*["']?([^"'\r\n]+?)["']?\s*$/m.exec(frontmatter[1]);
  return name ? name[1] : basename(dir);
}

function readGitContext() {
  const top = git(['rev-parse', '--show-toplevel']);
  if (top === null) {
    return null;
  }
  const remote = git(['remote', 'get-url', 'origin']);
  const repo = remote ? parseRemote(remote) : localIdentity(top);
  const branch = git(['branch', '--show-current']) || null;
  return { repo, branch, slug: slugify(repo), top };
}

function parseRemote(remote) {
  const urlMatch = remote.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]+@)?([^/:@]+)(?::\d+)?\/(.+)$/i);
  const scpMatch = remote.match(/^(?:[^@/:]+@)?([^/:@]+):(?!\/\/)\/?(.+)$/);
  const match = urlMatch ?? scpMatch;
  const path = match?.[2].replace(/\/+$/, '').replace(/\.git$/, '');
  if (!path) {
    throw new Error(
      `cannot parse the origin remote "${remote}": use a remote like git@host:owner/repo.git or https://host/owner/repo`,
    );
  }
  return `${match[1]}/${path}`;
}

function localIdentity(top) {
  const hash = createHash('sha1').update(top).digest('hex').slice(0, 8);
  return `local/${basename(top)}-${hash}`;
}

function slugify(repo) {
  return repo
    .toLowerCase()
    .replaceAll('/', '__')
    .replaceAll(/[^a-z0-9._-]/g, '-');
}

function git(args) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function gitIn(dir, args) {
  try {
    const out = execFileSync('git', ['-C', dir, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return { ok: true, out };
  } catch (error) {
    const message = String(error.stderr ?? '').trim() || error.message;
    return { ok: false, error: message.split('\n')[0] };
  }
}

function frictionRoot() {
  return process.env.FRICTION_DIR || join(homedir(), '.agents', 'friction');
}

function dirFor(scope) {
  return scope === 'skill' ? 'skills' : 'repos';
}

function logFile(scope, name) {
  return join(frictionRoot(), dirFor(scope), `${name}.jsonl`);
}

function listLogFiles(scope) {
  const dir = join(frictionRoot(), dirFor(scope));
  if (!existsSync(dir)) {
    return [];
  }
  return readdirSync(dir)
    .filter((file) => file.endsWith('.jsonl'))
    .toSorted()
    .map((file) => join(dir, file));
}

function readEntries(file) {
  if (!existsSync(file)) {
    return [];
  }
  const lines = readFileSync(file, 'utf8').split('\n');
  const entries = [];
  for (const [index, line] of lines.entries()) {
    if (line.trim() === '') {
      continue;
    }
    try {
      entries.push(JSON.parse(line));
    } catch {
      throw new Error(`invalid JSON on line ${index + 1} of ${file}`);
    }
  }
  return entries;
}

function writeEntries(file, entries) {
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, entries.map((entry) => `${JSON.stringify(entry)}\n`).join(''));
  renameSync(temp, file);
}

function withLock(file, action) {
  const lock = `${file}.lock`;
  const handle = acquireLock(lock);
  try {
    return action();
  } finally {
    closeSync(handle);
    unlinkSync(lock);
  }
}

function acquireLock(lock) {
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  while (true) {
    try {
      return openSync(lock, 'wx');
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `timed out waiting for lock ${lock}: if no other friction command runs, delete the lock file`,
      );
    }
    sleep(LOCK_RETRY_MS);
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function makeId(iso) {
  const stamp = iso.replaceAll(/[-:]/g, '').replace('T', '-').slice(0, 15);
  return `${stamp}-${randomBytes(2).toString('hex')}`;
}

function requireChoice(option, value, choices) {
  if (value === undefined) {
    throw new Error(`missing --${option}: use one of ${choices.join(', ')}`);
  }
  if (!choices.includes(value)) {
    throw new Error(`invalid --${option} "${value}": use one of ${choices.join(', ')}`);
  }
  return value;
}

function requireText(option, value) {
  if (value === undefined || value.trim() === '') {
    throw new Error(`missing --${option}`);
  }
  return value.trim();
}

function requireName(option, value) {
  if (!NAME_PATTERN.test(value)) {
    throw new Error(`invalid --${option} "${value}": use lowercase letters, digits, ".", "_", "-"`);
  }
  return value;
}

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}
