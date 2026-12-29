# Plan format

```text
## Security plan: <owner>/<repo>
<visibility> · default branch `<branch>` · <N> open alerts (D <n>, C <n>, S <n>) · <M> settings findings

**Proposed changes**
| # | Severity | Effort | How | Change | Fixes |
|---|----------|--------|-----|--------|-------|
| 1 | critical | S | you, then draft PR | <change, at most 12 words> | S1 |

**Side effects and your steps**
- #<row>: <what can break, cost money, or become public, the steps for the user, or "needs #<row>">

**Severity changes**
- D12: high → low: <reason, at most 12 words> (`file:line`)

**No fix available**
- <ID>: <why, and the mitigation>

**Coverage**
- <source>: <status>: <what is missing, how to get access>
```

- Sort the changes by severity, then effort (smallest first). Write "none" for empty sections.
- "How" is `draft PR`, `local`, `setting`, `dismiss`, `you` (the user does it), or a sequence of these.
- For a row that needs the [disclosure choice](fixes.md#disclosure), write `local` or `draft PR: your choice`.
- "Change" gives the old and new value of a setting, or the reason for a dismissal.
- List an alert that keeps the GitHub severity and has a proposed fix only in "Fixes".
