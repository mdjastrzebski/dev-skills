---
name: friction
description: Use when you notice friction during any task, without being asked, to log it in one line and continue the task. Friction is a skill step that is unclear, wrong, or needs a workaround, or a repo problem such as a flaky or low-value test, broken tooling, stale docs, or a paper cut. Also use for "/friction show", "/friction retro", "/friction triage", or "/friction install".
---

# Friction

Pick the mode from the user's words. With no mode, use `log`. Read only the file for that mode.

- `log`: log one entry. [modes/log.md](modes/log.md)
- `show`: print the log. [modes/show.md](modes/show.md)
- `retro`: log the friction of this session. [modes/retro.md](modes/retro.md)
- `triage`: turn open entries into fixes, issues, or drops. [modes/triage.md](modes/triage.md)
- `install`: add the friction line to the user's agent instruction files. [modes/install.md](modes/install.md)

Run the script from the repo that you work in. The logs are in `~/.agents/friction/`.
