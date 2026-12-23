# The plan

The user reads the plan to approve or change it, not to check your research. Show only what has an effect or needs a decision. Put routine items in one line. Aim for about 25 lines for one or two PRs, and add a few lines for each further PR.

## Format

```markdown
**2 PRs, 1 loss to approve.** I recommend both.

**PR 1: cleanup** → `main`

- Remove unused `<package>`, and replace `<package>` (dev only) with `<package>`

**PR 2: `eslint` → `oxlint`** → PR 1. Trial: pass

- Problem: <the problem in this repo>. Keep instead: <what stays good or bad>
- Out `eslint` and <n> plugins, in `oxlint`. <n> files change. Lint <before> → <after> (median of 3)
- `eslint-rules/<rule>.js`: runs as a JS plugin (alpha). Detects the test defect
- **Loss to approve:** <custom rule> is not supported. <effect>
- Lost with no effect here: <items>

**Not now**

- `jest` → `vitest`: the tests run React Native code
- Also rejected: <names>

**Not proven:** <what no trial or check covers>

Approval covers the marked losses, installs, commits, pushes, and draft PRs.
```

## Rules

- **First line:** the number of PRs, the number of losses to approve, and your recommendation.
- **Each swap:** the problem that it solves, how it compares with keeping the current tool, the packages out and in, the gain, and the size of the change. Give a time gain only if you measured it.
- **Losses:** each loss with an effect in this repo gets its own line, marked **Loss to approve**. A lost custom rule always gets its own line. Put losses with no effect in one line. The user can approve the swap, reject it, or keep the old tool for the gap.
- **Linter swap:** name each local plugin, each third-party plugin, and the type-aware rules, each with its trial result.
- **Package manager:** show `pnpm` and `bun` with trade-offs for this repo, and give your recommendation.
- **Not on the list:** mark each swap that you found yourself, and give its evidence.
- **Not now:** give one line with repo evidence for up to three popular swaps that you reject. Put the other rejected candidates in one line.
- **Last line:** what approval covers. If the delivery mode is not draft PRs, say which mode and why, and each step that the user must do. If you will make no commits, say so.

## Always show, if it applies

- a change to runtime dependencies, peer dependencies, or `engines` of a published package
- an alpha or beta tool or feature that the repo would depend on
- work that contributors must do, for example install a new package manager
- a package that you could not check, and a check that you could not run

For an assessment only, keep the same format, but replace the last line with an offer to build.
