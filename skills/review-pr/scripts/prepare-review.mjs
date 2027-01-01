#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

try {
  console.log(JSON.stringify(prepare(process.argv.slice(2))));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

function prepare(args) {
  const [remote, baseRef, headRef] = args;
  if (args.length !== 3 || !remote || remote.startsWith('-')) {
    throw new Error('Usage: node prepare-review.mjs <remote|.> <base-ref> <head-ref>');
  }
  if (remote !== '.' && !git('remote').split('\n').includes(remote)) {
    throw new Error(`Unknown remote: ${remote}`);
  }
  for (const ref of [baseRef, headRef]) {
    if (!ref.startsWith('refs/')) throw new Error(`Expected a full ref: ${ref}`);
    git('check-ref-format', ref);
  }

  const [base, head] = resolveRefs(remote, baseRef, headRef);
  const start = git('merge-base', base, head);
  const range = `${start}..${head}`;
  if (
    git('rev-parse', 'HEAD') === head &&
    !git('status', '--porcelain', '--untracked-files=all', '--ignore-submodules=none')
  ) {
    return { path: git('rev-parse', '--show-toplevel'), temporary: false, range };
  }

  const path = mkdtempSync(join(tmpdir(), 'review-'));
  try {
    git('worktree', 'add', '--detach', path, head);
  } catch (error) {
    try {
      rmdirSync(path);
    } catch (cleanup) {
      if (cleanup.code !== 'ENOENT')
        throw new Error(`${error.message}\n${cleanup.message}`, { cause: cleanup });
    }
    throw error;
  }
  return { path, temporary: true, range };
}

function resolveRefs(remote, baseRef, headRef) {
  if (remote !== '.') return fetchRefs(remote, [baseRef, headRef]);

  const head = git('show-ref', '--verify', '--hash', headRef);
  const localBase = git('show-ref', '--verify', '--hash', baseRef);
  const [upstream, ref] = git(
    'for-each-ref',
    '--format=%(upstream:remotename)%00%(upstream:remoteref)',
    baseRef,
  ).split('\0');
  if (!upstream || upstream === '.') return [localBase, head];
  const [base] = fetchRefs(upstream, [ref]);
  return [base, head];
}

function fetchRefs(remote, refs) {
  const prefix = 'refs/review/' + randomUUID();
  const targets = refs.map((_, index) => prefix + '/' + index);
  try {
    git(
      'fetch',
      '--atomic',
      '--no-tags',
      '--no-write-fetch-head',
      '--refmap=',
      '--',
      remote,
      ...refs.map((ref, index) => `${ref}:${targets[index]}`),
    );
    return git('rev-parse', ...targets).split('\n');
  } finally {
    execFileSync('git', ['update-ref', '--stdin'], {
      input: targets.map((ref) => `delete ${ref}\n`).join(''),
      stdio: 'pipe',
    });
  }
}

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
}
