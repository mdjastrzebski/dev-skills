# The plan

The user reads the plan to approve or change it, not to check your research. Show only what has an effect or needs a decision. Aim for about 25 lines for one swap, and 40 lines at most for a usual run.

```markdown
**2 PRs, 2 choices, 1 loss to approve.** I recommend both PRs.

**Choose for each priority swap: adopt, defer (ask again in the next run), or keep the current tool (record the reason)**

| Swap                | Pros               | Cons               | I recommend                                    |
| ------------------- | ------------------ | ------------------ | ---------------------------------------------- |
| `eslint` → `oxlint` | <short, 2 at most> | <short, 2 at most> | adopt: <reason>                                |
| `npm` → `pnpm`      | <short, 2 at most> | <short, 2 at most> | keep `npm`: <reason, and what would change it> |
| `npm` → `bun`       | <short, 2 at most> | <short, 2 at most> | no: <reason>                                   |

**PR 1: `eslint` → `oxlint`** → `main`. Trial: pass

- Reason: <the problem in this repo, or "your preference">. If you keep `eslint`: <what stays good or bad>
- Out `eslint` and <n> plugins, in `oxlint` with `@callstack/oxlint-preset/<preset>`, because <evidence that stricter checks help this repo>. <n> files change
- **Decision:** the preset gives <n> new reports after automatic fixes. Record them in a baseline and repair them later, or use the migrated rules (own trial: <result>, losses: <losses or "none">)? I recommend <choice>: <reason>
- **Decision:** keep the rule against comments (<n> reports)? I recommend yes: <reason>
- `eslint-rules/<rule>.js`: runs as a JS plugin (alpha). Detects the test defect
- **Loss to approve:** <custom rule> is not supported. <effect>
- Lost with no effect here: <items>

**PR 2: cleanup** → PR 1

- Remove unused `<package>`, and replace `<package>` (dev only) with `<package>`

**Not now**

- `<tool>` → `<tool>`: trial passed, but wait: <reason>
- `jest` → `vitest`: the tests run React Native code
- Also rejected: <names>

**Not proven:** <what no trial or check covers>

Approval covers the marked losses, the records of keep decisions, installs, commits, pushes, and draft PRs.
```

- **Priority swaps:** give one row for each [priority swap](swaps.md#priority-swaps) that applies, in the fixed order, with pros and cons for this repo. Ask the user to [adopt, defer, or keep](swaps.md#decisions), and do not count silence as a decision. If you recommend to keep, say where you would record it. Leave out a swap with a recorded decision that is still valid, and name it under **Not now** with the place of the record. Give a PR section only to a swap that you recommend or that the user asks for. If the user chooses another one, show its PR section and losses for approval before the build. For an assessment only, keep the table and do not ask.
- **Gain:** give a time only if speed is a reason for the swap and you measured it.
- **Losses:** each loss with an effect in this repo, and each lost custom rule, gets its own **Loss to approve** line. The user can approve it, reject the swap, or keep the old tool for the gap. For an assessment only, write **Loss** instead.
- **Linter swap:** name each local plugin, each third-party plugin, and the type-aware rules, with the trial result. Name the [config](swaps.md#eslint--oxlint) and the reason for it. With the preset, ask about the comment rule, and about the baseline if the PR does not repair all new reports. If the losses of the two configs are different, say which config each **Loss to approve** line is for. With the migrated rules, leave out both decisions, and offer the preset in one line.
- **Package manager:** show `pnpm` and `bun` with trade-offs for this repo, and your recommendation. The user picks one or neither.
- **CI triggers:** if the workflows run only for PRs into the default branch, CI cannot prove a stacked PR. Then propose one PR at a time: the next PR starts after the merge.
- **Breaking change:** if a PR can break package users, for example with a higher minimum Node version, say so. Give the version that the release tool would propose, if a dry run in the temporary copy can show it.
- **Not now:** give each swap that you tried, and up to three other popular swaps, one line each with repo evidence. Put the rest in one line.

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
- a package or check that you could not check or run, such as an operating system that only CI has
