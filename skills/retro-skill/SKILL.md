---
name: retro-skill
description: Use after the agent ran a skill in this session, when the user wants a short retro on that skill ("retro the skill", "how did the skill go"). Gives the status of the skill run, the friction and gaps found, and one top change to the skill for the user to approve.
---

# Retro Skill

Answer from your own context of this session. Do not start subagents.

1. **Find the skill.** Use the skill that the user names, else the last skill that you ran in this session. If you ran no skill, tell the user and stop. Read the skill's `SKILL.md`. For a symlinked skill, resolve the real path and say which repo it is in.
2. **Answer the questions** in the template below, in one to three lines each. Give a quote from the transcript or from the skill text as evidence for each answer. If you have no evidence, write "none".
   1. **Outcome:** Did you get the result that the skill promises? If not, what is missing?
   2. **Deviations:** Which steps did you skip, change, or do in a different order? Why?
   3. **Gaps:** Where did you guess or stop to ask? What text in the skill would have prevented that?
   4. **Friction:** Which step took the most effort (retries, failed commands, confusing script output, many tool calls)? What would make that step easier?
   5. **Top change:** If you could change only one thing in the skill, what would it be? Do not invent a problem: if the run went well, say so, and write "no change".
3. **Ask** the user to apply the top change: `yes` or `no`. Do not change any file before the user says `yes`. Then give the changed file path.

```text
## Retro: <skill name>
`<real path to SKILL.md>`

- **Outcome:** **<done | partly | not done>**: <why>
- **Deviations:** <step>: <what and why>
- **Gaps:** <where>: <missing text>
- **Friction:** <step>: <cost>; <how to make it easier>
- **Top change:** <description>

> <quote of current text>

→ <new text>

Apply the top change? (yes / no)
```
