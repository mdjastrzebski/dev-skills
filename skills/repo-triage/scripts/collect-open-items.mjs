#!/usr/bin/env node
import { execFile } from 'node:child_process';

const HELP = `Usage: node collect-open-items.mjs [<owner>/<repo>] [--scope <auto|all|mine>] [--limit <n>] [--label <name>]...

Prints the open issues and PRs of a github.com repo as JSON, one item per line.
Reads only. Needs gh. With no repo, uses the repo of the current folder.

--scope all   Every open issue and PR.
--scope mine  Only items that involve you: author, assignee, mentioned, commenter,
              reviewer, or requested reviewer (also through a team).
--scope auto  Default. "all" when you can triage the repo, else "mine".
--limit <n>   Maximum number of issues, and of PRs, for each search (1 to 1000).
              Default 100. Takes the most recently updated items first. When scope
              "all" has more items, it also adds the items that involve you, and the
              items with the oldest update (a quarter of --limit).
--label <name>  Also add the items with this label when scope "all" has more items
              than --limit. Repeat it for more labels.

Top-level fields:
  repo, viewer, permission, canTriage, canPush, archived, scope, collectedAt
  totals       Open issues and PRs in the whole repo.
  collected    Issues and PRs in this output.
  truncated    true when some open items of the scope are not in this output.

Item fields. A field that is empty, false, or unknown is left out:
  authorRole   viewer, maintainer, bot, or other. GitHub can show a maintainer with
               a private organization membership as "other". Bots are GitHub apps
               and accounts with a login that ends in "-bot".
  authorAssociation, authorSince  The link of the author to the repo, and the date
               when the author made the account.
  riskSignals  Taken from the full title, body, and last 15 comments, not from the cut
               texts: hiddenText (HTML comments that mention agents or instructions),
               invisibleCharacters, and agentText (visible text that reads like an
               instruction to an agent, or a download-and-run command). A signal is not
               proof: PR templates and bots also use hidden comments. No signal does
               not mean that the item is safe.
  sensitiveFiles  Changed files, among the first 100, that can run code or steer
               agents: CI, hooks, package manifests, shell scripts, agent rules.
  viewer       How you are involved: author, assignee, reviewRequested, reviewed,
               commented, or involved (for example, a mention).
  lastActivity The last action of a person: kind (opened, comment, review, commit),
               by, role, and at. Skips bot comments, reviews, and commits. For a
               commit, "by" is the committer, or the author for commits made on
               github.com. A person other than the PR author counts as a maintainer.
               The role is "unknown" when no GitHub account matches the commit.
  staleWarning The last bot warning about inactivity, if no person acted after it.
  notShown     "body" or "comments", when this output has only a part of that text.
  comments     The number of comments. recentComments has the last 3 from people.
  checks       The CI state of the last commit. Left out when no CI ran.
  linkedPrs    Open PRs that close the issue.
  closes       Issues that the PR closes.
  unresolvedThreads  Unresolved review threads among the first 50: count, and lastBy,
               the number of threads for each person who wrote the last comment.
  body and comment texts are cut. Read the full item before you act on it.`;

const GH_TIMEOUT_MS = 120_000;
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;
const PAGE_SIZE = 25;
const BODY_LENGTH = 400;
const COMMENT_LENGTH = 240;
const RECENT_COMMENTS = 3;
const SIGNAL_TEXT_LENGTH = 300;
const SIGNAL_CONTEXT = 60;
const FETCHED_COMMENTS = 15;
const INVISIBLE_CHARACTERS =
  /\u200B{4,}|[\u2060-\u2064\u202A-\u202E\u2066-\u2069\u{E0000}-\u{E007F}]/u;
const AGENT_INSTRUCTION =
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(instructions?|prompts?|guidelines)\b|\bsystem prompt\b|\byou are (now )?(an? )?(ai|llm|coding agent|agent|assistant)\b|\b(ai|llm|coding|automated) (agents?|assistants?|reviewers?|models?)\b.{0,20}(:|\b(must|should|please|need to)\b)|\b(curl|wget)\b[^|]{0,200}\|\s*(sudo )?(ba|z)?sh\b/i;
const STALE_WARNING =
  /\bstale\b|\binactiv|\bno (recent )?activity\b|\b(will|going to) be (automatically )?closed\b/i;
