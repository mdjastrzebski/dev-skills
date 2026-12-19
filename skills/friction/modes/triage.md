# Friction triage

Turn open friction entries into fixes, issues, or drops. Change no file and post nothing before the user approves.

## 1. Load the entries

Run `show` with the filter that the user gives. With no filter, use `--here` inside a repo, else no filter. If there are no open entries, tell the user and stop.

```sh
node <skill-base-dir>/scripts/friction.mjs show [--here | --scope <skill|repo>] [--name <file-name>]
```

## 2. Check each entry

- Check entries marked `older version` or `logged before the last skill change` first. These entries are often stale, because the skill changed after the entry.
- Check that the problem still exists: read the file, or run the failing command once. Mark entries that are already fixed as `stale`.
- An entry that was `seen again` after a skill change has a problem that the change did not fix. Rank it high.
- Group entries that have the same cause.
- Rank by cost: repeated entries (`seen N×`) and blocked work first.

## 3. Propose an action for each entry

- `fix`: a small, clear change. For a `skill` entry, find the real path of the skill (resolve the symlink) and change the skill in its own repo.
- `issue`: too large to fix now. Draft a GitHub issue title and body.
- `drop`: stale, not worth the cost, or a duplicate.

Print one table: id, scope and name, summary, action, reason. Ask the user to approve, change, or skip each row.

## 4. Do the approved actions

- `fix`: make the change. Use the repo's branch and commit rules. Run the repo's checks.
- `issue`: create the issue only after the user approves the text.
- If an action fails, stop and tell the user. Do not mark the entry.

## 5. Mark the entries

```sh
node <skill-base-dir>/scripts/friction.mjs resolve --id <id> --status <done|dropped> --note "<commit, PR, issue URL, or reason>"
```

Mark `fix` and `issue` entries as `done`, and `drop` entries as `dropped`. Leave skipped entries open. Give the user the list of changed files, commits, and issue URLs.
