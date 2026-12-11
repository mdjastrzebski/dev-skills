# Install

This page takes you from a clone of this repo to a first skill call in Claude Code or Codex. You link each skill as a global user skill, so every project on your machine can use it.

## Requirements

- Node.js 22.13 or later.
- git.
- GitHub CLI (`gh`), signed in, for the skills that read from or post to GitHub.
- Claude Code, Codex, or both.

## Link the skills

1. Clone the repo:

   ```bash
   git clone https://github.com/mdjastrzebski/dev-skills.git
   cd dev-skills
   ```

2. Link the skills:

   ```bash
   node scripts/link-skills.mjs
   ```

   The script prints one `link` line for each new link. When all skills link, it prints a last line:

   ```text
   link   /Users/you/.agents/skills/fix-issues -> /Users/you/dev-skills/skills/fix-issues
   link   /Users/you/.claude/skills/fix-issues -> ../../.agents/skills/fix-issues
   ...
   All skills linked from /Users/you/dev-skills
   ```

3. Start a new agent session in a git repo that has local changes. In Claude Code, call a skill, for example `/summarize-changes`.

The links point into your clone. When you pull changes to a skill, the change applies with no new step. When a pull adds or removes a skill, run the script again.

## How the links work

The script makes two links for each skill:

- `~/.agents/skills/<name>` points to `<repo>/skills/<name>`.
- `~/.claude/skills/<name>` points to `../../.agents/skills/<name>`.

Run the script again after you add, rename, or remove a skill. It adds links for new skills. It also removes the links of skills that are no longer in the repo. It does not touch links to other places. It prints a `relink` line when it moves a link and a `remove` line when it removes one.

## Link to other folders

The script reads two environment variables:

- `AGENTS_SKILLS_DIR`: the folder for the first link, default `~/.agents/skills`.
- `CLAUDE_SKILLS_DIR`: the folder for the second link, default `~/.claude/skills`.

If you set `CLAUDE_CONFIG_DIR` for Claude Code, link into its `skills` folder:

```bash
CLAUDE_SKILLS_DIR="$CLAUDE_CONFIG_DIR/skills" node scripts/link-skills.mjs
```

## Run from a worktree

If you run the script from a git worktree, it links the skills from the main checkout, not from the worktree.

## Fix a skipped skill

The script prints `skip` and exits with code 1 when it cannot link a skill. It skips a skill in these cases.

### `skip ... is a real folder or file; remove it first`

A folder or file with the same name as the skill is already in `~/.agents/skills` or `~/.claude/skills`. The script does not delete it. Move or remove it yourself, then run the script again.

### `skip ... points to ..., not to this repo; use --force to replace it`

A link with the same name points to a different place, for example an older clone. To replace the link, run:

```bash
node scripts/link-skills.mjs --force
```

## Remove the skills

The script has no remove command. To remove one skill, delete its two links:

```bash
rm ~/.claude/skills/<name> ~/.agents/skills/<name>
```

## Optional: add the friction line

The `friction` skill logs problems that an agent meets in a skill or in a repo. Agents seldom call it on their own. To make that more likely, add one line to your global agent instructions:

1. Ask your agent to run `/friction setup`.
2. Read the line and the target files that the agent shows you. Say `yes` to approve the write.

The target files are:

- Claude Code: `$CLAUDE_CONFIG_DIR/CLAUDE.md`, default `~/.claude/CLAUDE.md`.
- Codex: `$CODEX_HOME/AGENTS.md`, default `~/.codex/AGENTS.md`.

The command skips a target when its config folder does not exist. It adds the line only once. To remove the line, delete it from the file.

## Next

- [Pick a skill](../README.md#skills) from the skill tables.
- Follow [a typical flow](../README.md#a-typical-flow) from idea to shipped change.
