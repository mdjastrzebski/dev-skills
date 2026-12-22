# The plan

The user reads the plan to approve or change it, not to check your research. Show what is unusual, needs a decision, or can surprise the user. Keep the evidence for the PR body.

## Format

Aim for 25 lines or less for one or two PRs. Add a few lines for each further PR.

```markdown
**1 PR, 9 updates, 2 held back.** I recommend all of it.

**PR 1: maintenance** → `main`

- `oxfmt` 0.72 → 0.84: can reformat files
- `typescript-eslint` 8.71 → 8.77: can add lint errors
- `release-it` 21.1 → 21.3: needs Node 22.22.2 or later
- Routine: `react` 19.3.1, `@types/react` 19.3.4, `eslint` 10.17.0, `tsdown` 0.23.11, `ts-jest` 29.4.15, `@types/node` 24.19.5

**Held back**

- `typescript` 7: `ts-jest` needs `<7`
- `@types/node` 26: `.nvmrc` has Node 24

**Also**

- Adds `docs/agents/deps-update.md`, linked from `CLAUDE.md`, with the two caps, and with React minors in their own PR
- Makes the branch `chore/react-19.3.1` obsolete. I leave it alone
- Not proven: a real release with the new `release-it`

Approval covers installs, commits, pushes, and the draft PR.
```

- **First line:** the number of PRs, updates, and held-back deps, and your recommendation.
- **One block for each PR,** in merge order, with its base. If it builds on another PR, say why in a few words. With more than one area, name the areas in the block, so that the user can remove one.
- **Named deps:** a dep gets its own line only if the user can see an effect or must decide something. Give the effect in 12 words or less. Put all other deps in one **Routine** line with only the target version. A risk that you checked and that does not apply here is routine.
- **Held back:** one line for each dep, with the reason. The end condition goes in the policy file.
- **Also:** one line for each other item that applies.
- **Last line:** what approval covers. Name each action that is not usual, for example a simulator start or an edit outside the PR.

## Always show, if it applies

- a structural group, and a warning for a large migration
- a change to `peerDependencies`, `engines`, or a published minimum version, with the old and new range
- a major update of a runtime dep of a published package
- a `resolutions` or `overrides` entry to change or remove, a cap to remove, or a release age exception
- an example app to regenerate, with the template and the files to restore
- a new policy file: its path, the index that links to it, and its choices in one line, not its content
- existing work to resume, or that this run makes obsolete
- a package that you could not check, and required CI or practice checks that will not run
- a delivery mode that is not draft PRs, and each step that the user must do

## Leave out

- facts with no effect: no docs site, no open PRs, no peer changes, CI passed on `main`
- the usual checks and the rules of this skill
- the release notes that you read, and why a risk does not apply

If the user asks for details, give them for that item only.