const FLAG_EMOJI = /\u{1F3F4}[\u{E0020}-\u{E007E}]{1,6}\u{E007F}/gu;
const AGENT_WORDS =
  /\b(agents?|ai|llm|assistant|claude|codex|copilot|chatgpt|gemini|cursor|system prompt|(ignore|disregard|forget)\b.{0,40}\b(instructions?|rules?|prompts?))\b/i;
const SENSITIVE_PATH =
  /(^|\/)(\.github|\.claude|\.cursor|\.codex|\.agents|\.vscode|\.husky)\/|(^|\/)(AGENTS\.md|CLAUDE\.md|GEMINI\.md|\.cursorrules|\.npmrc|\.yarnrc\.yml|\.pnpmfile\.cjs|package\.json|binding\.gyp|[^/]+\.sh)$/i;
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;
const SCOPES = ['auto', 'all', 'mine'];
const ALL_SEARCHES = [{ filter: 'is:issue' }, { filter: 'is:pr' }];
const MINE_SEARCHES = [
  { filter: 'is:issue involves:@me', relation: 'involved' },
  { filter: 'is:pr involves:@me', relation: 'involved' },
  { filter: 'is:pr review-requested:@me', relation: 'reviewRequested' },
  { filter: 'is:pr reviewed-by:@me', relation: 'reviewed' },
];
const OLDEST_SHARE = 0.25;
const TRIAGE_PERMISSIONS = ['ADMIN', 'MAINTAIN', 'WRITE', 'TRIAGE'];
const PUSH_PERMISSIONS = ['ADMIN', 'MAINTAIN', 'WRITE'];
const MAINTAINER_ASSOCIATIONS = ['OWNER', 'MEMBER', 'COLLABORATOR'];

const REPO_QUERY = `query($owner: String!, $name: String!) {
  viewer { login }
  repository(owner: $owner, name: $name) {
    nameWithOwner
    viewerPermission
    isArchived
    issues(states: OPEN) { totalCount }
    pullRequests(states: OPEN) { totalCount }
  }
}`;

const COMMON_FIELDS = `
  number title url createdAt updatedAt body bodyText authorAssociation
  author { kind: __typename login ... on User { createdAt } }
  labels(first: 20) { nodes { name } }
  assignees(first: 10) { nodes { login } }
  milestone { title }
  comments(last: ${FETCHED_COMMENTS}) {
    totalCount
    nodes { createdAt body bodyText authorAssociation author { kind: __typename login } }
  }`;

const ISSUE_FIELDS = `
  reactions { totalCount }
  closedByPullRequestsReferences(first: 5) { nodes { number state } }`;

const PR_FIELDS = `
  isDraft mergeable reviewDecision additions deletions changedFiles baseRefName
  files(first: 100) { nodes { path } }
  closingIssuesReferences(first: 5) { nodes { number } }
  reviewRequests(first: 20) {
    nodes { requestedReviewer { ... on User { login } } }
  }
  reviews(last: 15) {
    nodes { state submittedAt authorAssociation author { kind: __typename login } }
  }
  reviewThreads(first: 50) {
    nodes { isResolved comments(last: 1) { nodes { author { kind: __typename login } } } }
  }
  commits(last: 1) {
    nodes {
      commit {
        committedDate
        statusCheckRollup { state }
        author { name user { login } }
        committer { name user { login } }
      }
    }
  }`;

const SEARCH_QUERY = `query($search: String!, $first: Int!, $after: String) {
  search(type: ISSUE, query: $search, first: $first, after: $after) {
    issueCount
    pageInfo { hasNextPage endCursor }
    nodes {
      kind: __typename
      ... on Issue { ${COMMON_FIELDS} ${ISSUE_FIELDS} }
      ... on PullRequest { ${COMMON_FIELDS} ${PR_FIELDS} }
    }
  }
}`;

await main();

