---
name: prototype-idea
description: Use when the user has an idea and wants a quick prototype to see it, check that it works, or explore solutions ("prototype this", "quick prototype", "mock this up", "spike this"). Gives prototype-quality code and the steps to run the prototype or find it in the app.
---

# Prototype Idea

Build the smallest thing that lets the user see the idea, check it, or explore solutions. Speed is more important than polish.

## 1. Ask the key questions

- Usually ask 3-5 questions, 8 at most. With complete input, ask none. Ask up to 3 independent questions in one message. If the answer to a question can change a later question or its options, ask it alone in its message.
- First, ask the goal: prove the idea, or explore solutions. Skip if the idea says it.
- Then ask only about decisions that change what you build, for example the main flow, the tools, who uses the prototype, and the hardest case. Do not ask what the code can answer.
- If best-practice choices exist, give up to 3 options plus "Other", and mark one option as recommended. Else, ask an open question.

## 2. State the assumptions

Decide all other details yourself. After the last answer, list these details as assumptions in one short message. Then build.

## 3. Build

- Put the code where the final code would go. Do not make a special prototype folder.
- If the prototype changes the running app, put the code behind a flag or on a separate route.
- Use hardcoded data, stubs, and mocks as necessary.
- Do not write tests, refactor nearby code, or commit.

## 4. Run the prototype once

Run the main flow one time with a command, a `curl` request, a browser, or a simulator. If no tool can run the prototype, tell the user. If a fix needs more than a quick change, stop and tell the user what is broken.

## 5. Tell the user how to use the prototype

- How to start the prototype: the command in a fenced `bash` block, or where to find the prototype in the app (URL, screen, menu, flag).
- What to try.
- What is fake or missing.
