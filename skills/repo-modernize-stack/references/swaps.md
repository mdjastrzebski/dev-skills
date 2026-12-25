# Candidates

## Runtime of the users

The users of a package decide its runtime, not the tools that the repo uses for development.

- **Published package:** look at `engines`, the first line of each `bin` file, runtime APIs such as `Bun.*`, peer dependencies, and the docs. With no evidence, use Node. Bun as package manager or test runner is not evidence.
- **Private app:** use the runtime of production.
- **Mixed repo:** decide for each package. A CLI can run on Bun while the app code runs in Hermes.

Compare the result with the runtime and versions that run the tests in CI. Look at the package manager, script runner, and test runner separately: `bun run test` can start a runner on Node. Tests that never run on a supported runtime are a named problem.

## Swap list

These tools change monthly. Before you propose a swap, read its current guide for gaps, and check the maturity of each feature that the repo would depend on. The notes below give only what is easy to miss.

Do not replace a tool that is already a modern choice, for example Biome, unless it causes a problem in this repo.

### Priority swaps

If the repo uses the old tool, these swaps come first in the plan and in the PR stack, in this order:

1. [`prettier` → `oxfmt`](#prettier--oxfmt)
2. [`eslint` → `oxlint`](#eslint--oxlint)
3. [`yarn` or `npm` → `pnpm` or `bun`](#yarn-or-npm--pnpm-or-bun)

The user decides on each one, so give short pros and cons and your recommendation. Start from these points, and keep only those that apply to this repo:

- **`oxfmt`:** pros: faster, and one toolchain with `oxlint`. Cons: no external Prettier plugins, and one commit that can reformat many files.
- **`oxlint`:** pros: faster, and fewer packages. Cons: lost rules or plugins, or two linters if `eslint` stays for the gap.
- **`pnpm` or `bun`:** use the trade-offs in its section. Recommend `pnpm` by default, because scripts and tests stay on Node. Recommend `bun` if the repo already needs Bun.

Recommend to keep the current tool if a "do not use when" rule applies, or the cons are larger for this repo. A user limit or a recorded decision of the repo wins over the priority.

### Decisions

Users run this skill many times and modernize step by step. The user makes one decision for each priority swap:

- **Adopt:** migrate now in a draft PR. The user makes the final decision with the merge.
- **Defer:** not now. Record nothing, so the next run asks again.
- **Keep:** keep the current tool until the reason changes. Record the decision, so later runs do not repeat the evaluation and the question.

Record a keep decision where the repo already has its tool decisions, or else in its contributor or agent docs. Do not add a separate state file. Write one line with the tool, the reason, and what would change the decision, for example: "Keep ESLint, not Oxlint: `<plugin>` does not run in Oxlint. Reconsider when it does." If the user gives no reason, use the reason from the plan, and show the line before you write it.

In a later run, check only if the recorded reason is still true, for example in the current guide of the new tool. If it is, give the swap one line under **Not now**. If it changed, say what changed, and handle the swap as a normal priority swap. A decision without a reason stays until the user asks for the swap.

### `eslint` → `oxlint`

- **Config:** choose by the reason for the swap, because stricter rules are a separate change from a new tool:
  - **Stricter checks help this repo:** recommend [`@callstack/oxlint-preset`](#callstackoxlint-preset). Name the evidence, for example a user request, or mistakes in agent-written code that the current rules miss.
  - **Speed or fewer tools only, or no such evidence:** use the migrated rules. Offer the preset in one line of the plan as a later change.
- **Migration:** `npx @oxlint/migrate`, with `--type-aware` for type-aware rules. [Guide](https://oxc.rs/docs/guide/usage/linter/migrate-from-eslint.md). With the preset, use the migrated config to find the rules that the repo loses, and as the [other option](#callstackoxlint-preset) if there are many new reports.
- Do not trust the migrated config: the tool can drop rules, options, and overrides with no message. Compare the active rules with `--print-config`, and the linted files, before and after.
- The migration tool does not add local plugins of the repo. Add them to [`jsPlugins`](https://oxc.rs/docs/guide/usage/linter/js-plugins.md), and check the maturity of that feature. JS plugins get no type information, and some keep `eslint` installed.
- For a custom rule, also test each form of its disable comment.
- [Type-aware rules](https://oxc.rs/docs/guide/usage/linter/type-aware.md) need a separate backend package. The preset names the one that it uses.
- Check custom plugins, React Native plugins, and shared configs one by one.
- ESLint can stay for the gap. Show the cost: two linters.

#### `@callstack/oxlint-preset`

Strict presets for code that agents write: `node`, `react`, `react-native`, and `nitro-ui`. Read the [README](https://github.com/callstack/oxlint-preset#readme) for the setup, the requirements, and the known limits.

- **Do not use when:** the repo has a recorded decision for another shared config, or its Node or Oxlint version cannot meet the requirements of the preset.
- **Choose by what the code renders:** use `react`, `react-native`, or `nitro-ui` for each package that uses React, also a library with only hooks, because `node` has no React hook rules. If the HTML rules of `react` give false reports, turn those rules off. In a monorepo, decide for each package.
- **Rules that the repo loses:** compare the active rules of ESLint and the preset. Keep project-specific rules, such as `no-restricted-imports`. Show each other lost rule that has an effect as a loss: in the plan if the configs show it, or else in the PR.
- **New reports:** the preset is stricter than most ESLint configs. Before the automatic fixes, compare the rules with the [runtime of the users](#runtime-of-the-users): `prefer-object-has-own` and `unicorn/prefer-string-replace-all` add `Object.hasOwn` and `replaceAll`, which can fail in an older runtime although CI passes. Turn off each rule that needs a newer runtime, and name it in the PR. Then run `oxlint --fix` and the checks, look for new runtime APIs in the diff, and count the reports that remain. If there are only a few, repair them in the PR. If there are many, the user [decides in the PR](evaluate.md#linter-decisions) between:
  - **Preset with a baseline:** `oxlint --suppress-all` records the reports, and lint then fails when a file gets more reports of a rule. Lint also fails after a repair, until `oxlint --prune-suppressions` updates the baseline. Show that command as work for contributors in the plan and in the PR, and add it to the contributor docs in the PR. The team accepts the work to repair the old reports later. The command is not documented as stable, so say so in the PR. The baseline cannot hold type errors or unused disable comments, so repair them. Exclude `oxlint-suppressions.json` from the formatter.
  - **Migrated rules:** no baseline and no later repairs, but also no stricter checks. [Evaluate](evaluate.md#linter-decisions) the migrated config separately before you offer this option, because the evaluation of the preset does not prove it. Give its own failures and losses in the PR. If the evaluation fails and the fix is not known, do not offer this option.
- **Comment rule:** `no-excuses/no-comments` reports most comments, and some maintainers do not want it. Give its number of reports, and ask in the PR whether to keep it. Recommend it, because agents use comments to excuse unclear code. If the user does not want it, set it to `off`.
- With npm, `eslint` stays in the tree as a peer dependency of plugins in the preset. The preset does not run it.

### `prettier` → `oxfmt`

- **Do not use when:** the repo needs a Prettier plugin that oxfmt does not have built in.
- **Migration:** `oxfmt --migrate=prettier`. [Guide](https://oxc.rs/docs/guide/usage/formatter/migrate-from-prettier.md).
- `eslint-plugin-prettier` ties the formatter to the linter. Remove it in the `oxfmt` PR, because that PR comes before the linter swap.

### `tsup` → `tsdown`

- **Do not use when:** the build needs an esbuild plugin with no replacement, or a build environment has an older Node version than `tsdown` needs.
- **Migration:** `npx tsdown-migrate --yes --no-install`, then install. [Guide](https://tsdown.dev/guide/migrate-from-tsup.md).
- The tool installs an old `tsdown` that warns about `tsup` options. Newer versions ignore these options with no message. Fix every warning first, and only then update `tsdown`.
- Output file names can change (`fixedExtension: false` keeps `.js`), and so can the syntax level (`target`). The checks of the repo can miss both, so do the [package check](evaluate.md#package-check).

### `jest` → `vitest` or `bun test`

- **Never for tests that run React Native code. Jest stays the preferred runner there.** In a monorepo, decide for each package.
- **Not `bun test` when:** the package must run its tests on Node.
- **Migration:** the guide of [Vitest](https://vitest.dev/guide/migration/jest.md) or [Bun](https://bun.com/docs/guides/test/migrate-from-jest.md).

### `bun test` → `vitest`

- **Use when:** the package supports Node, but its tests run only on Bun.
- **Do not use when:** the users run the package only on Bun, or the tests run React Native or Nitro UI code.
- If the package supports Node and Bun, run the same test files with Vitest on Node and with `bun test` on Bun. Prove it in the PR.
- If the package supports more than one test runner for its users, keep the tests for each one.

### `yarn` or `npm` → `pnpm` or `bun`

- **Do not use when:** a release or native build step cannot work with the new manager.
- **Migration:** [`pnpm import`](https://pnpm.io/cli/import), or [`bun pm migrate`](https://bun.com/docs/pm/cli/pm.md). A plain install can change versions. Compare the resolved versions before and after.
- **Trade-offs:** `pnpm` keeps scripts and tests on Node, and its strict `node_modules` shows undeclared dependencies. `bun` is one tool for install and scripts, but contributors and CI need one more runtime.
- **Check:** nested projects with their own lockfile; patches, `resolutions`, and `overrides`; CI caches; release scripts; React Native autolinking and Metro; blocked install scripts of dependencies.
- Carry over the minimum release age, because it is a security setting. The units differ.

### `npm run` → `node --run`

- **Use when:** scripts call other scripts so often that you can measure the startup time, or the repo wants scripts that do not depend on the package manager.
- **Do not use when:** contributors or CI use Node older than 22.3, the repo uses Yarn Plug'n'Play (`node --run` finds tools only in `node_modules/.bin`), or the repo uses `bun run` with no named problem.
- **Keep the package manager for:**
  - test, build, and release calls in CI, and calls before `&&`. `node --run` can return 0 when a signal kills the script, for example when a test runs out of memory, so a crash looks like a pass.
  - install scripts of a published package, such as `postinstall`, unless its `engines` starts at Node 22.3 or later. They run on the Node version of the user.
- **Check:** [`node --run`](https://nodejs.org/api/cli.html#--run) does not run `pre*` and `post*` scripts, does not set `npm_*` variables, ignores shell settings such as `script-shell`, has no workspace filters, and needs `--` before arguments. Search the scripts, configs, and CI files for each one.
- It runs one script, so it does not replace `npm-run-all` or `concurrently`.
- If speed is the reason, give the swap its own PR, and measure the gain there. Otherwise put it in the package manager PR, or in the cleanup PR if there is none. The package manager still runs lifecycle scripts such as `prepare`.

## `isolatedDeclarations`

This TypeScript option makes each export have a written type. The reason is an explicit public API: an edit inside a function cannot change a published type without a visible diff. Give speed as a reason only if you measured it.

- **Use when:** the package is published, and its build tool supports the option, for example `tsdown`.
- **Do not use when:** the public types come from inference that is hard to write by hand, for example from a schema library.
- **Cost:** count the errors of `tsc --noEmit --declaration --isolatedDeclarations` in published source as the first step of the PR, and stop if the number is too high to repair. Give the number in the PR.
- Use its own PR, after a bundler swap. Compare the public types before and after.

## Package replacements

A script match is a candidate. A match that is also in the swap list, such as `tsup`, is a tool swap. Read its `guide` page and each use in the code. `npx @e18e/cli migrate <package>` has codemods for some packages.

- **Native API:** compare the minimum engines in the script output with the `engines` range that the package supports, not with the local Node version. With no `engines`, use the oldest version in the CI matrix, or else in `.nvmrc`. If the repo runs the code with Bun, check Bun too.
- **React Native code:** the data has no entry for Hermes. Reject a native API for code that runs in an app, also an example or test app, unless a source or a test proves Hermes support. Node-only code in the same repo, such as a CLI, needs only the Node check.
- **Still in the tree:** a direct dependency that another package also installs gives little gain. Check with the package manager (`why`), and say so.
- **Docs sites and example apps:** include one only in a swap that covers the whole repo, and name each match that you leave out.

## Unused and abandoned packages

- **Unused:** run `knip` without adding it to the repo (for example `npx knip`). If the repo has no `node_modules`, search the code instead, because the plan permits no install. `knip` gives false results without configuration, so search the configs, scripts, and CI files for each one. The cleanup PR gives the proof.
- **Abandoned:** a package is a candidate if it is deprecated, or has no release for years and a sign of trouble, for example an archived repo or a break with the current stack. Age alone is not a reason, because a small package can be finished.
