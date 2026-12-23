# Policy file `deps-update.md`

The policy file of the target repo holds the choices that the next run needs.

- Use an existing `deps-update.md` in any docs folder.
- If there is none, propose one in the existing agent or contributor docs folder, for example `contributing/` or `docs/agent/`. Give its path and choices in one line of the [plan](plan.md), and add the file once in the first approved change. Coordinate edits across stacks to avoid conflicting copies.
- If there is no contributor or agent docs folder, propose `contributing/deps-update.md`. Never put the file in a folder that is published as a docs site, because it is for maintainers.
- If the repo lists its docs in an index, for example `AGENTS.md`, `CLAUDE.md`, or a docs README, link the policy file there in the same change, in the style of the other entries. Do the same for an existing policy file that the index does not list. Name the index file in the plan. With no index, add no link.
- If the repo already documents a part (for example, `contributing/example-apps.md`), link to that page and do not copy it.
- Change the file in the PR that changes the fact, for example a removed cap.

## Format

Leave out a section that has no entries.

```markdown
# Dependency updates

## Structural groups

| Group        | Packages                                   | Risk | Notes                  |
| ------------ | ------------------------------------------ | ---- | ---------------------- |
| React Native | `react`, `react-native`, `@react-native/*` | high | Read the upgrade notes |

## Maintenance

Default delivery is draft PRs.

| Group        | Separate PR from | Additional checks       |
| ------------ | ---------------- | ----------------------- |
| React Native | minor            | Run the native test app |
| TypeScript   | major            | Check the public types  |

## Caps

| Package  | Cap  | Reason                                        | End condition         |
| -------- | ---- | --------------------------------------------- | --------------------- |
| `redent` | `^3` | Version 4 is ESM-only, and the package is CJS | The package ships ESM |

## Example apps

| App              | Regenerate when | Regeneration recipe   | Files to restore               |
| ---------------- | --------------- | --------------------- | ------------------------------ |
| `examples/basic` | SDK changes     | Expo default template | `__tests__/`, `jest.config.js` |

## Areas

| Area         | Paths        | Update by default |
| ------------ | ------------ | ----------------- |
| example apps | `examples/*` | yes               |
```

- Set delivery to draft PRs, local commits or working tree. Repo restrictions take precedence.
- **Separate PR from** is the smallest update that gets its own PR: `patch`, `minor`, `major`, or `never`. The largest update in the group decides. The default is `minor` for structural groups and `never` for regular deps. The value changes only the placement, not the target version: use a cap to hold a version back.
- Each cap has a reason and an end condition. Without an end condition, no later run can remove the cap.
- **Risk** orders migrations with no dependency on each other.
