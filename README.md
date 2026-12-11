# Dev Skills

Workflow skills for Claude Code and Codex. They take a change from a rough idea to a verified, shipped commit, with you in the loop at every step.

Think of Dev Skills as a software factory with one step taken back. A factory runs the whole loop on its own, from idea to merged code. Here, you start each step and look at what it produced before you move on.

The agent still does the heavy lifting inside each step: the questions, the code, the checks, and the commits. You get most of the speed of agent automation and keep your hands on the wheel.

Here is what a first step looks like in Claude Code (in Codex, type `$prepare-spec`):

```text
> /prepare-spec Add a dark mode toggle to the settings page
```

The agent grills you on the idea one question at a time, shows you a summary to approve, and writes `SPEC.md`. Then `/implement-spec` hands that spec to a subagent, builds the change, and verifies it.

## Why

- **Every step ends in something real**: an approved spec, one commit for each fix, or a verdict backed by evidence. You never have to take "done" on faith.
- **You sign off on the plan**: `prepare-spec` and `write-docs` stop and wait for your approval before they start the work.
- **Room for your code**: each skill loads only the text for the step at hand. The rest of the context stays free for your work.

## How it works

- **Fresh eyes from subagents**: `implement-spec`, `fix-issues`, and `write-docs` hand the work or the review to fresh subagents. The main agent plans, checks, and commits.
- **Scripts for the facts**: some skills run small Node.js scripts to collect git changes, GitHub security alerts, session transcripts, or docs stats. The agent works from that output instead of guessing.
- **Look, don't touch**: `summarize-changes`, `verify-review-findings`, and `review-gh-security` are read-only. They never touch your code.

## Get started

Clone the repo and link the skills:

```bash
git clone https://github.com/mdjastrzebski/dev-skills.git
cd dev-skills
node scripts/link-skills.mjs
```

- Read [Install](docs/install.md) for the requirements, a first skill call, and fixes for common problems.
- Pick a skill for your task from the [skill tables](#skills).
- Use the skills in order to [go from idea to shipped change](#go-from-idea-to-shipped-change).
- Read the steps of a skill in its `skills/<name>/SKILL.md` file.

## Skills

- ✅ Ready: well tested in daily use.
- 🧪 Beta: work in progress, can change.
- \*: runs only when you call it by name (for example, `/handoff-task` in Claude Code or `$handoff-task` in Codex).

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

| Skill                                        | Status  | Use it when…                                                                                                                                             |
| -------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [session-summary](skills/session-summary) \* | 🧪 Beta | You want to see subagents, models, costs, and durations of a session.                                                                                    |
| [session-retro](skills/session-retro) \*     | 🧪 Beta | You want evidence-based ideas to improve how a session went.                                                                                             |
| [retro-skill](skills/retro-skill)            | 🧪 Beta | You ran a skill and want its status and the top change to improve it.                                                                                    |
| [friction](skills/friction)                  | 🧪 Beta | You want agents to log skill and repo friction (`log`, `show`, `retro`, `triage`, `setup`). See [setup](docs/install.md#optional-add-the-friction-line). |

## Go from idea to shipped change

1. Turn the idea into `SPEC.md` with `prepare-spec`.
2. Build the change with `implement-spec`.
3. Understand the change with `summarize-changes`, and prove it with `verify-in-practice`.
4. Review the code with any review skill, for example `/code-review` in Claude Code, or a review skill from [Matt Pocock's skills](https://github.com/mattpocock/skills).
5. Verify and fix the review findings with `fix-issues`.

To only verify findings, for example on someone else's PR, use `verify-review-findings`.

## Contributing

- Use pnpm. Run `pnpm format`, `pnpm lint`, and `pnpm test` before you finish a change.
- Read the authoring guides for [skills](docs/agent/skill-authoring.md), [scripts](docs/agent/script-authoring.md), [tests](docs/agent/testing.md).
