# Plan format

```text
## Security plan: <owner>/<repo>
<visibility> · default branch `<branch>` · <N> open alerts (D <n>, C <n>, S <n>) · <M> settings findings

**Proposed changes**
| # | Severity | Effort | How | Change | Fixes |
|---|----------|--------|-----|--------|-------|
| 1 | critical | S | you, then draft PR | <change, at most 12 words> | S1 |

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
- "How" is one of these values, or a sequence of them, such as `you, then draft PR`:
  - a [delivery mode](fixes.md#delivery) for a change in files: `draft PR`, `private`, `local commit`, or `working tree`
  - `setting`, `dismiss`, or `you` (the user must do it)
- For a row that needs the [disclosure choice](fixes.md#disclosure), write `private` and add "or draft PR: your choice" to "Side effects".
- For a `setting` row, "Change" gives the old and the new value. For a `dismiss` row, it gives the alert and the reason.
- List an alert that keeps the GitHub severity and has a proposed fix only in "Fixes".
