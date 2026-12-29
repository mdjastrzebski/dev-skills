#!/usr/bin/env node
import { spawnSync } from 'node:child_process';

const HELP = `Usage: node collect-security.mjs [<owner>/<repo>]

Prints the GitHub security data of a repo as JSON. Does no analysis. Needs gh.
With no argument, uses the repo of the current folder (gh repo view).

Sources: repo settings, open Dependabot alerts, open code scanning alerts,
open secret scanning alerts (without secret values), Dependabot alerts setting,
private vulnerability reporting, default branch protection and rules,
and the default GITHUB_TOKEN permissions of workflows.

Each source has a status: ok, disabled, not_found, no_access, blocked, or error.
Reads at most 1000 items of each list. truncated: true means that more exist.
blocked: a network proxy (for example, in a cloud agent session) refused the request.`;

const GH_TIMEOUT_MS = 60_000;
const PAGE_SIZE = 100;
const MAX_PAGES = 10;
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/;
const SEVERITY_ORDER = ['critical', 'high', 'medium', 'low', 'warning', 'note', 'error', 'unknown'];

main();

function main() {
  try {
    const argument = parseArguments(process.argv.slice(2));
    if (argument === 'help') {
      console.log(HELP);
      return;
    }
    const repo = argument ?? currentRepo();
    const report = collect(repo);
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

function parseArguments(args) {
  if (args.includes('--help') || args.includes('-h')) {
    return 'help';
  }
  if (args.length > 1) {
    throw new Error(`Expected at most one argument, got ${args.length}. Run with --help.`);
  }
  if (args.length === 0) {
    return undefined;
  }
  const repo = normalizeRepo(args[0]);
  if (!REPO_PATTERN.test(repo)) {
    throw new Error(`Not a repo: ${args[0]}. Give <owner>/<repo> or a GitHub repo URL.`);
  }
  return repo;
}

function normalizeRepo(input) {
  const urlMatch = /^https?:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(input);
  if (urlMatch) {
    return urlMatch[1];
  }
  return input;
}

function currentRepo() {
  const result = runGh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  if (result.status !== 0) {
    throw new Error(`gh repo view failed: ${firstLine(result.stderr)}. Give <owner>/<repo>.`);
  }
  const repo = result.stdout.trim();
  if (!REPO_PATTERN.test(repo)) {
    throw new Error(`gh repo view did not print a repo: ${repo}`);
  }
  return repo;
}

function collect(repo) {
  const repoData = fetchJson(`repos/${repo}`);
  if (repoData.status !== 'ok') {
    throw new Error(`Cannot read repo ${repo}: ${repoData.message}`);
  }
  const settings = toRepoSettings(repoData.data);
  const branch = encodeURIComponent(settings.defaultBranch);
  const dependabot = collectAlerts(`repos/${repo}/dependabot/alerts?state=open`, toDependabotAlert);
  const codeScanning = collectAlerts(
    `repos/${repo}/code-scanning/alerts?state=open`,
    toCodeScanningAlert,
  );
  const secretScanning = collectAlerts(
    `repos/${repo}/secret-scanning/alerts?state=open&hide_secret=true`,
    toSecretScanningAlert,
  );
  return {
    repo,
    collectedAt: new Date().toISOString(),
    settings,
    checks: {
      dependabotAlertsEnabled: fetchNoContent(`repos/${repo}/vulnerability-alerts`),
      privateVulnerabilityReporting: pick(
        fetchJson(`repos/${repo}/private-vulnerability-reporting`),
        (data) => ({ enabled: data.enabled ?? null }),
      ),
      branchProtection: collectBranchProtection(`repos/${repo}/branches/${branch}/protection`),
      branchRules: collectBranchRules(`repos/${repo}/rules/branches/${branch}`),
      workflowPermissions: pick(
        fetchJson(`repos/${repo}/actions/permissions/workflow`),
        (data) => ({
          defaultWorkflowPermissions: data.default_workflow_permissions ?? null,
          canApprovePullRequestReviews: data.can_approve_pull_request_reviews ?? null,
        }),
      ),
    },
    alerts: { dependabot, codeScanning, secretScanning },
  };
}

function toRepoSettings(data) {
  const analysis = data.security_and_analysis ?? {};
  const features = {};
  for (const [name, value] of Object.entries(analysis)) {
    features[name] = value?.status ?? null;
  }
  return {
    visibility: data.visibility ?? (data.private ? 'private' : 'public'),
    archived: data.archived === true,
    fork: data.fork === true,
    defaultBranch: data.default_branch,
    securityAndAnalysis: data.security_and_analysis ? features : null,
  };
}

function collectBranchProtection(endpoint) {
  const result = fetchJson(endpoint);
  if (result.status === 'not_found' && /\bbranch not protected\b/i.test(result.message)) {
    return { status: 'ok', protected: false };
  }
  return pick(result, toBranchProtection);
}

function collectBranchRules(endpoint) {
  const result = fetchPages(endpoint);
  if (result.status !== 'ok') {
    return result;
  }
  const rules = result.items.map(({ type, parameters }) => ({
    type,
    parameters: parameters ?? null,
  }));
  return {
    status: 'ok',
    truncated: result.truncated,
    types: [...new Set(rules.map((rule) => rule.type))].toSorted(),
    rules,
  };
}

function toBranchProtection(data) {
  const reviews = data.required_pull_request_reviews;
  return {
    protected: true,
    requiredReviews: reviews?.required_approving_review_count ?? null,
    dismissStaleReviews: reviews?.dismiss_stale_reviews ?? null,
    requireCodeOwnerReviews: reviews?.require_code_owner_reviews ?? null,
    requiredStatusChecks: data.required_status_checks?.contexts ?? null,
    enforceAdmins: data.enforce_admins?.enabled ?? null,
    allowForcePushes: data.allow_force_pushes?.enabled ?? null,
    allowDeletions: data.allow_deletions?.enabled ?? null,
    requiredSignatures: data.required_signatures?.enabled ?? null,
  };
}

function toDependabotAlert(alert) {
  const advisory = alert.security_advisory ?? {};
  const vulnerability = alert.security_vulnerability ?? {};
  return {
    number: alert.number,
    severity: normalizeSeverity(vulnerability.severity ?? advisory.severity),
    cvss: advisory.cvss?.score ?? null,
    epss: advisory.epss?.[0]?.percentage ?? null,
    ghsa: advisory.ghsa_id ?? null,
    cve: advisory.cve_id ?? null,
    summary: advisory.summary ?? null,
    ecosystem: vulnerability.package?.ecosystem ?? null,
    package: vulnerability.package?.name ?? null,
    manifest: alert.dependency?.manifest_path ?? null,
    scope: alert.dependency?.scope ?? null,
    relationship: alert.dependency?.relationship ?? null,
    vulnerableRange: vulnerability.vulnerable_version_range ?? null,
    firstPatched: vulnerability.first_patched_version?.identifier ?? null,
    createdAt: alert.created_at ?? null,
    url: alert.html_url ?? null,
  };
}

function toCodeScanningAlert(alert) {
  const rule = alert.rule ?? {};
  const instance = alert.most_recent_instance ?? {};
  return {
    number: alert.number,
    severity: normalizeSeverity(rule.security_severity_level ?? rule.severity),
    ruleSeverity: rule.severity ?? null,
    rule: rule.id ?? null,
    description: rule.description ?? null,
    tags: rule.tags ?? [],
    tool: alert.tool?.name ?? null,
    path: instance.location?.path ?? null,
    line: instance.location?.start_line ?? null,
    classifications: instance.classifications ?? [],
    createdAt: alert.created_at ?? null,
    url: alert.html_url ?? null,
  };
}

function toSecretScanningAlert(alert) {
  return {
    number: alert.number,
    severity: 'critical',
    secretType: alert.secret_type_display_name ?? alert.secret_type ?? null,
    validity: alert.validity ?? null,
    publiclyLeaked: alert.publicly_leaked ?? null,
    pushProtectionBypassed: alert.push_protection_bypassed ?? null,
    createdAt: alert.created_at ?? null,
    url: alert.html_url ?? null,
  };
}

function normalizeSeverity(value) {
  if (typeof value !== 'string' || value === '') {
    return 'unknown';
  }
  const lower = value.toLowerCase();
  return lower === 'moderate' ? 'medium' : lower;
}

function collectAlerts(endpoint, toAlert) {
  const result = fetchPages(endpoint);
  if (result.status !== 'ok') {
    return result;
  }
  const items = result.items.map(toAlert);
  return {
    status: 'ok',
    count: items.length,
    truncated: result.truncated,
    bySeverity: countBySeverity(items),
    items,
  };
}

function fetchPages(endpoint) {
  const items = [];
  const [path, query = ''] = endpoint.split('?');
  let nextQuery = query ? `${query}&per_page=${PAGE_SIZE}` : `per_page=${PAGE_SIZE}`;
  for (let page = 1; page <= MAX_PAGES && nextQuery; page++) {
    const result = fetchPage(`${path}?${nextQuery}`);
    if (result.status !== 'ok') {
      return { status: result.status, message: result.message };
    }
    if (!Array.isArray(result.data)) {
      return { status: 'error', message: `Expected a list from ${endpoint}` };
    }
    items.push(...result.data);
    nextQuery = result.nextQuery;
  }
  return { status: 'ok', truncated: nextQuery !== null, items };
}

function fetchPage(endpoint) {
  const result = callApi(endpoint, ['--include']);
  if (result.status !== 'ok') {
    return result;
  }
  const separator = /\r?\n\r?\n/.exec(result.stdout);
  if (!separator) {
    return { status: 'error', message: `gh api ${endpoint} did not print response headers` };
  }
  const headers = result.stdout.slice(0, separator.index);
  const body = result.stdout.slice(separator.index + separator[0].length);
  const parsed = parseBody(endpoint, body);
  if (parsed.status !== 'ok') {
    return parsed;
  }
  return { ...parsed, nextQuery: findNextQuery(headers) };
}

function findNextQuery(headers) {
  const linkHeader = /^link:(.*)$/im.exec(headers)?.[1] ?? '';
  const nextUrl = /<([^>]+)>;\s*rel="next"/.exec(linkHeader)?.[1];
  return nextUrl ? new URL(nextUrl).search.slice(1) : null;
}

function countBySeverity(items) {
  const counts = {};
  for (const item of items) {
    counts[item.severity] = (counts[item.severity] ?? 0) + 1;
  }
  const ordered = {};
  for (const severity of SEVERITY_ORDER) {
    if (counts[severity]) {
      ordered[severity] = counts[severity];
    }
  }
  for (const [severity, count] of Object.entries(counts)) {
    if (!(severity in ordered)) {
      ordered[severity] = count;
    }
  }
  return ordered;
}

function pick(result, transform) {
  if (result.status !== 'ok') {
    return { status: result.status, message: result.message };
  }
  return { status: 'ok', ...transform(result.data) };
}

function fetchNoContent(endpoint) {
  const result = callApi(endpoint);
  if (result.status === 'ok') {
    return { status: 'ok', enabled: true };
  }
  return { status: result.status, message: result.message };
}

function fetchJson(endpoint) {
  const result = callApi(endpoint);
  if (result.status !== 'ok') {
    return result;
  }
  return parseBody(endpoint, result.stdout);
}

function parseBody(endpoint, body) {
  try {
    return { status: 'ok', data: JSON.parse(body) };
  } catch {
    return { status: 'error', message: `gh api ${endpoint} did not print valid JSON` };
  }
}

function callApi(endpoint, options = []) {
  const accept = ['-H', 'Accept: application/vnd.github+json'];
  const result = runGh(['api', ...options, ...accept, endpoint]);
  if (result.status === 0) {
    return { status: 'ok', stdout: result.stdout };
  }
  const message = firstLine(result.stderr) || firstLine(result.stdout) || 'unknown gh error';
  return { status: classifyFailure(`${result.stderr}\n${result.stdout}`), message };
}

function classifyFailure(output) {
  const httpStatus = Number(/\(HTTP (\d{3})\)/.exec(output)?.[1]);
  const text = output.toLowerCase();
  if (/not permitted through this proxy/.test(text)) {
    return 'blocked';
  }
  if (httpStatus >= 500 || httpStatus === 429 || /rate limit/.test(text)) {
    return 'error';
  }
  if (/disabled|not enabled|advanced security must be enabled/.test(text)) {
    return 'disabled';
  }
  if (httpStatus === 404) {
    return 'not_found';
  }
  if (httpStatus === 401 || httpStatus === 403) {
    return 'no_access';
  }
  return 'error';
}

function runGh(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8', timeout: GH_TIMEOUT_MS });
  if (result.error?.code === 'ENOENT') {
    throw new Error('gh is not installed. Install the GitHub CLI and run gh auth login.');
  }
  if (result.error) {
    throw new Error(`gh ${args.join(' ')} failed: ${result.error.message}`);
  }
  return result;
}

function firstLine(text) {
  return (text ?? '').trim().split('\n')[0] ?? '';
}
