# Friction retro

Log the friction of this session in one pass. Use your own context of this session. Do not start subagents. Do not ask the user to approve entries.

## 1. Read the rules

Read [log.md](log.md). Use its rules for what counts as friction and for the scope. Use its `log` command.

## 2. Check the open entries

```sh
node <skill-base-dir>/scripts/friction.mjs show --here
```

Outside a git repository, run `show` without `--here`. Note the open entries.

## 3. Find the friction

Go through this session. List problems in skills and in the repo. Look for retries, failed commands, workarounds, guesses, unclear skill steps, and flaky or slow tests.

Skip:

- problems that already have an open entry,
- problems that you fixed in the current change,
- your own mistakes, when the text was clear.

## 4. Log each problem

Run `log` from [log.md](log.md) once for each remaining problem. Put evidence from the session in `--evidence` when you have some.

## 5. Print the result

Print a short list:

- Logged: id, scope, and summary of each entry.
- Skipped: each problem and the reason.

If you found no friction, say so.
