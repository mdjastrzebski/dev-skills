# Software Atelier Skills

Agent skills for everyday development work with Claude Code and Codex, from a rough idea to a verified, shipped change.

A skill is a folder of instructions and scripts that a coding agent loads when a task needs it. These skills cover the full loop: spec, build, verify, fix, and document. Use them if you build software with Claude Code or Codex and want each step to end in a checked result.

```text
> /prepare-spec Add a dark mode toggle to the settings page
```

The agent asks you questions one at a time, shows you a summary to approve, and then writes `SPEC.md`. Next, `/implement-spec` builds the change from that file.

## Why

- **Checked results**: each skill ends in something you can check, such as an approved spec, a commit for each fix, or a verdict with evidence.
- **You stay in control**: skills ask for your approval before they write a spec, a docs plan, or your agent instruction files.
- **Small context**: each skill loads only the text and scripts for the step in use.

## Get started

1. Clone this repo, then link the skills:

   ```bash
   node scripts/link-skills.mjs
   ```

2. Start a new agent session in a git repo that has local changes. In Claude Code, call a skill, for example `/summarize-changes`.

For the requirements, the link layout, and fixes for common problems, see [Install](docs/install.md).

## Skills

- ✅ Ready: well tested in daily use.
- 🧪 Beta: work in progress, can change.
- \*: runs only when you call it by name (for example, `/handoff-task`).

### Define

| Skill                                   | Status   | Use it when…                                                             |
| --------------------------------------- | -------- | ------------------------------------------------------------------------ |
| [prepare-spec](skills/prepare-spec)     | ✅ Ready | You have a rough idea and want an approved `SPEC.md` an agent can build. |
| [prototype-idea](skills/prototype-idea) | 🧪 Beta  | You want a quick spike to see an idea work or explore solutions.         |

### Build

| Skill                                   | Status   | Use it when…                                                                                         |
| --------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------- |
| [implement-spec](skills/implement-spec) | ✅ Ready | You have a spec (file, paste, or GitHub issue) and want it built and verified.                       |
| [fix-issues](skills/fix-issues)         | ✅ Ready | You have bugs, TODOs, or review findings and want each one verified and fixed, one commit at a time. |
| [write-docs](skills/write-docs)         | 🧪 Beta  | You want user-facing docs written or improved, with focused review passes and one commit per step.   |

### Verify

| Skill                                                   | Status   | Use it when…                                                                                                     |
| ------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| [summarize-changes](skills/summarize-changes)           | ✅ Ready | You want a one-screen overview of a PR, branch, or local changes.                                                |
| [verify-in-practice](skills/verify-in-practice)         | ✅ Ready | You want proof that a change does what it claims, by running it.                                                 |
| [verify-review-findings](skills/verify-review-findings) | ✅ Ready | You only want to check which review findings are real, with no code changes (for example, on someone else's PR). |
| [review-gh-security](skills/review-gh-security)         | 🧪 Beta  | You want the GitHub security alerts and settings of a repo assessed, with a prioritized list of changes.         |

### Tooling

| Skill                                       | Status  | Use it when…                                                     |
| ------------------------------------------- | ------- | ---------------------------------------------------------------- |
| [prepare-worktree](skills/prepare-worktree) | 🧪 Beta | You want a ready git worktree for parallel work on a branch.     |
| [handoff-task](skills/handoff-task) \*      | 🧪 Beta | You want copy-ready prompts to hand tasks off to other agents.   |
| [post-to-gh](skills/post-to-gh) \*          | 🧪 Beta | You want to share session findings as a GitHub comment or issue. |

### Insights

| Skill                                        | Status  | Use it when…                                                                                |
| -------------------------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| [session-summary](skills/session-summary) \* | 🧪 Beta | You want to see subagents, models, costs, and durations of a session.                       |
| [session-retro](skills/session-retro) \*     | 🧪 Beta | You want evidence-based ideas to improve how a session went.                                |
| [retro-skill](skills/retro-skill)            | 🧪 Beta | You ran a skill and want its status and the top change to improve it.                       |
| [friction](skills/friction)                  | 🧪 Beta | You want agents to log skill and repo friction (`log`, `show`, `retro`, `triage`, `setup`). |

## A typical flow

1. `prepare-spec` → turn the idea into `SPEC.md`.
2. `implement-spec` → build it.
3. `summarize-changes` and `verify-in-practice` → understand and prove the change.
4. Code review → any review skill (for example, `/code-review` in Claude Code, or Matt Pocock's).
5. `fix-issues` → verify and fix the findings. To only verify (for example, someone else's PR), use `verify-review-findings`.

## Contributing

- Package manager: pnpm. Run `pnpm format`, `pnpm lint`, and `pnpm test` before you finish a change.
- Authoring guides: [skills](docs/agent/skill-authoring.md), [scripts](docs/agent/script-authoring.md), [tests](docs/agent/testing.md).
