# Accuracy pass

Check each page against the code. Do not trust the docs, the page goal, or the drafter.

Safe, read-only commands include `--help` and a type check of a sample.

Checklist:

- The page reaches its goal: a reader who follows the page gets the result that the goal names.
- Each claim about behavior matches the code.
- Each command, flag, and option exists, and has the name, type, and default that the page gives.
- Each code sample matches the current API: imports, names, and argument order. Check a sample with a read-only command when you can.
- Each file path, package name, and version in the page exists.
- Requirements (runtime versions, platforms) match the project files.
- Each version badge or "Added in" note matches the history of the code.
- The page does not state what the code does not support.
- A claim that the code does not decide: do not guess. Report it with `FIX: open: <what information is missing>`.
