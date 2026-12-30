---
name: prepare-worktree
description: Use when the user asks for a worktree or parallel work on a branch (existing or new). Gives the path of a ready git worktree.
---

If the user did not give a branch name, ask for it. Then run this command from inside the repo, and show the output unchanged:

```sh
node <skill-base-dir>/scripts/prepare-worktree.mjs <branch> [--base <ref>]
```

`--base` applies only to a new branch. The default is the latest `origin/<default-branch>`.

If the mode is `main-checkout`, do not start work. Show the note and ask the user what to do.