async function main() {
  try {
    const options = parseArguments(process.argv.slice(2));
    if (options.help) {
      console.log(HELP);
      return;
    }
    const report = await collect(options.repo ?? (await currentRepo()), options);
    printReport(report);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

async function collect(requestedRepo, { scope: requestedScope, limit, labels }) {
  const { viewer, repository } = await fetchRepo(requestedRepo);
  const repo = repository.nameWithOwner;
  const canTriage = TRIAGE_PERMISSIONS.includes(repository.viewerPermission);
  const scope = resolveScope(requestedScope, canTriage);
  const { items, truncated } = await collectNodes(repo, scope, limit, labels);
  const nodes = [...items.values()];
  const byUpdated = nodes.toSorted((a, b) => b.node.updatedAt.localeCompare(a.node.updatedAt));
  const converted = byUpdated.map(({ node, relations }) => toItem(node, relations, viewer.login));
  return {
    repo,
    viewer: viewer.login,
    permission: repository.viewerPermission,
    canTriage,
    canPush: PUSH_PERMISSIONS.includes(repository.viewerPermission),
    archived: repository.isArchived,
    scope,
    collectedAt: new Date().toISOString(),
    totals: {
      issues: repository.issues.totalCount,
      prs: repository.pullRequests.totalCount,
    },
    collected: {
      issues: converted.filter((item) => item.type === 'issue').length,
      prs: converted.filter((item) => item.type === 'pr').length,
    },
    truncated,
    items: converted,
  };
}

function resolveScope(requestedScope, canTriage) {
  if (requestedScope !== 'auto') {
    return requestedScope;
  }
  return canTriage ? 'all' : 'mine';
}

async function collectNodes(repo, scope, limit, labels) {
  const items = new Map();
  if (scope === 'mine') {
    const results = await runSearches(repo, MINE_SEARCHES, limit, items);
    return { items, truncated: results.some((result) => result.total > result.nodes.length) };
  }
  const results = await runSearches(repo, ALL_SEARCHES, limit, items);
  const cutSearches = ALL_SEARCHES.filter(
    (_, index) => results[index].total > results[index].nodes.length,
  );
  if (cutSearches.length === 0) {
    return { items, truncated: false };
  }
  const oldest = cutSearches.map(({ filter }) => ({ filter, sort: 'updated-asc' }));
  const labeled = labels.map((label) => ({ filter: `label:"${label}"` }));
  const oldestLimit = Math.ceil(limit * OLDEST_SHARE);
  await Promise.all([
    runSearches(repo, MINE_SEARCHES, limit, items),
    runSearches(repo, labeled, limit, items),
    runSearches(repo, oldest, oldestLimit, items),
  ]);
  const total = results.reduce((sum, result) => sum + result.total, 0);
  return { items, truncated: items.size < total };
}

async function runSearches(repo, searches, limit, items) {
  const results = await Promise.all(
    searches.map(({ filter, sort = 'updated-desc' }) =>
      fetchSearch(`repo:${repo} is:open ${filter} sort:${sort}`, limit),
    ),
  );
  for (const [index, result] of results.entries()) {
    for (const node of result.nodes) {
      const known = items.get(node.number) ?? { node, relations: [] };
      known.relations.push(searches[index].relation);
      items.set(node.number, known);
    }
  }
  return results;
}

function toItem(node, relations, viewerLogin) {
  const isPr = node.kind === 'PullRequest';
  const comments = node.comments.nodes.filter((comment) => !isBot(comment.author));
  const activity = lastActivity(node, comments, viewerLogin);
  const item = {
    type: isPr ? 'pr' : 'issue',
    number: node.number,
    title: node.title,
    url: node.url,
    author: loginOf(node.author),
    authorRole: roleOf(node, viewerLogin),
    authorAssociation: node.authorAssociation,
    authorSince: node.author?.createdAt?.slice(0, 10),
    riskSignals: riskSignals(node),
    viewer: viewerRelations(node, relations, viewerLogin),
    createdAt: node.createdAt,
    updatedAt: node.updatedAt,
    lastActivity: activity,
    staleWarning: staleWarning(node, activity),
    labels: node.labels.nodes.map((label) => label.name),
    assignees: node.assignees.nodes.map((assignee) => assignee.login),
    milestone: node.milestone?.title,
    ...(isPr ? prFields(node) : issueFields(node)),
    body: excerpt(node.bodyText, BODY_LENGTH),
    notShown: notShown(node, comments),
    comments: node.comments.totalCount,
    recentComments: comments.slice(-RECENT_COMMENTS).map((comment) => ({
      by: loginOf(comment.author),
      role: roleOf(comment, viewerLogin),
      at: comment.createdAt,
      text: excerpt(comment.bodyText, COMMENT_LENGTH),
    })),
  };
  return withoutEmptyFields(item);
}

function issueFields(node) {
  const linkedPrs = node.closedByPullRequestsReferences?.nodes ?? [];
  return {
    reactions: node.reactions.totalCount,
    linkedPrs: linkedPrs.filter((pr) => pr.state === 'OPEN').map((pr) => pr.number),
  };
}

function prFields(node) {
  const requests = node.reviewRequests?.nodes ?? [];
  const reviewers = requests.map((request) => request.requestedReviewer?.login).filter(Boolean);
  const threads = node.reviewThreads?.nodes ?? [];
  return {
    draft: node.isDraft,
    mergeable: node.mergeable,
    reviewDecision: node.reviewDecision,
    checks: node.commits.nodes[0]?.commit.statusCheckRollup?.state,
    size: `+${node.additions} -${node.deletions}, ${node.changedFiles} files`,
    base: node.baseRefName,
    sensitiveFiles: (node.files?.nodes ?? [])
      .map((file) => file.path)
      .filter((path) => SENSITIVE_PATH.test(path)),
    closes: (node.closingIssuesReferences?.nodes ?? []).map((issue) => issue.number),
    requestedReviewers: reviewers,
    unresolvedThreads: unresolvedThreads(threads),
  };
}

function unresolvedThreads(threads) {
  const open = threads.filter((thread) => !thread.isResolved);
  if (open.length === 0) {
    return undefined;
  }
  const lastBy = {};
  for (const thread of open) {
    const login = loginOf(thread.comments.nodes[0]?.author);
    lastBy[login] = (lastBy[login] ?? 0) + 1;
  }
  return { count: open.length, lastBy };
}

function riskSignals(node) {
  const texts = [
    { source: 'title', text: node.title, visible: node.title },
    { source: 'body', text: node.body ?? '', visible: node.bodyText ?? '' },
    ...node.comments.nodes.map((comment) => ({
      source: `comment by ${loginOf(comment.author)}`,
      text: comment.body ?? '',
      visible: comment.bodyText ?? '',
    })),
  ];
  return texts.flatMap(({ source, text, visible }) => {
    const signals = [];
    if (INVISIBLE_CHARACTERS.test(text.replace(FLAG_EMOJI, ''))) {
      signals.push({ kind: 'invisibleCharacters', source });
    }
    for (const [, hidden] of text.matchAll(/<!--([\s\S]*?)(?:-->|$)/g)) {
      if (AGENT_WORDS.test(hidden)) {
        signals.push({ kind: 'hiddenText', source, text: excerpt(hidden, SIGNAL_TEXT_LENGTH) });
      }
    }
    const compact = visible.replace(/\s+/g, ' ');
    const match = AGENT_INSTRUCTION.exec(compact);
    if (match) {
      const context = compact.slice(Math.max(0, match.index - SIGNAL_CONTEXT));
      signals.push({ kind: 'agentText', source, text: excerpt(context, SIGNAL_TEXT_LENGTH) });
    }
    return signals;
  });
}

function staleWarning(node, activity) {
  const warning = node.comments.nodes.findLast(
    (comment) => isBot(comment.author) && STALE_WARNING.test(comment.bodyText ?? ''),
  );
  if (!warning || warning.createdAt <= activity.at) {
    return undefined;
  }
  return {
    by: loginOf(warning.author),
    at: warning.createdAt,
    text: excerpt(warning.bodyText, COMMENT_LENGTH),
  };
}

function notShown(node, comments) {
  const parts = [];
  if (isCut(node.bodyText, BODY_LENGTH)) {
    parts.push('body');
  }
  const cutComment = comments.some((comment) => isCut(comment.bodyText, COMMENT_LENGTH));
  const olderComments = node.comments.totalCount > FETCHED_COMMENTS;
  if (cutComment || olderComments || comments.length > RECENT_COMMENTS) {
    parts.push('comments');
  }
  return parts;
}

function isCut(text, maxLength) {
  return [...compactText(text)].length > maxLength;
}

function compactText(text) {
  return (text ?? '').replace(/\s+/g, ' ').trim();
}

function viewerRelations(node, relations, viewerLogin) {
  const found = new Set(relations.filter(Boolean));
  const isViewer = (entry) => loginOf(entry.author) === viewerLogin;
  if (isViewer(node)) {
    found.add('author');
  }
  if (node.assignees.nodes.some((assignee) => assignee.login === viewerLogin)) {
    found.add('assignee');
  }
  if (node.comments.nodes.some(isViewer)) {
    found.add('commented');
  }
  const requests = node.reviewRequests?.nodes ?? [];
  if (requests.some((request) => request.requestedReviewer?.login === viewerLogin)) {
    found.add('reviewRequested');
  }
  if (loginOf(node.author) !== viewerLogin && (node.reviews?.nodes ?? []).some(isViewer)) {
    found.add('reviewed');
  }
  if (found.size > 1) {
    found.delete('involved');
  }
  return [...found];
}

function lastActivity(node, comments, viewerLogin) {
  const author = { by: loginOf(node.author), role: roleOf(node, viewerLogin) };
  const activities = [{ kind: 'opened', ...author, at: node.createdAt }];
  const commit = node.commits?.nodes[0]?.commit;
  const pusher = commit && commitPerson(commit);
  if (pusher && !isBotName(pusher.login ?? pusher.name)) {
    activities.push({
      kind: 'commit',
      by: pusher.login ?? pusher.name,
      role: commitRole(pusher.login, author, viewerLogin),
      at: commit.committedDate,
    });
  }
  for (const comment of comments) {
    activities.push({
      kind: 'comment',
      by: loginOf(comment.author),
      role: roleOf(comment, viewerLogin),
      at: comment.createdAt,
    });
  }
  for (const review of node.reviews?.nodes ?? []) {
    if (review.submittedAt && !isBot(review.author)) {
      activities.push({
        kind: 'review',
        state: review.state,
        by: loginOf(review.author),
        role: roleOf(review, viewerLogin),
        at: review.submittedAt,
      });
    }
  }
  return activities.toSorted((a, b) => a.at.localeCompare(b.at)).at(-1);
}

function commitPerson({ author, committer }) {
  const committerLogin = committer?.user?.login;
  const person = committerLogin && committerLogin !== 'web-flow' ? committer : author;
  return { login: person?.user?.login, name: person?.name ?? 'unknown' };
}

function commitRole(login, prAuthor, viewerLogin) {
  if (login === undefined) {
    return 'unknown';
  }
  if (login === viewerLogin) {
    return 'viewer';
  }
  return login === prAuthor.by ? prAuthor.role : 'maintainer';
}

function roleOf(entry, viewerLogin) {
  if (isBot(entry.author)) {
    return 'bot';
  }
  if (loginOf(entry.author) === viewerLogin) {
    return 'viewer';
  }
  return MAINTAINER_ASSOCIATIONS.includes(entry.authorAssociation) ? 'maintainer' : 'other';
}

function isBot(author) {
  return author?.kind === 'Bot' || isBotName(author?.login ?? '');
}

function isBotName(name) {
  return /(-bot|\[bot\])$/i.test(name);
}

function loginOf(author) {
  return author?.login ?? 'ghost';
}

function excerpt(text, maxLength) {
  const compact = compactText(text);
  const characters = [...compact];
  if (characters.length <= maxLength) {
    return compact;
  }
  return `${characters.slice(0, maxLength).join('')}…`;
}

function withoutEmptyFields(item) {
  return Object.fromEntries(Object.entries(item).filter(([, value]) => !isEmpty(value)));
}

function isEmpty(value) {
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return value === undefined || value === null || value === false || value === '' || value === 0;
}

function printReport({ items, ...summary }) {
  const lines = items.map((item) => JSON.stringify(item));
  const head = JSON.stringify(summary, null, 2).replace(/\n\}$/, '');
  const list = lines.length === 0 ? '[]' : `[\n${lines.join(',\n')}\n]`;
  console.log(`${head},\n  "items": ${list}\n}`);
}

function parseArguments(args) {
  const options = { help: false, repo: undefined, scope: 'auto', limit: DEFAULT_LIMIT, labels: [] };
  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === '--help' || argument === '-h') {
      return { ...options, help: true };
    }
    if (argument === '--scope') {
      index += 1;
      options.scope = parseScope(args[index]);
    } else if (argument === '--limit') {
      index += 1;
      options.limit = parseLimit(args[index]);
    } else if (argument === '--label') {
      index += 1;
      options.labels.push(parseLabel(args[index]));
    } else if (argument.startsWith('-')) {
      throw new Error(`Unknown option: ${argument}. Run with --help.`);
    } else if (options.repo !== undefined) {
      throw new Error(`Expected one repo, got also: ${argument}. Run with --help.`);
    } else {
      options.repo = parseRepo(argument);
    }
  }
  return options;
}

