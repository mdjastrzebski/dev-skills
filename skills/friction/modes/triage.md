# Friction triage

Turn open friction entries into fixes, issues, or drops. Change no file and post nothing before the user approves.

## 1. Load the entries

Run `show` with the filter that the user gives. With no filter, use `--here` inside a repo, else no filter. If there are no open entries, tell the user and stop.

```sh
node <skill-base-dir>/scripts/friction.mjs show [--here | --scope <skill|repo>] [--name <file-name>]
```

## 2. Check each entry

- Check that the problem still exists: read the file, or run the failing command once. Start with `older version` entries: the skill changed since, so they are often fixed. Mark entries that are already fixed as `stale`.
- Group entries that have the same cause.
- Rank by cost. Put repeated entries (`seen N×`), `seen again` entries (a skill change did not fix them), and blocked work first.

## 3. Propose an action for each entry

- `fix`: a small, clear change. For a `skill` entry, find the real path of the skill (resolve the symlink) and change the skill in its own repo.
- `issue`: too large to fix now. Draft a GitHub issue title and body.
- `drop`: stale, not worth the cost, or a duplicate.

Print one table: id, scope and name, summary, action, reason. Ask the user to approve, change, or skip each row.

## 4. Do the approved actions

- `fix`: use the branch and commit rules of the repo that you change, and run its checks.
- `issue`: create the issue only after the user approves the text.
- If an action fails, stop and tell the user. Do not mark the entry.

## 5. Mark the entries

```sh
node <skill-base-dir>/scripts/friction.mjs resolve --id <id> --status <done|dropped> --note "<commit, PR, issue URL, or reason>"
```

Mark `fix` and `issue` entries as `done`, and `drop` entries as `dropped`. Leave skipped entries open. Give the user the list of changed files, commits, and issue URLs.
