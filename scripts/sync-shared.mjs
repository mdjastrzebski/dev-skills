#!/usr/bin/env node
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = `Usage: node scripts/sync-shared.mjs [--check] [--root <repo>]

Copies each shared script in scripts/shared/ to the skills that use it.
With --check, copies nothing and fails when a copy is missing or differs.`;

const SHARED = [
  {
    file: 'prepare-review.mjs',
    skills: ['review-own', 'review-pr'],
  },
  {
    file: 'collect-changes.mjs',
    skills: ['summarize-changes', 'verify-in-practice'],
  },
];

function main() {
  const { check, root } = parseArguments(process.argv.slice(2));
  const drifted = [];
  for (const { file, skills } of SHARED) {
    const source = join(root, 'scripts', 'shared', file);
    if (!existsSync(source)) {
      throw new Error(`Shared script is missing: ${source}`);
    }
    for (const skill of skills) {
      const copy = join(root, 'skills', skill, 'scripts', file);
      if (!existsSync(join(root, 'skills', skill, 'scripts'))) {
        throw new Error(`Skill scripts folder is missing: skills/${skill}/scripts`);
      }
      if (isSame(source, copy)) {
        continue;
      }
      if (check) {
        drifted.push(`skills/${skill}/scripts/${file}`);
        continue;
      }
      copyFileSync(source, copy);
      console.log(`copied scripts/shared/${file} -> skills/${skill}/scripts/${file}`);
    }
  }
  if (drifted.length > 0) {
    throw new Error(
      `Copies differ from scripts/shared/: ${drifted.join(', ')}; run node scripts/sync-shared.mjs`,
    );
  }
}

function parseArguments(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  let check = false;
  let root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--check') {
      check = true;
    } else if (arg === '--root' && args[index + 1] !== undefined) {
      root = resolve(args[index + 1]);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { check, root };
}

function isSame(source, copy) {
  return existsSync(copy) && readFileSync(source).equals(readFileSync(copy));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
