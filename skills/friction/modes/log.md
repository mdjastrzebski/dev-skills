# Friction log

Log one friction entry in one line, then continue the task.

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
node <skill-base-dir>/scripts/friction.mjs log --scope <skill|repo> [--skill <name>] [--skill-dir <path>] \
  --category <category> --summary "<one line>" [--evidence "<command and short output>"]
```

- Give `--skill-dir` with the base folder of the skill named in `--skill`, when you know it. Do not use the base folder of the friction skill. The script records the skill version from that folder, and fails if the folder is for another skill. Without the option, it searches the usual skill folders.
- Categories: `bug`, `flaky-test`, `low-value-test`, `broken-tooling`, `unclear-docs`, `workaround`, `paper-cut`.
- Write the summary so that a reader without this session understands it. Name the file, test, or step.
- Put a failing command and its key output line in `--evidence`, when you have one.
- The script counts a repeated open entry instead of adding a new one. It keeps the `--evidence` of each repeat.

Tell the user in one line what you logged, then continue the task. Do not stop the task to fix the friction.