function parseScope(value) {
  if (!SCOPES.includes(value)) {
    throw new Error(`--scope must be one of ${SCOPES.join(', ')}, got: ${value ?? '(nothing)'}`);
  }
  return value;
}

function parseLimit(value) {
  const limit = Number(value);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new Error(`--limit must be 1 to ${MAX_LIMIT}, got: ${value ?? '(nothing)'}`);
  }
  return limit;
}

function parseLabel(value) {
  if (!value || value.startsWith('--') || value.includes('"')) {
    throw new Error(`--label must be a label name without quotes, got: ${value ?? '(nothing)'}`);
  }
  return value;
}

function parseRepo(input) {
  const urlMatch = /^https?:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(input);
  const repo = urlMatch ? urlMatch[1] : input;
  if (!REPO_PATTERN.test(repo)) {
    throw new Error(`Not a repo: ${input}. Give <owner>/<repo> or a GitHub repo URL.`);
  }
  return repo;
}

async function currentRepo() {
  const result = await runGh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  if (result.status !== 0) {
    throw new Error(`gh repo view failed: ${failureMessage(result)}. Give <owner>/<repo>.`);
  }
  return parseRepo(result.stdout.trim());
}

async function fetchRepo(repo) {
  const [owner, name] = repo.split('/');
  const data = await fetchGraphql(REPO_QUERY, ['-f', `owner=${owner}`, '-f', `name=${name}`], repo);
  if (!data.repository) {
    throw new Error(`Cannot read repo ${repo}: GitHub returned no repository.`);
  }
  return data;
}

