# Candidates

## Swap list

These tools change monthly. Before you propose a swap, read its current guide for gaps, and check the maturity of each feature that the repo would depend on. The notes below give only what is easy to miss.

Do not replace a tool that is already a modern choice, for example Biome, unless it causes a problem in this repo.

### `eslint` → `oxlint`

- **Migration:** `npx @oxlint/migrate`, with `--type-aware` for type-aware rules. [Guide](https://oxc.rs/docs/guide/usage/linter/migrate-from-eslint.md).
- The migration tool does not add local plugins of the repo. Add them to [`jsPlugins`](https://oxc.rs/docs/guide/usage/linter/js-plugins.md), and check the maturity of that feature.
- [Type-aware rules](https://oxc.rs/docs/guide/usage/linter/type-aware.md) need a separate backend package.
- Check custom plugins, React Native plugins, and shared configs one by one.
- ESLint can stay for the gap. Show the cost: two linters.

### `prettier` → `oxfmt`

- **Do not use when:** the repo needs a Prettier plugin that oxfmt does not have built in.
- **Migration:** `oxfmt --migrate=prettier`. [Guide](https://oxc.rs/docs/guide/usage/formatter/migrate-from-prettier.md).
- `eslint-plugin-prettier` ties the formatter to the linter.

### `tsup` → `tsdown`

- **Do not use when:** the build needs an esbuild plugin with no replacement, or a build environment has an older Node version than `tsdown` needs.
- **Migration:** `npx tsdown-migrate --yes --no-install`, then install. [Guide](https://tsdown.dev/guide/migrate-from-tsup.md).
- Output file names and types can change. Compare the packed files.

### `jest` → `vitest` or `bun test`

- **Never for tests that run React Native code. Jest stays the preferred runner there.** In a monorepo, decide for each package.
- **Not `bun test` when:** the package must run its tests on Node.
- **Migration:** the guide of [Vitest](https://vitest.dev/guide/migration/jest.md) or [Bun](https://bun.com/docs/guides/test/migrate-from-jest.md).

### `yarn` or `npm` → `pnpm` or `bun`

- **Do not use when:** a release or native build step cannot work with the new manager.
- **Migration:** [`pnpm import`](https://pnpm.io/cli/import), or [`bun install`](https://bun.com/docs/pm/cli/install.md), which converts the old lockfile. Compare the resolved versions before and after.
- **Trade-offs:** `pnpm` keeps scripts and tests on Node, and its strict `node_modules` shows undeclared dependencies. `bun` is one tool for install and scripts, but contributors and CI need one more runtime.
- **Check:** nested projects with their own lockfile; patches, `resolutions`, and `overrides`; CI caches; release scripts; React Native autolinking and Metro; blocked install scripts of dependencies.
- Carry over the minimum release age, because it is a security setting. The units differ.

## Package replacements

A script match is a candidate. Read its `guide` page and each use in the code. `npx @e18e/cli migrate <package>` has codemods for some packages.

- **Native API:** compare the minimum engines in the script output with the `engines` range that the package supports, not with the local Node version. With no `engines`, use the oldest version in the CI matrix.
- **React Native code:** the data has no entry for Hermes. Reject a native API for code that runs in an app, also an example or test app, unless a source or a test proves Hermes support. Node-only code in the same repo, such as a CLI, needs only the Node check.
- **Still in the tree:** a direct dependency that another package also installs gives little gain. Check with the package manager (`why`), and say so.
- **Docs sites and example apps:** include one only in a swap that covers the whole repo, and name each match that you leave out.

## Unused and abandoned packages

- **Unused:** run `knip` in the temporary copy, without adding it to the repo (for example `npx knip`). It gives false results without configuration, so confirm each one with a search of configs, scripts, and CI files.
- **Abandoned:** a package is a candidate if it is deprecated, or has no release for years and a sign of trouble, for example an archived repo or a break with the current stack. Age alone is not a reason, because a small package can be finished.
