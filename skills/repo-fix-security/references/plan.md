# Plan format

```text
## Security plan: <owner>/<repo>
<visibility> · default branch `<branch>` · <N> open alerts (D <n>, C <n>, S <n>) · <M> settings findings

**Proposed changes**
| # | Severity | Effort | How | Change | Fixes |
|---|----------|--------|-----|--------|-------|
| 1 | critical | S | you, then PR | <change, at most 12 words> | S1 |

**Side effects**
- #<row>: <what can break, cost money, or become public>

**Severity changes**
- D12: high → low: <reason> (`file:line`)

**No fix available**
- <ID>: <why, and the mitigation>

**Coverage**
- <source>: <status>: <what is missing, how to get access>
- <command for a local run, if any>
```

- Write "none" for empty sections.
- "How" is `PR`, `setting`, `dismiss`, `you` (the user must do it), or a sequence of these.
- For a `setting` row, "Change" gives the old and the new value. For a `dismiss` row, it gives the alert and the reason.
- List an alert that keeps the GitHub severity and has a proposed fix only in "Fixes".
