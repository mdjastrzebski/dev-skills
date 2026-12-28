import { after, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./collect-security.mjs', import.meta.url));
const REPO = 'acme/app';
const tempRoots = [];

after(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
});

test('collects settings, checks, and alerts of a repo', () => {
  const root = setup();
  respondWithBaseRepo(root);
  respond(root, `repos/${REPO}/vulnerability-alerts`, '');
  respond(root, `repos/${REPO}/private-vulnerability-reporting`, { enabled: true });
  respond(root, `repos/${REPO}/branches/main/protection`, {
    required_pull_request_reviews: { required_approving_review_count: 1 },
    enforce_admins: { enabled: false },
    allow_force_pushes: { enabled: false },
  });
  respond(root, branchRulesEndpoint(), [
    { type: 'pull_request', parameters: { required_approving_review_count: 2 } },
    { type: 'deletion' },
    { type: 'pull_request' },
  ]);
  respond(root, `repos/${REPO}/actions/permissions/workflow`, {
    default_workflow_permissions: 'write',
    can_approve_pull_request_reviews: false,
  });
  respond(root, alertsEndpoint('dependabot/alerts?state=open'), [
    dependabotAlert(1, 'high'),
    dependabotAlert(2, 'moderate'),
  ]);
  respond(root, alertsEndpoint('code-scanning/alerts?state=open'), [codeScanningAlert()]);
  respond(root, alertsEndpoint('secret-scanning/alerts?state=open&hide_secret=true'), [
    {
      number: 3,
      secret: 'ghp_secretvalue',
      secret_type_display_name: 'GitHub PAT',
      validity: 'active',
    },
  ]);

  const result = runJson(root, [REPO]);

  assert.equal(result.repo, REPO);
  assert.deepEqual(result.settings, {
    visibility: 'public',
    archived: false,
    fork: false,
    defaultBranch: 'main',
    securityAndAnalysis: {
      secret_scanning: 'enabled',
      secret_scanning_push_protection: 'disabled',
    },
  });
  assert.deepEqual(result.checks.dependabotAlertsEnabled, { status: 'ok', enabled: true });
  assert.deepEqual(result.checks.privateVulnerabilityReporting, { status: 'ok', enabled: true });
  assert.equal(result.checks.branchProtection.requiredReviews, 1);
  assert.equal(result.checks.branchProtection.allowForcePushes, false);
  assert.deepEqual(result.checks.branchRules, {
    status: 'ok',
    truncated: false,
    types: ['deletion', 'pull_request'],
    rules: [
      { type: 'pull_request', parameters: { required_approving_review_count: 2 } },
      { type: 'deletion', parameters: null },
      { type: 'pull_request', parameters: null },
    ],
  });
  assert.equal(result.checks.workflowPermissions.defaultWorkflowPermissions, 'write');

  const dependabot = result.alerts.dependabot;
  assert.equal(dependabot.status, 'ok');
  assert.equal(dependabot.count, 2);
  assert.equal(dependabot.truncated, false);
  assert.deepEqual(dependabot.bySeverity, { high: 1, medium: 1 });
  assert.deepEqual(dependabot.items[0], {
    number: 1,
    severity: 'high',
    cvss: 7.5,
    epss: 0.02,
    ghsa: 'GHSA-1',
    cve: 'CVE-1',
    summary: 'Prototype pollution',
    ecosystem: 'npm',
    package: 'lodash',
    manifest: 'package.json',
    scope: 'runtime',
    relationship: 'direct',
    vulnerableRange: '< 4.17.21',
    firstPatched: '4.17.21',
    createdAt: '2026-01-01T00:00:00Z',
    url: 'https://github.com/acme/app/security/dependabot/1',
  });

  const code = result.alerts.codeScanning.items[0];
  assert.equal(code.severity, 'high');
  assert.equal(code.rule, 'js/sql-injection');
  assert.equal(code.path, 'src/db.js');
  assert.equal(code.line, 12);

  const secret = result.alerts.secretScanning.items[0];
  assert.equal(secret.secretType, 'GitHub PAT');
  assert.equal(secret.validity, 'active');
  assert.doesNotMatch(JSON.stringify(result), /ghp_secretvalue/);
});

test('reports missing features and access per source without failing', () => {
  const root = setup();
  respondWithBaseRepo(root);
  respond(root, `repos/${REPO}/private-vulnerability-reporting`, {});
  respondError(
    root,
    alertsEndpoint('dependabot/alerts?state=open'),
    'gh: Dependabot alerts are disabled for this repository. (HTTP 403)',
  );
  respondError(
    root,
    alertsEndpoint('code-scanning/alerts?state=open'),
    'gh: Resource not accessible by integration (HTTP 403)',
  );
  respondError(
    root,
    alertsEndpoint('secret-scanning/alerts?state=open&hide_secret=true'),
    'gh: Service temporarily disabled (HTTP 500)',
  );

  const result = runJson(root, [REPO]);

  assert.equal(result.checks.dependabotAlertsEnabled.status, 'not_found');
  assert.deepEqual(result.checks.privateVulnerabilityReporting, { status: 'ok', enabled: null });
  assert.equal(result.checks.branchProtection.status, 'not_found');
  assert.equal(result.alerts.dependabot.status, 'disabled');
  assert.equal(result.alerts.codeScanning.status, 'no_access');
  assert.equal(result.alerts.secretScanning.status, 'error');
  assert.equal(result.alerts.secretScanning.message, 'gh: Service temporarily disabled (HTTP 500)');
});

