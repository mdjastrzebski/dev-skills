# Policy file `deps-update.md`

The policy file of the target repo holds the choices that the next run needs.

- Use an existing `deps-update.md` in any docs folder.
- If there is none, propose one in the existing agent or contributor docs folder, for example `contributing/` or `docs/agent/`. Show its content in the plan, and add the file in the first PR.
- If there is no contributor or agent docs folder, propose `contributing/deps-update.md`. Never put the file in a folder that is published as a docs site, because it is for maintainers.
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

- Each cap has a reason and an end condition. Without an end condition, no later run can remove the cap.
- **Risk** orders migrations with no dependency on each other.
