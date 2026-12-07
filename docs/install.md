# Install

1. Run `node scripts/link-skills.mjs` to link every skill as a global user skill.
2. Run the script again after you add, rename, or remove a skill.

Link layout:

- `~/.agents/skills/<name>` -> `<repo>/skills/<name>`
- `~/.claude/skills/<name>` -> `../../.agents/skills/<name>`

## Optional: friction line

Agents seldom call the `friction` skill on their own. To make that more likely, add one line to your global agent instructions.

1. Ask your agent to run `/friction install`.
2. Read the line and the target files that the agent shows. Say `yes` to approve the write.

Targets:

- Claude Code: `$CLAUDE_CONFIG_DIR/CLAUDE.md`, default `~/.claude/CLAUDE.md`.
- Codex: `$CODEX_HOME/AGENTS.md`, default `~/.codex/AGENTS.md`.

The command skips a target when its config folder does not exist. It adds the line only once. To remove the line, delete it by hand.
