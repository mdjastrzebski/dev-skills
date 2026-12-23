# Report format

Link each number. Put each item in one place, and an issue in the row of its PR. Leave out empty parts. Name a root problem only when you found one.

```text
🔴 **Dangerous:** [PR 9](url) by <author>: <what it does, no payload quotes>. <what to do>

## Triage: <owner>/<repo>
<permission> · scope <all | mine> · <n> of <total> issues, <n> of <total> PRs
**Decide**
| Item | Question or next step | Why now, and the facts for and against |
**Act now**
| # | Item | Action | Evidence: PR, commit, file, or comment |
<the draft reply for each row that needs one>
**Status**
- Still open from last time: <`stillOpen` items, with links and their step>
- Yours, active: <links, and the order of stacked PRs>
- Ready for you to merge: <links, and what is missing>
- CI waits for your approval: <links; look at the diff before you approve>
- Dependency PRs: <n>, <major versions, security fixes>. Handle them in a dependency update.
- Not read: <n> collected, <n> not collected, <n> skipped with no news
- Not verified: <claims that rest on reading, not on a run>
```

- Order "Decide" by value for the project. A long wait alone does not move an item up.
- 🔴 is only for a proven attack. A suspected attack goes in "Decide" with ⚠️. Use no other colored marks.
- "Act now" has only steps that you can do after a yes: a close, a label, or a short reply.
