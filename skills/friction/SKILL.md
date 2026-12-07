---
name: friction
description: Use when you notice friction during any task, without being asked, to log it in one line and continue the task. Friction is a skill step that is unclear, wrong, or needs a workaround, or a repo problem such as a flaky or low-value test, broken tooling, stale docs, or a paper cut. Also use when the user says "/friction show" or "/friction triage", to print the friction log or to turn open entries into fixes or issues.
---

# Friction

Pick the mode from the user's words. With no mode, use `log`.

- `log`: go to step 1.
- `show`: go to step 4.
- `triage`: read [triage.md](triage.md) and follow it.

The script is `<skill-base-dir>/scripts/friction.mjs`. Run it from the repo you work in. The logs are in `~/.agents/friction/`.

## 1. Decide if it is friction

Log only problems that cost you time or that will cost the next agent time. Do not log:

- problems that you fixed in the current change,
- your own mistakes, when the skill or repo text was clear,
- style preferences.

## 2. Pick the scope

- `skill`: the problem is in a skill (its `SKILL.md`, a reference file, or a script). Give `--skill <name>`.
- `repo`: the problem is in the repo that you work in. Give `--skill <name>` too if a skill was running.

If both have a problem, log two entries.

## 3. Log it

```sh
node <skill-base-dir>/scripts/friction.mjs log --scope <skill|repo> [--skill <name>] \
  --category <category> --summary "<one line>" [--evidence "<command and short output>"]
```

- Categories: `bug`, `flaky-test`, `low-value-test`, `broken-tooling`, `unclear-docs`, `workaround`, `paper-cut`.
- Write the summary so that a reader without this session understands it. Name the file, test, or step.
- Put a failing command and its key output line in `--evidence`, when you have one.
- The script counts a repeated open entry instead of adding a new one.

Tell the user in one line what you logged, then continue the task. Do not stop the task to fix the friction.

## 4. Show the log

```sh
node <skill-base-dir>/scripts/friction.mjs show [--here | --scope <skill|repo>] [--name <file-name>] [--all]
```

- `--here`: only the current repo's log.
- `--all`: also show entries that are `done` or `dropped`.

Print the script output as it is.
