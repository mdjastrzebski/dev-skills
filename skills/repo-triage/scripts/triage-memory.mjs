#!/usr/bin/env node
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const HELP = `Usage:
  node triage-memory.mjs apply <collected.json>
  node triage-memory.mjs record <collected.json> <results.json>
  node triage-memory.mjs decide <owner>/<repo> <number> <keep|close> [<reason>]

Remembers triage results between runs, in one local file for each repo:
~/.agents/triage/<owner>__<repo>.json. TRIAGE_DIR overrides the folder.
<collected.json> is the output of collect-open-items.mjs.

apply   Prints the collected data without the items that need no new look:
          items      New items, items with new activity from another person, and
                     your own PRs. "previous" has the last result, if any.
          stillOpen  Items with a result that you did not act on, and no news.
          skipped    Number of items without news that you keep open, that wait for
                     another person, or that you answered.
record  Saves results: a JSON list of { "number", "step", "note" }. Keeps earlier
        decisions. Removes closed items when the collected data has all open items.
decide  Saves your decision for an item that has a result.`;

const VERSION = 1;
const DECISIONS = ['keep', 'close'];
const STEPS = ['close', 'reply', 'review', 'decide', 'investigate', 'continue', 'wait'];
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;

main();

function main() {
  try {
    const [command, ...args] = process.argv.slice(2);
    if (command === '--help' || command === '-h') {
      console.log(HELP);
    } else if (command === 'apply') {
      expectCount(args, 1, 1);
      apply(readCollected(args[0]));
    } else if (command === 'record') {
      expectCount(args, 2, 2);
      record(readCollected(args[0]), readResults(args[1]));
    } else if (command === 'decide') {
      expectCount(args, 3, 4);
      decide(...args);
    } else {
      throw new Error(`Unknown command: ${command ?? '(none)'}. Run with --help.`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

function apply({ items, ...summary }) {
  const memory = readMemory(summary.repo);
  const shown = [];
  const stillOpen = [];
  let skipped = 0;
  for (const item of items) {
    const previous = memory.items[item.number];
    const state = stateOf(item, previous);
    if (state === 'show') {
      shown.push(previous ? { ...item, previous } : item);
    } else if (state === 'stillOpen') {
      const { number, title, url } = item;
      stillOpen.push({ number, title, url, step: previous.step, note: previous.note });
    } else {
      skipped += 1;
    }
  }
  printReport({ ...summary, skipped }, { stillOpen, items: shown });
}

function stateOf(item, previous) {
  if (!previous || isOwnPr(item) || hasNews(item, previous)) {
    return 'show';
  }
  const isAnswered =
    item.lastActivity.role === 'viewer' && item.lastActivity.at > previous.lastActivityAt;
  if (previous.decision === 'keep' || previous.step === 'wait' || isAnswered) {
    return 'skip';
  }
  return 'stillOpen';
}

function isOwnPr(item) {
  return item.type === 'pr' && item.authorRole === 'viewer';
}

function hasNews(item, previous) {
  const { at, role } = item.lastActivity;
  const isNewActivity = role !== 'viewer' && at > previous.lastActivityAt;
  const isNewWarning =
    item.staleWarning !== undefined && item.staleWarning.at > previous.recordedAt;
  return isNewActivity || isNewWarning;
}

function record(collected, results) {
  const memory = readMemory(collected.repo);
  const collectedItems = new Map(collected.items.map((item) => [item.number, item]));
  for (const { number, step, note } of results) {
    const item = collectedItems.get(number);
    if (!item) {
      throw new Error(`Item ${number} is not in the collected data of ${collected.repo}.`);
    }
    const { decision, reason } = memory.items[number] ?? {};
    memory.items[number] = {
      recordedAt: collected.collectedAt,
      lastActivityAt: item.lastActivity.at,
      step,
      note,
      decision,
      reason,
    };
  }
  if (collected.scope === 'all' && !collected.truncated) {
    for (const number of Object.keys(memory.items)) {
      if (!collectedItems.has(Number(number))) {
        delete memory.items[number];
      }
    }
  }
  writeMemory(collected.repo, memory);
  console.log(`recorded ${results.length} results in ${memoryPath(collected.repo)}`);
}

function decide(repo, number, decision, reason) {
  if (!REPO_PATTERN.test(repo)) {
    throw new Error(`Not a repo: ${repo}. Give <owner>/<repo>.`);
  }
  if (!DECISIONS.includes(decision)) {
    throw new Error(`The decision must be ${DECISIONS.join(' or ')}, got: ${decision}`);
  }
  const memory = readMemory(repo);
  if (!Object.hasOwn(memory.items, number)) {
    throw new Error(`Item ${number} of ${repo} has no recorded result. Run record first.`);
  }
  memory.items[number] = { ...memory.items[number], decision, reason };
  writeMemory(repo, memory);
  console.log(`decided ${repo} ${number}: ${decision}`);
}

function readCollected(path) {
  const collected = readJson(path);
  if (!REPO_PATTERN.test(collected?.repo ?? '') || !Array.isArray(collected.items)) {
    throw new Error(`Not the output of collect-open-items.mjs: ${path}`);
  }
  return collected;
}

function readResults(path) {
  const results = readJson(path);
  if (!Array.isArray(results)) {
    throw new Error(`Expected a JSON list of results: ${path}`);
  }
  for (const result of results) {
    if (!Number.isInteger(result?.number) || !STEPS.includes(result.step) || !result.note) {
      throw new Error(
        `Each result needs a number, a note, and a step (${STEPS.join(', ')}), got: ${JSON.stringify(result)}`,
      );
    }
  }
  return results;
}

function readMemory(repo) {
  const path = memoryPath(repo);
  let memory;
  try {
    memory = readJson(path);
  } catch (error) {
    if (error.cause?.code === 'ENOENT') {
      return { version: VERSION, items: {} };
    }
    throw error;
  }
  if (memory?.version !== VERSION || typeof memory.items !== 'object' || memory.items === null) {
    throw new Error(`Unknown memory format: ${path}. Move the file away to start again.`);
  }
  return memory;
}

function writeMemory(repo, memory) {
  const path = memoryPath(repo);
  mkdirSync(memoryFolder(), { recursive: true });
  const temporaryPath = `${path}.${process.pid}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(memory, null, 2)}\n`);
  renameSync(temporaryPath, path);
}

function memoryPath(repo) {
  return join(memoryFolder(), `${repo.toLowerCase().replace('/', '__')}.json`);
}

function memoryFolder() {
  return process.env.TRIAGE_DIR || join(homedir(), '.agents', 'triage');
}

function readJson(path) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(`Cannot read ${path}: ${error.message}`, { cause: error });
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Not valid JSON: ${path}`);
  }
}

function printReport(summary, lists) {
  const head = JSON.stringify(summary, null, 2).replace(/\n\}$/, '');
  const parts = Object.entries(lists).map(([name, items]) => {
    const lines = items.map((item) => JSON.stringify(item));
    return `  "${name}": ${lines.length === 0 ? '[]' : `[\n${lines.join(',\n')}\n]`}`;
  });
  console.log(`${head},\n${parts.join(',\n')}\n}`);
}

function expectCount(args, minimum, maximum) {
  if (args.length < minimum || args.length > maximum) {
    throw new Error(`Wrong number of arguments: ${args.length}. Run with --help.`);
  }
}
