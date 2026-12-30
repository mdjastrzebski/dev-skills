---
name: handoff-task
disable-model-invocation: true
description: Use when the user wants to hand off one or more tasks from this session to other agents. Gives one self-contained, copy-ready prompt for each task.
---

# Handoff Task

Write one prompt for each task. The reader is an agent that did not see this session.

## 1. Get the tasks

Use the tasks that the user gave as arguments. If there are none, list the open tasks from this session, one line each, and ask which to hand off. Confirm the final list.

## 2. Collect context

For each task, find: the goal, decisions and their reasons, the user's corrections and preferences, constraints, rejected approaches and why they failed, relevant files and commands, and open questions. Keep an item only if the next agent would act differently without it.

## 3. Verify

Check that each path, name, and command still exists. Remove stale items. If compaction lost early context, tell the user what may be missing.

## 4. Link the tasks

Find each dependency between tasks and each file that two tasks change. Examples: "Start after task 2 merges." "Do not edit `foo.ts`."

## 5. Choose model and effort

- Standard (`sonnet` / `terra`): clear, well-scoped tasks.
- Strong (`opus` / `sol`): design work, ambiguity, or wide changes.
- Frontier (`fable` / `astra`): only when a strong model is likely to fail. Say why.
- Effort: low for mechanical edits, up to high for hard debugging or design.

## 6. Write the prompts

- Use these sections, in this order: Goal, Context, Decisions, Constraints, Do not, Relevant files, Done when, Open questions. Omit empty sections.
- Mark each item as "user said" or "agent inferred".
- Put the task links from step 4 under Constraints.
- Repeat shared context in each prompt that needs it. Do not refer to "this session" or "as discussed".
- The user will not read the prompt, so do not shorten it.

## 7. Present

Put the prompts last in your response, with no text after them. For each task, output:

- A heading, for example `### 1. <task title>`.
- One line outside the block with the model, effort, and a short reason. Example: "**Run with:** `sonnet`, medium effort. The task is well defined and touches one module."
- One unindented block, fenced with four backticks and tagged `markdown`, that holds only the prompt.
