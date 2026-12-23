# Candidates

## Swap list

These tools change monthly. Before you propose a swap, read the current guide and check the maturity of the tool and of each feature that the repo would depend on. Each gap below is a thing to check, not a fact about the current release.

Do not propose to replace a tool that is already a modern choice, for example Biome with oxlint, only because it is not on the list. Propose it only when it causes a problem in this repo.

### `eslint` → `oxlint`

- **Use when:** lint time or the number of lint packages is a real cost, and the rules that matter run in oxlint.
- **Do not use when:** the repo depends on a rule or plugin that oxlint cannot run, and the user does not accept that loss.
- **Migration:** `npx @oxlint/migrate` (`--type-aware` for type-aware rules). It reads flat configs only, so convert a legacy config first. [Guide](https://oxc.rs/docs/guide/usage/linter/migrate-from-eslint.md).
- **Typical gaps:**
  - Some rules are not ported.
  - [JS plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins.md) run other ESLint plugins. They were alpha when this list was written. They do not support custom parsers, other file formats, or custom rules that need types.
  - The migration tool does not add local plugins of the repo. Add them to `jsPlugins`.
  - [Type-aware rules](https://oxc.rs/docs/guide/usage/linter/type-aware.md) need a separate backend package, and not all rules exist.
  - Check custom plugins and React Native plugins and shared configs one by one.
- A partial swap, with ESLint kept for the gap, is an option. Show its cost: two linters.

### `prettier` → `oxfmt`

- **Use when:** format time or the number of packages is a real cost, or the repo already uses other Oxc tools.
- **Do not use when:** the repo needs a Prettier plugin that oxfmt does not have built in.
- **Migration:** `oxfmt --migrate=prettier`. [Guide](https://oxc.rs/docs/guide/usage/formatter/migrate-from-prettier.md).
- **Typical gaps:**
  - Prettier plugins are not supported, except those that are built in.
  - The default `printWidth` is 100, and Prettier uses 80. Check the migrated value.
  - Some config formats and options are not converted, and nested configs are not found. Read the warnings of the tool.
  - Some output differs. Read the reformatted diff.
  - `eslint-plugin-prettier` ties the formatter to the linter.

### `tsup` → `tsdown`

- **Use when:** the repo builds with `tsup`.
- **Do not use when:** the build needs an esbuild plugin or option with no replacement, or `tsdown` needs a newer Node version than the build environments have.
- **Migration:** `npx tsdown-migrate --yes --no-install`, then install with the package manager of the repo. [Guide](https://tsdown.dev/guide/migrate-from-tsup.md).
- **Typical gaps:**
  - Defaults differ, for example `format`, `clean`, `dts`, and `target`.
  - Old `tsup` option names can be ignored without an error. Follow the upgrade steps of the guide, and fix each deprecation warning.
  - esbuild plugins and some options do not work.
  - Output file names and types can change. Compare the packed files.

### `jest` → `vitest` or `bun test`

**Never for tests that run React Native code. Jest stays the preferred runner there.** In a monorepo, decide for each package.

- **Use when:** the tests run only Node or web code, and Jest or its transforms cause a real problem.
- **Do not use when:** the tests use a React Native preset. For `bun test`, also when the package must run its tests on Node.
- **Migration:** follow the guide of [Vitest](https://vitest.dev/guide/migration/jest.md) or [Bun](https://bun.com/docs/guides/test/migrate-from-jest.md). Check for a current codemod.
- **Typical gaps:**
  - Vitest: no globals by default, different `mockReset`, module factories, `__mocks__` loading and hook order, no `done` callback, changed snapshots, and test names joined with `>`.
  - Bun: not all matchers and Jest settings exist, and tests run on the Bun runtime.

### `yarn` or `npm` → `pnpm` or `bun`

Show both, with their trade-offs for this repo. The user picks one or neither.

- **Use when:** the current manager causes a real problem, or the user prefers one tool in all repos (call it a preference).
- **Do not use when:** the repo docs record the choice, or a release or native build step cannot work with the new manager.
- **Migration:** [`pnpm import`](https://pnpm.io/cli/import), or `bun install`, which converts the old lockfile. [Guide](https://bun.com/docs/pm/cli/install.md). Compare the resolved versions before and after.
- **Trade-offs:**
  - `pnpm`: scripts and tests still run on Node. Its strict `node_modules` shows undeclared dependencies, and some React Native tools can need the hoisted linker.
  - `bun`: one tool for install and scripts, but contributors and CI need one more runtime. Some Yarn lockfiles cannot be converted exactly.
- **Check for both:**
  - nested projects with their own lockfile
  - patches, `resolutions`, and `overrides`
  - CI caches and setup steps
  - release scripts, and publish features such as provenance
  - React Native autolinking and Metro
  - the minimum release age setting: carry it over, because it is a security setting, and the units differ
  - install scripts of dependencies, which the new manager can block

## Package replacements

A script match is a candidate, not a proposal. Read the `guide` page of the match and each use in the code first. The package `@e18e/cli` has codemods for some packages (`npx @e18e/cli migrate <package>`).

- **Native API:** compare the minimum engines of the script output with the `engines` range that the package supports, not with the local Node version. With no `engines`, use the oldest version in the CI matrix.
- **React Native code:** the data has no entry for Hermes or React Native. Reject a native API for code that runs in an app, unless a source or a test proves Hermes support. Example and test apps are such code. Node-only code in the same repo, such as a CLI, needs only the Node check.
- **Other package:** check its maintenance, module format, and size for this use.
- **Docs sites and example apps** are separate areas. Include one only in a swap that covers the whole repo, and name each match that you leave out.
- **Still in the tree:** a direct dependency that another package also installs gives little gain. Check with the package manager (`why`), and say so.

## Unused packages

Run `knip` in the temporary copy, without adding it to the repo (`npx knip`, `pnpm dlx knip`, or `bunx knip`). Its results are only candidates, because `knip` gives false results without configuration. Confirm each one with a search of configs, scripts, and CI files.

## Abandoned packages

Also look for dependencies that the script does not list. A package is a candidate if it is:

- deprecated, or
- without a release for years, and with a sign of trouble, for example an archived repo or a break with the current stack.

Age alone is not a reason, because a small package can be finished.
