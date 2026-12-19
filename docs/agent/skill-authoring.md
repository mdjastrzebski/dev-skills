# Skill authoring

- Keep skills loosely coupled. A skill must not know the internals of other skills. Treat other skills as black boxes, and use only their public contract: name, description, inputs, and outputs.
- Keep `SKILL.md` under 60 lines. If a skill needs more, put the details in a reference file next to it and link that file from `SKILL.md`.
- Write the steps as a numbered list or as numbered `##` headings, in the order the agent does them.
- Each step does one action, in about three sentences. If a step has two concerns, split it. If a step needs much more, make it a script or a reference file.
- Put each rule in the step where the agent uses it.
- When a step makes an output, say where the output goes.
- Write choices or cases as a list, with one item for each case.
- Keep only sentences that change what the agent does. Remove what is obvious, already known to the agent, or covered by another step.
- Use plain words. Do not use internal jargon unless you define it.
- Use short sentences in the active voice. Write "Check", not "Make sure that".
- Name the thing. Do not use "this" or "it" to point to an earlier sentence.
- Give the reason for each rule that is not obvious.
- Keep hard rules apart from defaults. Hard rules cover safety, authority, irreversible or shared actions, untrusted data, and the output contract. Write method rules as defaults. The agent can leave a default when the goal of the skill needs it, and says why in the report.
- Each prohibition says what to do in the case that it does not cover. Example: "Do not switch branches. On the default branch, ask for a branch name."
- Do not prescribe reading or tool mechanics (files to read, batch sizes, number of calls) unless a script enforces them.
- Define each verdict by the decision that it drives, not by a matrix of factors.
- Write the skill `description` for the agent that must decide to use the skill. Say when to use the skill and what the agent gets from it. Do not summarize how the skill works.
- If a skill starts subagents, set the model and effort explicitly. Use only standard (`sonnet` / `terra`) or strong (`opus` / `sol`). Never use frontier (`fable` / `astra`): it costs too much. This rule is for subagents that the skill starts. A skill can recommend frontier to the user if it gives a reason.
- When you author a skill, identify steps that a short script can do better than the agent. Suggest a script for these steps. See [Script authoring](script-authoring.md).
- Make skills report problems, not hide them. If a step fails:
  - Fix the problem and note it in the report when the fix is cheap, local, and reversible. Example: `nvm use`. Do not turn off the sandbox or open the network on your own, unless the step says so, as in `verify-in-practice` step 1.
  - Stop and ask when the fix changes the scope or behavior, touches shared or external systems, needs a decision, or skips or weakens a check.
  - Never report a failed check as passed.
  - Keep the stop conditions of the skill, for example "On error, show the message and stop" for a script.

  This rule applies to the skill instructions only. Scripts always fail fast.

## Install and links

- Do not add repo-local skill links (`.agents/skills/`, `.claude/skills/`). Install skills globally instead.
- After you add, rename, or remove a skill, run `node scripts/link-skills.mjs`. See [Install](../install.md).
