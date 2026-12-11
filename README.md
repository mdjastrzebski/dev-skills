# Dev Skills

Dev Skills are workflow skills for Claude Code and Codex. Each skill runs one step of the development loop (spec, build, verify, fix, or document) and stops at a result that you can check.

Dev Skills is a simpler version of a software factory, one step back. A software factory runs the full loop from idea to shipped change with no human between the steps.

With Dev Skills, you start each step and check its result. The agent automates the work inside the step. Use it when you want to stay hands-on and still get the speed of agent automation.

For example, in Claude Code (in Codex, type `$prepare-spec`):

```text
> /prepare-spec Add a dark mode toggle to the settings page
```

The agent asks you questions one at a time, shows you a summary to approve, and then writes `SPEC.md`. Next, `/implement-spec` builds the change from that file in a subagent and verifies it.

## Why

- **Checked results**: each skill ends in something you can check, such as an approved spec, one commit for each fix, or a verdict with evidence.
- **You approve the plan**: `prepare-spec` and `write-docs` stop for your approval before they act.
- **Less text for the agent**: each skill loads only the text for the current step. The agent keeps more room for your code.

## How it works

- **Workers and reviewers in subagents**: `implement-spec`, `fix-issues`, and `write-docs` hand the work or the review to fresh subagents. The main agent plans, checks, and commits.
- **Scripts for the facts**: some skills run Node.js scripts to collect git changes, GitHub security alerts, session transcripts, or docs stats. The agent reads the script output and does not guess.
- **Read-only checks**: `summarize-changes`, `verify-review-findings`, and `review-gh-security` do not change your code.

## Get started

Clone this repo, then link the skills:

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