test('collects active rules across pages when classic protection is absent', () => {
  const root = setup();
  respondWithBaseRepo(root);
  respondError(
    root,
    `repos/${REPO}/branches/main/protection`,
    'gh: Branch not protected (HTTP 404)',
  );
  respond(
    root,
    branchRulesEndpoint(),
    Array.from({ length: 100 }, () => ({ type: 'deletion' })),
    'per_page=100&page=2',
  );
  const review = { type: 'pull_request', parameters: { required_approving_review_count: 1 } };
  respond(root, branchRulesEndpoint('per_page=100&page=2'), [review, { type: 'non_fast_forward' }]);

  const { checks } = runJson(root, [REPO]);

  assert.deepEqual(checks.branchProtection, { status: 'ok', protected: false });
  assert.equal(checks.branchRules.truncated, false);
  assert.deepEqual(checks.branchRules.types, ['deletion', 'non_fast_forward', 'pull_request']);
  assert.deepEqual(checks.branchRules.rules[100], review);
});

test('reports a request that a network proxy refused as blocked', () => {
  const root = setup();
  respondWithBaseRepo(root);
  respondError(
    root,
    alertsEndpoint('secret-scanning/alerts?state=open&hide_secret=true'),
    'gh: Access to this GitHub API path is not permitted through this proxy. (HTTP 403)',
  );
  respondError(
    root,
    `repos/${REPO}/actions/permissions/workflow`,
    'gh: Access to this GitHub Actions path is not permitted through this proxy. (HTTP 403)',
  );

  const result = runJson(root, [REPO]);

  assert.equal(result.alerts.secretScanning.status, 'blocked');
  assert.equal(result.checks.workflowPermissions.status, 'blocked');
});

test('follows the cursor of the next page for Dependabot alerts', () => {
  const root = setup();
  respondWithBaseRepo(root);
  const full = Array.from({ length: 100 }, (_, index) => dependabotAlert(index, 'critical'));
  respond(root, alertsEndpoint('dependabot/alerts?state=open'), full, cursorQuery('Y3Vy%3D'));
  respond(root, `repos/${REPO}/dependabot/alerts?${cursorQuery('Y3Vy%3D')}`, [
    dependabotAlert(500, 'low'),
  ]);

  const result = runJson(root, [REPO]);

  assert.equal(result.alerts.dependabot.count, 101);
  assert.equal(result.alerts.dependabot.truncated, false);
  assert.doesNotMatch(readFileSync(join(root, 'calls.log'), 'utf8'), /dependabot.*[?&]page=/);
});

test('marks the list truncated after the page limit', () => {
  const root = setup();
  respondWithBaseRepo(root);
  let endpoint = alertsEndpoint('dependabot/alerts?state=open');
  for (let page = 1; page <= 10; page++) {
    const alerts = Array.from({ length: 100 }, (_, index) =>
      dependabotAlert(page * 1000 + index, 'low'),
    );
    respond(root, endpoint, alerts, cursorQuery(`c${page}`));
    endpoint = `repos/${REPO}/dependabot/alerts?${cursorQuery(`c${page}`)}`;
  }

  const result = runJson(root, [REPO]);

  assert.equal(result.alerts.dependabot.count, 1000);
  assert.equal(result.alerts.dependabot.truncated, true);
  assert.deepEqual(result.alerts.dependabot.bySeverity, { low: 1000 });
});

test('reports the source as failed when a later page fails', () => {
  const root = setup();
  respondWithBaseRepo(root);
  respond(
    root,
    alertsEndpoint('dependabot/alerts?state=open'),
    [dependabotAlert(1, 'high')],
    cursorQuery('c1'),
  );
  respondError(
    root,
    `repos/${REPO}/dependabot/alerts?${cursorQuery('c1')}`,
    'gh: Server Error (HTTP 502)',
  );

  const result = runJson(root, [REPO]);

  assert.deepEqual(result.alerts.dependabot, {
    status: 'error',
    message: 'gh: Server Error (HTTP 502)',
  });
});

test('uses the repo of the current folder when no repo is given', () => {
  const root = setup();
  respond(root, '.nameWithOwner', `${REPO}\n`);
  respondWithBaseRepo(root);

  const result = runJson(root, []);

  assert.equal(result.repo, REPO);
});

test('accepts a GitHub repo URL', () => {
  const root = setup();
  respondWithBaseRepo(root);

  const result = runJson(root, ['https://github.com/acme/app.git']);

  assert.equal(result.repo, REPO);
});

