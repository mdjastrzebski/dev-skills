---
name: friction
description: Use when you notice friction during any task, without being asked, to log it in one line and continue the task. Friction is a skill step that is unclear, wrong, or needs a workaround, or a repo problem such as a flaky or low-value test, broken tooling, stale docs, or a paper cut. Also use when the user says "/friction show", "/friction triage", "/friction retro", or "/friction install", to print the friction log, turn open entries into fixes or issues, log the friction of the session, or add the friction line to the user's agent instructions.
---

# Friction

Pick the mode from the user's words. With no mode, use `log`. Read only the file of the mode that you use, and follow it.

- `log`: log one friction entry. Read [modes/log.md](modes/log.md).
- `show`: print the friction log. Read [modes/show.md](modes/show.md).
- `retro`: log the friction of this session in one pass. Read [modes/retro.md](modes/retro.md).
- `triage`: turn open entries into fixes, issues, or drops. Read [modes/triage.md](modes/triage.md).
- `install`: add the friction line to the user's agent instruction files. Read [modes/install.md](modes/install.md).

The script is `<skill-base-dir>/scripts/friction.mjs`. Run it from the repo you work in. The logs are in `~/.agents/friction/`.
