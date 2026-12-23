# Next steps

## Judge first

- **Who owes a response?** Look for open requests: unanswered questions, requested changes, unresolved threads, and open decisions. `lastActivity` is only a hint: a "+1" or a new commit does not answer a question. A maintainer can push to the PR of another person.
- **Is the problem real? Is this the right solution?** These are two questions. Working code that fits the existing style does not answer the second one. Check if the solution is general or made for one case, and if the root cause has a simpler fix.
- **What does the user's permission allow?** The scope does not change it. Without triage permission, the user can only reply, review, and close their own items.

## Choose one step

- `close`: needs one strong reason, with a link:
  - It is fixed, duplicate, replaced, already in the default branch, or about code that moved to another repo.
  - A maintainer already rejected it, or rejected the same idea elsewhere.
  - A maintainer asked a question, the reporter did not answer, and the item cannot move without it. Give the date.
  - It has no clear request, and a maintainer already asked for one.
  - It is [low value](screening.md). Name the concrete reason: spam, nonsense, or a shown lack of benefit. "Low value" alone is not a reason.
  - A repo policy says so.

  Age, low interest, or a `staleWarning` alone is not a reason. If the reporter still waits for an answer, give the answer in the reply. If the item points to a real problem that no open issue covers, say so before the user closes it. Draft one polite reply, and welcome a new, specific request.

- `reply`: one short comment moves the item: an answer, a request for changes or information, a rebase request, or a reminder to a maintainer. Do not remind twice.
- `review`: a person must look at the code. This includes the user's own finished PR that nobody reviewed: green checks show only that the tests pass. Name the riskiest part. If `checks` is missing, look at the workflow runs: they can wait for an approval, or fail at startup.
- `decide`: a feature, an API, or a direction needs a yes or no. Give the facts for and against. Recommend one only with strong evidence, for example an earlier decision of a maintainer.
- `investigate`: the problem can be real, but a fact is missing, or the solution is weak. Name the question and the check that answers it. Use this step instead of a guess.
- `continue`: the user's own PR. Name what blocks it: conflicts, failed checks, or threads.
- `wait`: another person owes the response, or the item is unclear and not urgent. Leave it out of the tables.

A PR is ready to merge only when you read it in full, and a reviewer approved it with no open change request, or the user said that they verified it. It must also have passing checks, no conflicts, and no open threads. The user cannot approve their own PR: if only the approval is missing, say so. If `mergeable` is `UNKNOWN`, read the PR again.