test('fails when the repo cannot be read', () => {
  const root = setup();

  const result = run(root, [REPO]);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^Cannot read repo acme\/app: gh: Not Found \(HTTP 404\)\n$/);
});

test('fails on an invalid argument', () => {
  const root = setup();

  const result = run(root, ['not a repo']);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^Not a repo: not a repo\./);
});

test('fails with a clear message when gh is missing', () => {
  const root = setup();

  const result = run(root, [REPO], { withoutGh: true });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /^gh is not installed/);
});

function respondWithBaseRepo(root) {
  respond(root, `repos/${REPO}`, {
    visibility: 'public',
    private: false,
    archived: false,
    fork: false,
    default_branch: 'main',
    security_and_analysis: {
      secret_scanning: { status: 'enabled' },
      secret_scanning_push_protection: { status: 'disabled' },
    },
  });
}

function alertsEndpoint(path) {
  return `repos/${REPO}/${path}&per_page=100`;
}

function branchRulesEndpoint(query = 'per_page=100') {
  return `repos/${REPO}/rules/branches/main?${query}`;
}

function cursorQuery(cursor) {
  return `state=open&per_page=100&after=${cursor}`;
}

function dependabotAlert(number, severity) {
  return {
    number,
    state: 'open',
    dependency: {
      package: { ecosystem: 'npm', name: 'lodash' },
      manifest_path: 'package.json',
      scope: 'runtime',
      relationship: 'direct',
    },
    security_advisory: {
      ghsa_id: 'GHSA-1',
      cve_id: 'CVE-1',
      summary: 'Prototype pollution',
      severity,
      cvss: { score: 7.5 },
      epss: [{ percentage: 0.02 }],
    },
    security_vulnerability: {
      package: { ecosystem: 'npm', name: 'lodash' },
      severity,
      vulnerable_version_range: '< 4.17.21',
      first_patched_version: { identifier: '4.17.21' },
    },
    created_at: '2026-01-01T00:00:00Z',
    html_url: `https://github.com/acme/app/security/dependabot/${number}`,
  };
}

function codeScanningAlert() {
  return {
    number: 7,
    rule: {
      id: 'js/sql-injection',
      severity: 'error',
      security_severity_level: 'high',
      description: 'SQL injection',
      tags: ['security'],
    },
    tool: { name: 'CodeQL' },
    most_recent_instance: { location: { path: 'src/db.js', start_line: 12 }, classifications: [] },
    created_at: '2026-01-02T00:00:00Z',
    html_url: 'https://github.com/acme/app/security/code-scanning/7',
  };
}

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'collect-security-test-'));
  tempRoots.push(root);
  mkdirSync(join(root, 'bin'));
  mkdirSync(join(root, 'no-gh-bin'));
  mkdirSync(join(root, 'responses'));
  mkdirSync(join(root, 'home'));
  mkdirSync(join(root, 'work'));
  const ghPath = join(root, 'bin', 'gh');
  writeFileSync(
    ghPath,
    `#!/bin/sh
for last; do :; done
echo "$last" >> "${join(root, 'calls.log')}"
key=$(printf '%s' "$last" | tr '/?&=' '____')
dir="${join(root, 'responses')}"
if [ -f "$dir/$key.out" ]; then
  case " $* " in *" --include "*) cat "$dir/$key.headers" ;; esac
  cat "$dir/$key.out"
  exit 0
fi
if [ -f "$dir/$key.err" ]; then cat "$dir/$key.err" >&2; exit 1; fi
echo "gh: Not Found (HTTP 404)" >&2
exit 1
`,
  );
  chmodSync(ghPath, 0o755);
  return root;
}

function respond(root, endpoint, body, nextQuery) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  writeFileSync(join(root, 'responses', `${responseKey(endpoint)}.out`), text);
  const link = nextQuery
    ? `Link: <https://api.github.com/repositories/1/items?${nextQuery}>; rel="next"\r\n`
    : '';
  writeFileSync(
    join(root, 'responses', `${responseKey(endpoint)}.headers`),
    `HTTP/2.0 200 OK\r\n${link}\r\n`,
  );
}

function respondError(root, endpoint, message) {
  writeFileSync(join(root, 'responses', `${responseKey(endpoint)}.err`), `${message}\n`);
}

function responseKey(endpoint) {
  return endpoint.replace(/[/?&=]/g, '_');
}

function runJson(root, args) {
  const result = run(root, args);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function run(root, args, { withoutGh = false } = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: join(root, 'work'),
    encoding: 'utf8',
    env: isolatedEnv(root, withoutGh),
  });
}

function isolatedEnv(root, withoutGh) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith('GIT_') && !name.startsWith('GH_') && name !== 'GITHUB_TOKEN',
    ),
  );
  return {
    ...env,
    HOME: join(root, 'home'),
    PATH: withoutGh ? join(root, 'no-gh-bin') : `${join(root, 'bin')}:/usr/bin:/bin`,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
  };
}
