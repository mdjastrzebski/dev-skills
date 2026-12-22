# Update rules

## Versions

- The target is the **newest stable** version. Usually the registry tags it as `latest`. When the script gives `latestIsPrerelease` for a package, pick the newest stable version from `npm view <name> versions time --json`.
- Never move a dep down. Move a dep on a prerelease only to a newer version. The script marks a dep above `latest` as `ahead`: leave it.
- **Current version.** The script compares the lowest version of each declared range, not the installed version. For a `||` range, it takes the lower bound of the highest alternative. Check the lockfile when the difference matters for the plan.
- **Minimum release age.** Obey the settings in `releaseAge` and their exceptions. If `latest` is too young, take the newest stable version that is old enough (`npm view <name> time --json` gives the dates). `releaseAge` shows only repo files: a package manager can also have a default or a user setting. If an install refuses a version because of its age, take an older version, with no question. Propose an exception only in the plan.
- **Capped deps** do not move past their cap.
- Keep coupled packages together. Find constraints in target peer ranges, workspace links, overrides and framework compatibility tables. Choose the newest mutually supported set, even when individual latest versions differ.
- **Structural deps** are the deps that the project is built on, for example `react-native` for a React Native library. The policy file lists them. With no policy file, propose them.
- **Regular deps** are all other deps.
- Apply the [published package rules](#published-packages) to every public workspace.
- **`resolutions` and `overrides`** silently hold back versions. Update each one, or propose to remove it when it is no longer necessary.
- Keep the range style of the repo (`^`, `~`, exact). Update lockfiles with the package manager that owns them, not by hand. A manifest with no lockfile gets only new ranges.

## Published packages

- Update development and test versions separately from the minimum versions users need. Keep supported `dependencies` and `peerDependencies` ranges when the library still works at the minimum. Refresh compatible lockfile resolutions.
- Test the current minimum and the target in separate installs. Check public types and runtime behavior. If the minimum cannot be tested, report the gap and keep the floor pending a decision.
- Propose a higher floor only with a reason, such as a required API or a dropped support target. Show the old and new ranges and affected users. Get explicit approval for higher floors and all peer or engine changes before applying them.
- Mark major runtime updates in the plan and PR. Check whether a new range or override excludes supported versions.

## Version risk

- Compare the resolved version with the proposed target. Flag major changes, minor changes within `0.x` and patch changes within `0.0.x` as potentially breaking. Use the declared minimum if no resolution exists and say so.
- Review release notes and migration guides for flagged updates before placement. Check affected APIs, configuration, tooling and peer support. Show the risk and evidence in the plan. Flag published runtime changes in the PR as well.
- Use maintenance when the evidence and checks support it. Default to separate review for React Native minor upgrades because they can change native tooling and templates. Explain any exception.

## Stack boundaries

1. Map each manifest to its effective lockfile. Resolve collector warnings about nested or multiple lockfiles against workspace settings and CI installs.
2. Plan one stack per lockfile. Keep standalone manifests without a lockfile with their owning area. Leave independent areas on the original base.
3. Identify shared files, local packages and version requirements across stacks. Order dependent work after its prerequisite. Combine changes that must land together in one PR and validate every affected install.
4. If the user omits a required area, defer the dependent group and explain why.

## The plan

Apply [policy thresholds](policy.md) after selecting compatible targets. Show deferred groups and any requested exceptions. Make one plan for each area that exists. Give the paths and the number of outdated deps of each area:

- main project (root and published packages)
- docs and website
- example apps
- other areas, for example codemods and benchmark apps

Each plan shows:

- the regular deps
- the structural groups with from → to versions, and a warning for each large migration
- the caps with their reasons, and the caps to remove
- published floor decisions, peer and engine changes
- the `resolutions` and `overrides` to update or remove
- the release age exceptions that you propose
- which PR takes each dep
- for example apps: refresh or regeneration, the reason, and any template and files to restore

Also show:

- each stack, its lockfile, shared groups and prerequisites
- the proposed policy file, if there is none
- the base of each PR and [CI coverage](stack.md#ci) for that base
- delivery mode, branch and commit permissions, and any human steps

**Check each cap on each run.** Propose to remove a cap when its end condition is met. Typical causes of a cap:

- the dep became ESM-only, but the package ships CJS
- the supported Node range (`@types/node` follows that range)
- a peer range of another dep

`esmOnlyHint` comes from package metadata. Check the package before you add a cap because of it.

### Maintenance PR

Combine compatible updates from all selected areas of the stack in one PR. Include structural groups, docs and examples when they need at most small mechanical fixes. For example, Jest and React Native patches can ship together. Skip an empty PR.

1. Apply one coupled group at a time. Install and run focused checks before adding another group.
2. Fix small mechanical issues in place. If a group needs substantial work, remove only that group's edits, regenerate the lockfile with its owner and recheck the remaining changes.
3. Move the group and its dependents to a migration PR if the approved plan covers the work. Otherwise hold them for the end question. Record the failure and revised placement.
4. Validate the combined PR before stacking. If a later check reveals an interaction, isolate the responsible groups and repeat the decision.

## Migration PRs

Give each group that needs substantial code, configuration or native changes, or independent review, a separate PR. Move updates that require the migration into the same PR, for example matching versions of Jest and babel-jest.

Start from the passing maintenance PR, or the stack base if there is none. Order migrations by prerequisites first, then by increasing risk. Build each on the previous passing PR. Explain each split in the plan.

## Docs site

The engine, theme, and plugins are one coupled group. Move the engine only to a version that the theme and plugins support. If they lag, add a cap with an end condition.

## Structural groups

Review release notes and migration guides for each structural or coupled group. List changes that affect this repo. Apply required migrations and check the whole group together.

## Example apps

Refresh dependencies in place within the current SDK for routine updates. Regenerate only when the target SDK, template migration or repo guide requires a fresh project. Use the template for the approved target. Treat substantial template changes as a migration.

- Follow the repo's guide, if there is one.
- The template sets the versions of the packages that it contains, not npm `latest`. For example, a template can use an older React Native than `latest`.
- Generate the app in a temp folder and compare before you replace files. Restore custom files, identifiers, assets, scripts and workspace links. Compare the result with the original app before validation.
- An app with custom native code gets the template changes in place, because regeneration can delete that code.
- Update native files that the update or the template requires, for example `Podfile.lock`.

## Fixes for held-back deps

Each dep that the user picked for a fix goes on top of the last passing PR. Make the full fix, not only the small and mechanical part.