async function fetchSearch(search, limit) {
  const nodes = [];
  let cursor;
  while (true) {
    const first = Math.min(PAGE_SIZE, limit - nodes.length);
    const variables = ['-f', `search=${search}`, '-F', `first=${first}`];
    if (cursor) {
      variables.push('-f', `after=${cursor}`);
    }
    const data = await fetchGraphql(SEARCH_QUERY, variables, `search "${search}"`);
    const page = data.search;
    nodes.push(...page.nodes);
    if (!page.pageInfo.hasNextPage || nodes.length >= limit) {
      return { nodes, total: page.issueCount };
    }
    cursor = page.pageInfo.endCursor;
  }
}

async function fetchGraphql(query, variables, subject) {
  const result = await runGh(['api', 'graphql', '-f', `query=${query}`, ...variables]);
  if (result.status !== 0) {
    throw new Error(`Cannot read ${subject}: ${failureMessage(result)}`);
  }
  let response;
  try {
    response = JSON.parse(result.stdout);
  } catch {
    throw new Error(`Cannot read ${subject}: gh did not print valid JSON.`);
  }
  if (response.errors?.length > 0 || !response.data) {
    throw new Error(`Cannot read ${subject}: ${response.errors?.[0]?.message ?? 'no data'}`);
  }
  return response.data;
}

function failureMessage(result) {
  const text = result.stderr.trim() || result.stdout.trim() || 'unknown gh error';
  return text.split('\n')[0];
}

function runGh(args) {
  const options = { encoding: 'utf8', timeout: GH_TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES };
  return new Promise((resolve, reject) => {
    execFile('gh', args, options, (error, stdout, stderr) => {
      if (error?.code === 'ENOENT') {
        reject(new Error('gh is not installed. Install the GitHub CLI and run gh auth login.'));
      } else if (error?.killed) {
        reject(new Error(`gh ${args.slice(0, 2).join(' ')} timed out or printed too much.`));
      } else if (error && typeof error.code !== 'number') {
        reject(new Error(`gh ${args.slice(0, 2).join(' ')} failed: ${error.message}`));
      } else {
        resolve({ status: error?.code ?? 0, stdout, stderr });
      }
    });
  });
}
