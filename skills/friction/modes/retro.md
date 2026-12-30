# Friction retro

Log the friction of this session in one pass. Use your own context of this session. Do not start subagents. Do not ask the user to approve entries.

## 1. Check the open entries

```sh
node <skill-base-dir>/scripts/friction.mjs show --here
```

Outside a git repository, run `show` without `--here`.

## 2. Find the friction

List the problems of this session in skills and in the repo. Look for retries, failed commands, workarounds, guesses, unclear skill steps, and flaky or slow tests. Use the rules in [log.md](log.md) for what counts as friction and for the scope.

Skip problems that already have an open entry.

## 3. Log each problem

Run the `log` command from [log.md](log.md) once for each remaining problem.

## 4. Print the result

Print a short list:

- Logged: id, scope, and summary of each entry.
- Skipped: each problem and the reason.

If you found no friction, say so.
