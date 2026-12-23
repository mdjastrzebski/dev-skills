# The plan

The user reads the plan to approve or change it, not to check your research. Show only what has an effect or needs a decision. Aim for about 25 lines for one or two PRs, and add a few lines for each further PR.

```markdown
**2 PRs, 1 loss to approve.** I recommend both.

**PR 1: cleanup** → `main`

- Remove unused `<package>`, and replace `<package>` (dev only) with `<package>`

**PR 2: `eslint` → `oxlint`** → PR 1. Trial: pass

- Problem: <the problem in this repo>. If you keep `eslint`: <what stays good or bad>
- Out `eslint` and <n> plugins, in `oxlint`. <n> files change. Lint <before> → <after>
- `eslint-rules/<rule>.js`: runs as a JS plugin (alpha). Detects the test defect
- **Loss to approve:** <custom rule> is not supported. <effect>
- Lost with no effect here: <items>

**Not now**

- `jest` → `vitest`: the tests run React Native code
- Also rejected: <names>

**Not proven:** <what no trial or check covers>

Approval covers the marked losses, installs, commits, pushes, and draft PRs.
```

- **Gain:** give a time only if you measured it.
- **Losses:** each loss with an effect in this repo, and each lost custom rule, gets its own **Loss to approve** line. The user can approve it, reject the swap, or keep the old tool for the gap.
- **Linter swap:** name each local plugin, each third-party plugin, and the type-aware rules, with the trial result.
- **Package manager:** show `pnpm` and `bun` with trade-offs for this repo, and your recommendation. The user picks one or neither.
- **Not now:** give repo evidence for up to three popular swaps, one line each. Put the others in one line.
- **Last line:** if the delivery mode is not draft PRs, say which mode, why, and what the user must do. If you will make no commits, say so. For an assessment only, offer to build instead.

Always show, if it applies:

- a change to runtime dependencies, peer dependencies, or `engines` of a published package
- an alpha or beta tool or feature that the repo would depend on
- work for contributors, for example a new package manager to install
- a swap that is not on the list, with its evidence
- a package or check that you could not check or run
