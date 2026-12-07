# Friction show

Print the friction log.

## 1. Show the log

```sh
node <skill-base-dir>/scripts/friction.mjs show [--here | --scope <skill|repo>] [--name <file-name>] [--all]
```

- `--here`: the current repo's log, and the skill entries that were logged in the current repo.
- `--all`: also show entries that are `done` or `dropped`.

Print the script output as it is.
