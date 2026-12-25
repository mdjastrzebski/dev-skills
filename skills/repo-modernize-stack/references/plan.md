# The plan

The plan comes from reading only. The user reads it to choose which swaps to evaluate in draft PRs, not to check your research. Show only what has an effect or needs a decision. Aim for about 25 lines for one swap, and 40 lines at most for a usual run.

```markdown
**2 PRs, 2 choices, 1 loss to approve.** I recommend both PRs.

**Choose for each priority swap: adopt, defer (ask again in the next run), or keep the current tool (record the reason)**

| Swap                | Pros               | Cons               | I recommend                                    |
| ------------------- | ------------------ | ------------------ | ---------------------------------------------- |
| `eslint` → `oxlint` | <short, 2 at most> | <short, 2 at most> | adopt: <reason>                                |
| `npm` → `pnpm`      | <short, 2 at most> | <short, 2 at most> | keep `npm`: <reason, and what would change it> |
| `npm` → `bun`       | <short, 2 at most> | <short, 2 at most> | no: <reason>                                   |

**PR 1: `eslint` → `oxlint`** → `main`

- Reason: <the problem in this repo, or "your preference">. If you keep `eslint`: <what stays good or bad>
- Out `eslint` and <n> plugins, in `oxlint` with `@callstack/oxlint-preset/<preset>`, because <evidence that stricter checks help this repo>
- `eslint-rules/<rule>.js`: must run as a JS plugin (alpha)
- To find out in the PR: <does the custom rule detect a defect?>
- **To decide in the PR, with counts:** record many new reports in a baseline, or use the migrated rules? Keep the rule against comments? The PR starts with a baseline, if necessary, and with the comment rule
- **Loss to approve:** <custom rule> is not supported. <effect>
- Lost with no effect here: <items>

**PR 2: cleanup** → PR 1

- Remove unused `<package>`, and replace `<package>` (dev only) with `<package>`

**Not now**

- `<tool>` → `<tool>`: wait: <reason>
- `jest` → `vitest`: the tests run React Native code
- Also rejected: <names>

No swap has been run yet. The draft PRs show if they work, and you can close each one.

Approval covers the marked losses, a lint baseline in the draft PR, the records of keep decisions, installs, commits, pushes, and draft PRs.
```

- **Priority swaps:** give one row for each [priority swap](swaps.md#priority-swaps) that applies, in the fixed order, with pros and cons for this repo. Ask the user to [adopt, defer, or keep](swaps.md#decisions), and do not count silence as a decision. If you recommend to keep, say where you would record it. Leave out a swap with a recorded decision that is still valid, and name it under **Not now** with the place of the record. Give a PR section only to a swap that you recommend or that the user asks for. If the user chooses another one, show its PR section and losses for approval before the build. For an assessment only, keep the table and do not ask.
- **Gain:** do not give a time in the plan. If speed is a reason for the swap, the PR measures it.
- **To find out in the PR:** give each open question that can change the decision to merge.
- **Losses:** give the losses that the docs and configs show. A new loss that the evaluation finds goes in the PR and in the report. Each known loss with an effect in this repo, and each lost custom rule, gets its own **Loss to approve** line. The user can approve it, reject the swap, or keep the old tool for the gap. For an assessment only, write **Loss** instead.
- **Linter swap:** name each local plugin, each third-party plugin, and the type-aware rules, with its support in the docs. Name the [config](swaps.md#eslint--oxlint) and the reason for it. With the preset, name the two [linter decisions](evaluate.md#linter-decisions) that the PR will show with counts, and say that a baseline needs `oxlint --prune-suppressions` after each repair. If the user already has an answer, use it. With the migrated rules, leave out both decisions, and offer the preset in one line.
- **Package manager:** show `pnpm` and `bun` with trade-offs for this repo, and your recommendation. The user picks one or neither.
- **CI triggers:** if the workflows run only for PRs into the default branch, CI cannot prove a stacked PR. Then propose one PR at a time: the next PR starts after the merge.
- **Breaking change:** if a PR can break package users, for example with a higher minimum Node version, say so.
- **Not now:** give up to three popular swaps, one line each with repo evidence. Put the rest in one line.

End with the line for the mode:

- **Draft PRs:** as in the example. If the user asks for ready PRs, name them here.
- **Local commits:** say why, and give the branch names. Approval covers installs and local commits, and the user pushes.
- **Working tree:** say why, and that you create no branch and no commit. Approval covers installs and file edits, and the user saves each change before the next one.
- **Assessment only:** offer to build, and do not ask for approval.

Always show, if it applies:

- a change to runtime dependencies, peer dependencies, or `engines` of a published package
- a newer Node version that the new tool needs
- a tool before 1.0, or an alpha or beta feature, that the repo would depend on
- work for contributors, for example a new package manager to install
- a swap that is not on the list, with its evidence
- a package that you could not check
