#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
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

  const refs = new Map();
  for (const line of git('ls-remote', '--refs', remote, baseRef, headRef).split('\n')) {
    const [sha, ref] = line.split('\t');
    refs.set(ref, sha);
  }
  for (const ref of [baseRef, headRef]) {
    if (!refs.has(ref)) throw new Error(`Missing ${ref} on ${remote}`);
  }
  const base = refs.get(baseRef);
  const head = refs.get(headRef);
  if (remote !== '.') {
    git('fetch', '--no-tags', '--no-write-fetch-head', '--refmap=', remote, baseRef, headRef);
  }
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

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe' }).trim();
}
