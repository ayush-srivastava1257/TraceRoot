import type {
  Repository,
  Investigation,
  SecurityFinding,
  QualityIssue,
  DependencyRecord,
  CiWorkflowRun,
  FixPatch,
  PullRequestItem,
  MemoryEntry,
  AgentActivityRecord,
  FileTreeNode,
  DocEntry,
  ActivityEvent,
  NotificationItem,
  HistoryRecord,
  ArchitectureNodeData,
} from "@/types/traceroot";
import type { Edge, Node } from "@xyflow/react";

export const DEMO_REPOSITORIES: Repository[] = [
  {
    id: "repo-backend-service",
    name: "backend-service",
    fullName: "traceroot-demo/backend-service",
    owner: "traceroot-demo",
    description:
      "Core FastAPI billing, authentication, webhook ingestion, and asynchronous settlement service.",
    language: "Python",
    defaultBranch: "main",
    branches: ["main", "develop", "release/v2.4", "fix/retry-idempotency"],
    visibility: "private",
    lastUpdated: "2026-12-24T19:42:00Z",
    lastScanAt: "2026-12-25T01:12:00Z",
    healthScore: 81,
    filesCount: 148,
    linesOfCode: 24680,
    openIssues: 7,
    securityFindings: 5,
    techDebtHours: 14.5,
    testCoverage: 76,
    mode: "demo",
    healthBreakdown: {
      codeQuality: 78,
      security: 72,
      dependencies: 84,
      maintainability: 83,
      testCoverage: 76,
    },
    scanHistory: [
      {
        id: "scan-104",
        date: "2026-12-25T01:12:00Z",
        commitSha: "9f42c1a",
        healthScore: 81,
        durationSec: 42,
        findingsDelta: -2,
        status: "completed",
      },
      {
        id: "scan-103",
        date: "2026-12-23T14:20:00Z",
        commitSha: "6b18e04",
        healthScore: 79,
        durationSec: 46,
        findingsDelta: 1,
        status: "completed",
      },
      {
        id: "scan-102",
        date: "2026-12-20T09:05:00Z",
        commitSha: "3a0d912",
        healthScore: 80,
        durationSec: 39,
        findingsDelta: -3,
        status: "completed",
      },
    ],
  },
  {
    id: "repo-worker-pipeline",
    name: "worker-pipeline",
    fullName: "traceroot-demo/worker-pipeline",
    owner: "traceroot-demo",
    description:
      "Celery task workers handling invoice rendering, ledger exports, and retry queues.",
    language: "Python",
    defaultBranch: "main",
    branches: ["main", "staging", "feat/dead-letter-alerts"],
    visibility: "private",
    lastUpdated: "2026-12-23T11:18:00Z",
    lastScanAt: "2026-12-24T16:40:00Z",
    healthScore: 87,
    filesCount: 64,
    linesOfCode: 10940,
    openIssues: 3,
    securityFindings: 1,
    techDebtHours: 6.2,
    testCoverage: 84,
    mode: "demo",
    healthBreakdown: {
      codeQuality: 89,
      security: 91,
      dependencies: 85,
      maintainability: 86,
      testCoverage: 84,
    },
    scanHistory: [
      {
        id: "scan-w12",
        date: "2026-12-24T16:40:00Z",
        commitSha: "d8210f3",
        healthScore: 87,
        durationSec: 28,
        findingsDelta: -1,
        status: "completed",
      },
    ],
  },
  {
    id: "repo-web-portal",
    name: "web-portal",
    fullName: "traceroot-demo/web-portal",
    owner: "traceroot-demo",
    description:
      "Customer-facing TypeScript dashboard for subscription management and audit logs.",
    language: "TypeScript",
    defaultBranch: "main",
    branches: ["main", "next-release"],
    visibility: "public",
    lastUpdated: "2026-12-22T15:08:00Z",
    lastScanAt: "2026-12-23T09:15:00Z",
    healthScore: 74,
    filesCount: 112,
    linesOfCode: 19320,
    openIssues: 9,
    securityFindings: 2,
    techDebtHours: 18.0,
    testCoverage: 68,
    mode: "demo",
    healthBreakdown: {
      codeQuality: 73,
      security: 80,
      dependencies: 71,
      maintainability: 74,
      testCoverage: 68,
    },
    scanHistory: [
      {
        id: "scan-p09",
        date: "2026-12-23T09:15:00Z",
        commitSha: "a44c772",
        healthScore: 74,
        durationSec: 51,
        findingsDelta: 2,
        status: "completed",
      },
    ],
  },
];

export const DEMO_INVESTIGATIONS: Investigation[] = [
  {
    id: "inv-001",
    title: "Duplicate invoice charges during webhook retry storms",
    description:
      "Stripe retry deliveries occasionally create duplicate ledger entries when the payment handler times out before returning 200 OK.",
    severity: "critical",
    status: "fix-proposed",
    confidence: 94,
    file: "src/billing/webhook_handler.py",
    line: 84,
    category: "bug",
    rootCause:
      "The idempotency key lookup runs outside the database transaction and checks `event.id` only after `ledger.record_charge()` executes on line 91, creating a race window during concurrent webhook retries.",
    reproductionStatus: "reproduced",
    reproductionCommand: "pytest tests/billing/test_webhook_idempotency.py -k concurrent_retry",
    suggestedRemediation:
      "Acquire a unique constraint lock on `webhook_events.external_id` inside the same transaction before calling `ledger.record_charge()`.",
    createdAt: "2026-12-24T10:14:00Z",
    updatedAt: "2026-12-25T00:48:00Z",
    assignedAgent: "Bug Hunter Agent",
    linkedFixId: "fix-001",
    affectedModules: [
      "src/billing/webhook_handler.py",
      "src/billing/ledger.py",
      "src/db/models/webhook_event.py",
    ],
    evidenceTrail: [
      {
        id: "ev-1",
        stage: "symptom",
        label: "Observed Duplicate Charge",
        file: "src/api/routes/webhooks.py",
        line: "42–56",
        summary:
          "Two HTTP POST deliveries carrying event_id=evt_9f2a arrived 140ms apart and both returned 200 OK with separate charge records.",
        snippet: `POST /v1/webhooks/stripe  evt_9f2a  -> 200 OK (charge ch_881a)\nPOST /v1/webhooks/stripe  evt_9f2a  -> 200 OK (charge ch_881b)`,
        tool: "CI / Request Trace",
        confidence: 99,
      },
      {
        id: "ev-2",
        stage: "surface-trace",
        label: "Missing Route-Level Lock",
        file: "src/billing/webhook_handler.py",
        line: "68–79",
        summary:
          "The handler checks processed status using a separate SELECT session before invoking billing settlement.",
        snippet: `async def handle_payment_succeeded(event: StripeEvent, db: Session):\n    existing = db.query(WebhookEvent).filter_by(external_id=event.id).first()\n    if existing and existing.processed:\n        return {"status": "ignored"}`,
        tool: "Tree-sitter AST",
        confidence: 95,
      },
      {
        id: "ev-3",
        stage: "dependency-link",
        label: "Non-Atomic Settlement Call",
        file: "src/billing/ledger.py",
        line: "112–128",
        summary:
          "`ledger.record_charge()` opens and commits its own transaction before `WebhookEvent.processed` is flipped to True.",
        snippet: `def record_charge(invoice_id: str, amount_cents: int):\n    with SessionLocal() as tx:\n        entry = LedgerEntry(invoice_id=invoice_id, amount_cents=amount_cents)\n        tx.add(entry)\n        tx.commit()`,
        tool: "Impact Agent",
        confidence: 93,
      },
      {
        id: "ev-4",
        stage: "root-cause",
        label: "Root Cause Confirmed",
        file: "src/billing/webhook_handler.py",
        line: "84–98",
        summary:
          "Because `WebhookEvent(external_id=event.id)` is inserted only after `record_charge()` returns, concurrent workers pass the SELECT guard simultaneously and bill the same invoice twice.",
        snippet: `    result = ledger.record_charge(event.invoice_id, event.amount)\n    # Recorded AFTER side-effect finishes — race window open ~180–620ms\n    db.add(WebhookEvent(external_id=event.id, processed=True))\n    db.commit()`,
        tool: "Bug Hunter Agent",
        confidence: 94,
      },
      {
        id: "ev-5",
        stage: "verification",
        label: "Reproduction Verified",
        file: "tests/billing/test_webhook_idempotency.py",
        line: "29–48",
        summary:
          "Parallel test harness firing two identical webhook payloads reproduced 2 ledger rows consistently (5/5 runs).",
        snippet: `AssertionError: Expected 1 ledger entry for inv_402, found 2\n  [ch_881a] amount=4900, [ch_881b] amount=4900`,
        tool: "Pytest Sandbox",
        confidence: 98,
      },
    ],
  },
  {
    id: "inv-002",
    title: "JWT refresh endpoint skips revocation list on expired access tokens",
    description:
      "When a client presents an expired access token paired with a revoked refresh token, the rotation guard exits early.",
    severity: "high",
    status: "root-found",
    confidence: 91,
    file: "src/auth/token_service.py",
    line: 141,
    category: "security",
    rootCause:
      "Early return on `ExpiredSignatureError` falls back to re-signing claims without querying `revoked_tokens` in Redis.",
    reproductionStatus: "static-confirmed",
    reproductionCommand: "pytest tests/auth/test_token_rotation.py -k revoked_refresh",
    suggestedRemediation:
      "Always validate the refresh token's `jti` against `revocation_store` before issuing a rotated pair.",
    createdAt: "2026-12-23T18:22:00Z",
    updatedAt: "2026-12-24T21:10:00Z",
    assignedAgent: "Security Agent",
    linkedFixId: "fix-002",
    affectedModules: ["src/auth/token_service.py", "src/auth/middleware.py"],
    evidenceTrail: [
      {
        id: "ev-201",
        stage: "symptom",
        label: "Revoked Session Accepted",
        file: "src/api/routes/auth.py",
        line: "74–88",
        summary: "Logged-out device obtained a fresh access token using a pre-logout refresh token.",
        snippet: `POST /v1/auth/refresh -> 200 OK (jti=tok_revoked_18c)`,
        tool: "Security Agent",
        confidence: 92,
      },
      {
        id: "ev-202",
        stage: "root-cause",
        label: "Guard Bypassed on Fallback Branch",
        file: "src/auth/token_service.py",
        line: "141–156",
        summary:
          "The exception handler invokes `issue_token_pair()` directly instead of flowing through `verify_not_revoked(refresh_jti)`.",
        snippet: `except ExpiredSignatureError:\n    claims = jwt.decode(refresh_token, key, options={"verify_exp": True})\n    return issue_token_pair(claims["sub"])  # misses revocation lookup`,
        tool: "Semgrep + AST",
        confidence: 91,
      },
    ],
  },
  {
    id: "inv-003",
    title: "Nightly ledger export exhausts Postgres connection pool",
    description:
      "The streaming CSV exporter holds one SQLAlchemy connection per tenant inside an `asyncio.gather` batch without semaphore throttling.",
    severity: "high",
    status: "investigating",
    confidence: 86,
    file: "src/jobs/ledger_export.py",
    line: 53,
    category: "performance",
    rootCause:
      "Pool max_size is 20, while the export task spawns up to 65 concurrent tenant coroutines during peak close-of-day.",
    reproductionStatus: "intermittent",
    reproductionCommand: "python -m scripts.simulate_export --tenants 40",
    suggestedRemediation:
      "Wrap per-tenant export coroutines in an `asyncio.Semaphore(8)` and yield chunks sequentially.",
    createdAt: "2026-12-22T06:00:00Z",
    updatedAt: "2026-12-24T17:45:00Z",
    assignedAgent: "CI Agent",
    affectedModules: ["src/jobs/ledger_export.py", "src/db/session.py"],
    evidenceTrail: [
      {
        id: "ev-301",
        stage: "symptom",
        label: "QueuePool Timeout",
        file: "src/db/session.py",
        line: "24",
        summary: "TimeoutError: QueuePool limit of size 20 overflow 10 reached at 02:04 UTC.",
        snippet: `sqlalchemy.exc.TimeoutError: QueuePool limit of size 20 overflow 10 reached`,
        tool: "GitHub Actions",
        confidence: 96,
      },
      {
        id: "ev-302",
        stage: "root-cause",
        label: "Unbounded Gather Fan-Out",
        file: "src/jobs/ledger_export.py",
        line: "53–64",
        summary: "No concurrency cap restricts simultaneous `export_tenant()` coroutines.",
        snippet: `await asyncio.gather(*[export_tenant(t.id) for t in active_tenants])`,
        tool: "Bug Hunter Agent",
        confidence: 86,
      },
    ],
  },
  {
    id: "inv-004",
    title: "Currency rounding drift on multi-item tax invoices",
    description:
      "Invoices with three or more discounted line items occasionally diverge by $0.01 between API preview and PDF ledger.",
    severity: "medium",
    status: "verified",
    confidence: 97,
    file: "src/billing/tax_calculator.py",
    line: 38,
    category: "regression",
    rootCause:
      "Preview endpoint converts cents to binary float before rounding with `round()`, whereas ledger uses `Decimal(ROUND_HALF_UP)`.",
    reproductionStatus: "reproduced",
    reproductionCommand: "pytest tests/billing/test_tax_rounding.py",
    suggestedRemediation: "Standardize tax calculation on `Decimal` with `ROUND_HALF_UP` across preview and ledger.",
    createdAt: "2026-12-20T14:30:00Z",
    updatedAt: "2026-12-23T19:00:00Z",
    assignedAgent: "Verification Agent",
    linkedFixId: "fix-003",
    affectedModules: ["src/billing/tax_calculator.py", "src/api/routes/invoices.py"],
    evidenceTrail: [
      {
        id: "ev-401",
        stage: "root-cause",
        label: "Float vs Decimal Mismatch",
        file: "src/billing/tax_calculator.py",
        line: "38–44",
        summary: "`round(subtotal * rate, 2)` produces banker's rounding on binary floats.",
        snippet: `tax = round((subtotal_cents / 100) * float(tax_rate), 2)`,
        tool: "Quality Agent",
        confidence: 97,
      },
    ],
  },
  {
    id: "inv-005",
    title: "CI unit suite fails on timezone-aware fixture in UTC+5:30 runners",
    description:
      "Three billing window assertions fail when local runner offset differs from UTC midnight boundaries.",
    severity: "low",
    status: "open",
    confidence: 89,
    file: "tests/billing/test_cycles.py",
    line: 19,
    category: "ci",
    rootCause: "Test fixture uses naive `datetime.now()` rather than `datetime.now(timezone.utc)`.",
    reproductionStatus: "reproduced",
    reproductionCommand: "TZ=Asia/Kolkata pytest tests/billing/test_cycles.py",
    suggestedRemediation: "Freeze test timestamps explicitly to UTC using `timezone.utc`.",
    createdAt: "2026-12-21T09:12:00Z",
    updatedAt: "2026-12-21T09:40:00Z",
    assignedAgent: "CI Agent",
    affectedModules: ["tests/billing/test_cycles.py"],
    evidenceTrail: [
      {
        id: "ev-501",
        stage: "symptom",
        label: "Day Boundary Off-by-One",
        file: "tests/billing/test_cycles.py",
        line: "19",
        summary: "Expected billing period 2026-12-01, got 2026-11-30.",
        snippet: `assert cycle.start_date == date(2026, 12, 1)`,
        tool: "CI Agent",
        confidence: 89,
      },
    ],
  },
];

export const DEMO_SECURITY_FINDINGS: SecurityFinding[] = [
  {
    id: "sec-001",
    title: "Revoked refresh token accepted after access token expiry",
    category: "auth",
    severity: "critical",
    cwe: "CWE-613",
    cvss: 8.6,
    file: "src/auth/token_service.py",
    line: 141,
    tool: "Auth Auditor",
    status: "fix-ready",
    description:
      "Expired access token fallback path rotates refresh credentials without checking the Redis revocation store.",
    evidence: "return issue_token_pair(claims['sub']) bypasses is_token_revoked(jti).",
    remediation: "Call await revocation_store.assert_active(claims['jti']) prior to rotation.",
    detectedAt: "2026-12-24T08:12:00Z",
  },
  {
    id: "sec-002",
    title: "Hardcoded staging webhook signing secret in integration fixture",
    category: "secret",
    severity: "high",
    cwe: "CWE-798",
    cvss: 7.4,
    file: "scripts/seed_webhooks.py",
    line: 18,
    tool: "Gitleaks",
    status: "open",
    description:
      "A Stripe-format test signing key (`whsec_demo_...REDACTED`) is committed directly in source control.",
    evidence: "STRIPE_WEBHOOK_SECRET = 'whsec_test_94a1...REDACTED' (high entropy match)",
    remediation: "Load from environment variable `STRIPE_WEBHOOK_SECRET` and rotate the staging secret.",
    detectedAt: "2026-12-23T15:30:00Z",
  },
  {
    id: "sec-003",
    title: "Unbounded SQL LIKE wildcard injection in invoice search",
    category: "vulnerability",
    severity: "medium",
    cwe: "CWE-89",
    cvss: 6.1,
    file: "src/api/routes/invoices.py",
    line: 109,
    tool: "Semgrep",
    status: "triaged",
    description:
      "Raw user search strings are interpolated into an unescaped pattern inside an ILIKE clause, enabling expensive wildcard scans (ReDoS/DoS via DB).",
    evidence: "query.filter(Invoice.customer_email.ilike(f'%{q}%')) without escaping %, _",
    remediation: "Escape LIKE metacharacters and enforce a minimum prefix length of 3 characters.",
    detectedAt: "2026-12-22T11:20:00Z",
  },
  {
    id: "sec-004",
    title: "cryptography 41.0.2 vulnerable to PKCS12 parsing advisory",
    category: "dependency",
    severity: "high",
    cwe: "CWE-787",
    cvss: 7.5,
    file: "requirements.txt",
    line: 14,
    tool: "OSV-Scanner",
    status: "open",
    description: "CVE-2024-26130 affects NULL pointer dereference during PKCS#12 deserialization.",
    evidence: "Installed: cryptography==41.0.2  Fixed in: 42.0.4",
    remediation: "Upgrade cryptography to >=42.0.4 and verify mTLS certificate tests pass.",
    detectedAt: "2026-12-21T03:00:00Z",
  },
  {
    id: "sec-005",
    title: "Permissive CORS allow_origins=['*'] on internal diagnostics router",
    category: "config",
    severity: "low",
    cwe: "CWE-942",
    cvss: 4.3,
    file: "src/app/main.py",
    line: 44,
    tool: "Config Auditor",
    status: "open",
    description: "Fallback middleware allows wildcard origin when `ALLOWED_ORIGINS` is unset in non-prod configs.",
    evidence: "origins = os.getenv('ALLOWED_ORIGINS', '*').split(',')",
    remediation: "Default to an explicit allowlist of localhost origins and fail closed in production.",
    detectedAt: "2026-12-20T16:18:00Z",
  },
];

export const DEMO_QUALITY_ISSUES: QualityIssue[] = [
  {
    id: "q-001",
    title: "High cyclomatic complexity in webhook dispatcher",
    kind: "complexity",
    severity: "high",
    file: "src/billing/webhook_handler.py",
    line: 42,
    metricLabel: "CC = 24",
    debtMinutes: 180,
    summary: "Single dispatch function handles 9 Stripe event shapes with nested try/except blocks.",
    suggestion: "Replace branching chain with a typed event-handler registry.",
  },
  {
    id: "q-002",
    title: "Duplicated retry backoff logic across three clients",
    kind: "duplication",
    severity: "medium",
    file: "src/integrations/slack_client.py",
    line: 61,
    metricLabel: "84% similar (3 files)",
    debtMinutes: 110,
    summary: "Exponential jitter retry loop is copied verbatim in Slack, Email, and Stripe clients.",
    suggestion: "Extract a shared `with_backoff()` helper in `src/core/retry.py`.",
  },
  {
    id: "q-003",
    title: "Unreachable legacy coupon serializer",
    kind: "dead-code",
    severity: "low",
    file: "src/billing/legacy_coupons.py",
    line: 12,
    metricLabel: "0 callers found",
    debtMinutes: 45,
    summary: "Module has zero inbound references since the v2.1 discount engine migration.",
    suggestion: "Confirm external script absence, then archive or remove.",
  },
  {
    id: "q-004",
    title: "Broad exception swallowing hides upstream 5xx errors",
    kind: "code-smell",
    severity: "high",
    file: "src/jobs/ledger_export.py",
    line: 97,
    metricLabel: "except Exception: pass",
    debtMinutes: 95,
    summary: "Silent catch converts transient database disconnects into empty CSV exports.",
    suggestion: "Catch explicit transient errors, log structured context, and retry with dead-letter fallback.",
  },
  {
    id: "q-005",
    title: "Oversized repository class mixing reads, writes, and formatting",
    kind: "code-smell",
    severity: "medium",
    file: "src/db/repositories/invoice_repo.py",
    line: 1,
    metricLabel: "612 LOC",
    debtMinutes: 210,
    summary: "Combines SQL persistence, CSV formatting, and webhook serialization in one class.",
    suggestion: "Split serialization into a dedicated presenter module.",
  },
];

export const QUALITY_TREND_DATA = [
  { week: "Oct W4", maintainability: 71, complexity: 18.4, coverage: 66, debt: 21.2 },
  { week: "Nov W1", maintainability: 73, complexity: 17.8, coverage: 68, debt: 19.8 },
  { week: "Nov W2", maintainability: 75, complexity: 16.9, coverage: 70, debt: 18.4 },
  { week: "Nov W3", maintainability: 76, complexity: 16.2, coverage: 72, debt: 17.1 },
  { week: "Dec W1", maintainability: 79, complexity: 15.1, coverage: 74, debt: 15.9 },
  { week: "Dec W2", maintainability: 81, complexity: 14.3, coverage: 75, debt: 15.0 },
  { week: "Dec W3", maintainability: 83, complexity: 13.7, coverage: 76, debt: 14.5 },
];

export const DEMO_DEPENDENCIES: DependencyRecord[] = [
  {
    id: "dep-1",
    name: "cryptography",
    ecosystem: "Python",
    currentVersion: "41.0.2",
    latestVersion: "43.0.3",
    isOutdated: true,
    isAbandoned: false,
    vulnerabilities: [
      {
        id: "CVE-2024-26130",
        severity: "high",
        summary: "NULL pointer dereference in PKCS#12 parsing",
        fixedIn: "42.0.4",
      },
    ],
    breakingRisk: "low",
    upgradeNote: "Drop-in upgrade for current Fernet and JWT usage. Verify mTLS fixtures.",
    usedBy: ["src/auth/token_service.py", "src/core/secrets.py"],
    license: "Apache-2.0",
  },
  {
    id: "dep-2",
    name: "fastapi",
    ecosystem: "Python",
    currentVersion: "0.109.2",
    latestVersion: "0.115.6",
    isOutdated: true,
    isAbandoned: false,
    vulnerabilities: [],
    breakingRisk: "low",
    upgradeNote: "Minor lifespan hook warning resolved in 0.115.x.",
    usedBy: ["src/app/main.py", "src/api/routes/*"],
    license: "MIT",
  },
  {
    id: "dep-3",
    name: "sqlalchemy",
    ecosystem: "Python",
    currentVersion: "2.0.25",
    latestVersion: "2.0.36",
    isOutdated: true,
    isAbandoned: false,
    vulnerabilities: [],
    breakingRisk: "none",
    upgradeNote: "Patch-level stability and pool telemetry improvements.",
    usedBy: ["src/db/session.py", "src/db/repositories/*"],
    license: "MIT",
  },
  {
    id: "dep-4",
    name: "python-jose",
    ecosystem: "Python",
    currentVersion: "3.3.0",
    latestVersion: "3.3.0",
    isOutdated: false,
    isAbandoned: true,
    vulnerabilities: [
      {
        id: "GHSA-6c5p-j8vq-pqhj",
        severity: "medium",
        summary: "Algorithm confusion edge case in unpinned EC/HMAC configs",
        fixedIn: "Migrate to PyJWT >= 2.9",
      },
    ],
    breakingRisk: "medium",
    upgradeNote: "Last release >2 years ago. Recommended migration to PyJWT.",
    usedBy: ["src/auth/token_service.py"],
    license: "MIT",
  },
  {
    id: "dep-5",
    name: "pydantic",
    ecosystem: "Python",
    currentVersion: "2.6.1",
    latestVersion: "2.10.3",
    isOutdated: true,
    isAbandoned: false,
    vulnerabilities: [],
    breakingRisk: "low",
    upgradeNote: "Faster schema validation; double-check custom datetime serializers.",
    usedBy: ["src/schemas/*"],
    license: "MIT",
  },
  {
    id: "dep-6",
    name: "redis",
    ecosystem: "Python",
    currentVersion: "5.2.1",
    latestVersion: "5.2.1",
    isOutdated: false,
    isAbandoned: false,
    vulnerabilities: [],
    breakingRisk: "none",
    upgradeNote: "Up to date and aligned with asyncio pool config.",
    usedBy: ["src/auth/revocation.py", "src/core/cache.py"],
    license: "MIT",
  },
];

export const DEMO_CI_RUNS: CiWorkflowRun[] = [
  {
    id: "ci-842",
    workflowName: "backend-tests.yml",
    branch: "fix/retry-idempotency",
    commitSha: "9f42c1a",
    commitMessage: "Handle duplicate Stripe retry payloads in webhook route",
    author: "maya-k",
    status: "failed",
    durationSec: 184,
    triggeredAt: "2026-12-25T00:52:00Z",
    failureSummary:
      "2 integration tests failed: concurrent webhook replay created two ledger rows instead of one.",
    suspectedFiles: ["src/billing/webhook_handler.py", "src/billing/ledger.py"],
    logs: [
      "[00:52:04] Running pytest tests/billing/ -v --maxfail=3",
      "[00:52:31] PASSED tests/billing/test_invoices.py::test_preview_totals",
      "[00:52:48] FAILED tests/billing/test_webhook_idempotency.py::test_concurrent_retry",
      "           AssertionError: Expected 1 LedgerEntry, found 2 (inv_402)",
      "[00:53:02] FAILED tests/billing/test_webhook_idempotency.py::test_replay_after_timeout",
      "           IntegrityError not raised before ledger.record_charge()",
      "[00:53:04] Process exited with code 1",
    ],
    suggestedRemediation:
      "Apply Patch fix-001 to reserve the idempotency key inside an atomic DB transaction before charging.",
    relatedInvestigationId: "inv-001",
  },
  {
    id: "ci-841",
    workflowName: "security-audit.yml",
    branch: "main",
    commitSha: "6b18e04",
    commitMessage: "Update invoice export schedule and alert threshold",
    author: "d-patel",
    status: "failed",
    durationSec: 92,
    triggeredAt: "2026-12-24T19:15:00Z",
    failureSummary:
      "Gitleaks flagged 1 hardcoded test signing secret and OSV-Scanner reported 1 high CVE in cryptography.",
    suspectedFiles: ["scripts/seed_webhooks.py", "requirements.txt"],
    logs: [
      "[19:15:11] Semgrep ruleset: p/python, p/owasp-top-ten — 1 medium warning",
      "[19:15:44] Gitleaks scan complete — 1 secret detected in scripts/seed_webhooks.py:18",
      "[19:16:28] OSV-Scanner: cryptography==41.0.2 matches CVE-2024-26130 (HIGH)",
      "[19:16:32] Security gate exited with status 1",
    ],
    suggestedRemediation:
      "Replace the fixture literal with an env var reference and bump cryptography to 42.0.4+.",
  },
  {
    id: "ci-840",
    workflowName: "backend-tests.yml",
    branch: "main",
    commitSha: "3a0d912",
    commitMessage: "Standardize tax rounding on Decimal ROUND_HALF_UP",
    author: "s-chen",
    status: "passed",
    durationSec: 171,
    triggeredAt: "2026-12-23T15:04:00Z",
  },
  {
    id: "ci-839",
    workflowName: "docker-build.yml",
    branch: "release/v2.4",
    commitSha: "2f90ab7",
    commitMessage: "Pin base image digest for reproducible builds",
    author: "maya-k",
    status: "passed",
    durationSec: 146,
    triggeredAt: "2026-12-22T22:18:00Z",
  },
];

export const DEMO_FIX_PATCHES: FixPatch[] = [
  {
    id: "fix-001",
    investigationId: "inv-001",
    title: "Reserve webhook idempotency key atomically before ledger charge",
    file: "src/billing/webhook_handler.py",
    language: "python",
    status: "awaiting-review",
    agentName: "Fix Agent",
    createdAt: "2026-12-25T00:48:00Z",
    confidence: 94,
    summary:
      "Moves WebhookEvent insertion ahead of ledger settlement inside the same database transaction, catching IntegrityError on concurrent retries.",
    explanation: [
      "Inserts a pending `WebhookEvent(external_id=event.id, processed=False)` row and flushes immediately to acquire the unique index lock.",
      "If a parallel delivery hits the unique constraint, rolls back cleanly and returns `{\"status\": \"ignored\", \"reason\": \"duplicate\"}`.",
      "Passes the active session into `ledger.record_charge(..., session=db)` so the ledger write and `processed=True` flag commit together.",
    ],
    originalCode: `async def handle_payment_succeeded(event: StripeEvent, db: Session):
    existing = (
        db.query(WebhookEvent)
        .filter_by(external_id=event.id)
        .first()
    )
    if existing and existing.processed:
        return {"status": "ignored"}

    result = ledger.record_charge(
        invoice_id=event.invoice_id,
        amount_cents=event.amount,
    )
    db.add(WebhookEvent(external_id=event.id, processed=True))
    db.commit()
    return {"status": "processed", "charge_id": result.id}`,
    proposedCode: `from sqlalchemy.exc import IntegrityError

async def handle_payment_succeeded(event: StripeEvent, db: Session):
    record = WebhookEvent(external_id=event.id, processed=False)
    try:
        db.add(record)
        db.flush()  # acquires unique constraint lock before side effects
    except IntegrityError:
        db.rollback()
        return {"status": "ignored", "reason": "duplicate"}

    result = ledger.record_charge(
        invoice_id=event.invoice_id,
        amount_cents=event.amount,
        session=db,
    )
    record.processed = True
    db.commit()
    return {"status": "processed", "charge_id": result.id}`,
    generatedTests: `def test_concurrent_webhook_retry_bills_once(db_session, sample_invoice):
    event = StripeEvent(id="evt_9f2a", invoice_id=sample_invoice.id, amount=4900)

    r1, r2 = run_concurrent(
        lambda: handle_payment_succeeded(event, new_session()),
        lambda: handle_payment_succeeded(event, new_session()),
    )

    statuses = sorted([r1["status"], r2["status"]])
    assert statuses == ["ignored", "processed"]
    assert db_session.query(LedgerEntry).filter_by(invoice_id=sample_invoice.id).count() == 1`,
    testResults: {
      suite: "pytest tests/billing/ (Demo sandbox preview)",
      passed: 18,
      failed: 0,
      durationMs: 1420,
      items: [
        { name: "test_concurrent_webhook_retry_bills_once", status: "passed", durationMs: 312 },
        { name: "test_replay_after_timeout_is_ignored", status: "passed", durationMs: 198 },
        { name: "test_ledger_rollback_clears_pending_event", status: "passed", durationMs: 244 },
        { name: "test_distinct_events_process_normally", status: "passed", durationMs: 165 },
      ],
    },
    regressionChecks: [
      { name: "Invoice settlement contract", status: "passed", detail: "Response shape unchanged for processed events." },
      { name: "Ledger transaction boundary", status: "passed", detail: "Single commit covers both charge and event lock." },
      { name: "Webhook retry latency", status: "passed", detail: "P95 within +4ms of baseline." },
    ],
    linesAdded: 12,
    linesRemoved: 7,
  },
  {
    id: "fix-002",
    investigationId: "inv-002",
    title: "Enforce revocation check on expired-access refresh fallback",
    file: "src/auth/token_service.py",
    language: "python",
    status: "awaiting-review",
    agentName: "Fix Agent",
    createdAt: "2026-12-24T21:30:00Z",
    confidence: 91,
    summary:
      "Ensures `revocation_store.is_revoked(jti)` is verified before issuing a rotated pair inside the `ExpiredSignatureError` handler.",
    explanation: [
      "Extracts `jti` from the validated refresh token claims.",
      "Rejects revoked or missing `jti` values with `401 Unauthorized` before calling `issue_token_pair()`.",
      "Adds audit logging for rejected rotation attempts.",
    ],
    originalCode: `def refresh_session(access_token: str, refresh_token: str):
    try:
        claims = decode_token(access_token)
        return issue_token_pair(claims["sub"])
    except ExpiredSignatureError:
        claims = jwt.decode(
            refresh_token,
            key,
            options={"verify_exp": True},
        )
        return issue_token_pair(claims["sub"])`,
    proposedCode: `async def refresh_session(access_token: str, refresh_token: str):
    try:
        claims = decode_token(access_token)
        return issue_token_pair(claims["sub"])
    except ExpiredSignatureError:
        claims = jwt.decode(
            refresh_token,
            key,
            algorithms=["HS256"],
            options={"verify_exp": True},
        )
        jti = claims.get("jti")
        if not jti or await revocation_store.is_revoked(jti):
            raise UnauthorizedError("Refresh token revoked")
        return issue_token_pair(claims["sub"])`,
    generatedTests: `async def test_revoked_refresh_rejected_after_access_expiry(revocation_store):
    pair = issue_token_pair("usr_101")
    await revocation_store.revoke(pair.refresh_jti)
    with pytest.raises(UnauthorizedError):
        await refresh_session(expired_access(pair), pair.refresh_token)`,
    testResults: {
      suite: "pytest tests/auth/ (Demo sandbox preview)",
      passed: 14,
      failed: 0,
      durationMs: 980,
      items: [
        { name: "test_revoked_refresh_rejected_after_access_expiry", status: "passed", durationMs: 210 },
        { name: "test_active_refresh_rotates_normally", status: "passed", durationMs: 145 },
      ],
    },
    regressionChecks: [
      { name: "Standard login & refresh flow", status: "passed", detail: "Active sessions rotate seamlessly." },
      { name: "Algorithm pinning check", status: "passed", detail: "Explicit HS256 enforcement blocks none-alg." },
    ],
    linesAdded: 7,
    linesRemoved: 2,
  },
  {
    id: "fix-003",
    investigationId: "inv-004",
    title: "Use Decimal ROUND_HALF_UP for invoice tax preview",
    file: "src/billing/tax_calculator.py",
    language: "python",
    status: "verified",
    agentName: "Fix Agent",
    createdAt: "2026-12-23T18:55:00Z",
    confidence: 97,
    summary: "Aligns tax preview rounding mode with the ledger settlement module.",
    explanation: [
      "Removes intermediate floating-point conversion.",
      "Applies `Decimal.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)` consistently.",
    ],
    originalCode: `def calculate_tax(subtotal_cents: int, tax_rate: str) -> float:
    return round((subtotal_cents / 100) * float(tax_rate), 2)`,
    proposedCode: `from decimal import Decimal, ROUND_HALF_UP

def calculate_tax(subtotal_cents: int, tax_rate: str) -> Decimal:
    subtotal = Decimal(subtotal_cents) / Decimal(100)
    return (subtotal * Decimal(tax_rate)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)`,
    generatedTests: `def test_tax_rounding_matches_ledger():
    assert str(calculate_tax(1005, "0.075")) == "0.75"`,
    testResults: {
      suite: "pytest tests/billing/test_tax_rounding.py",
      passed: 9,
      failed: 0,
      durationMs: 410,
      items: [
        { name: "test_tax_rounding_matches_ledger", status: "passed", durationMs: 42 },
      ],
    },
    regressionChecks: [
      { name: "Invoice PDF parity", status: "passed", detail: "0 drift across 250 historical invoices." },
    ],
    linesAdded: 4,
    linesRemoved: 2,
    prNumber: 118,
  },
];

export const DEMO_PULL_REQUESTS: PullRequestItem[] = [
  {
    id: "pr-124",
    number: 124,
    title: "feat(billing): enforce atomic webhook idempotency guard",
    author: "maya-k",
    branch: "fix/retry-idempotency",
    baseBranch: "main",
    status: "open",
    riskLevel: "medium",
    createdAt: "2026-12-24T22:15:00Z",
    filesChanged: 3,
    additions: 48,
    deletions: 16,
    aiSummary:
      "Tightens webhook concurrency safety by reserving `external_id` prior to settlement. Ready once transaction session forwarding is added to `ledger.record_charge`.",
    potentialBugs: [
      "Retry helper still commits `ledger.record_charge` on an independent session in line 118.",
    ],
    missingTests: [
      "Missing assertion verifying pending `WebhookEvent` rolls back if `ledger.record_charge` raises.",
    ],
    suggestedImprovements: [
      "Add structured metric counter `webhook_duplicate_ignored_total` for observability.",
    ],
    linkedFixId: "fix-001",
  },
  {
    id: "pr-121",
    number: 121,
    title: "chore(export): migrate CSV header mapping to v2 schema",
    author: "d-patel",
    branch: "feat/csv-v2",
    baseBranch: "main",
    status: "changes-requested",
    riskLevel: "high",
    createdAt: "2026-12-23T14:02:00Z",
    filesChanged: 5,
    additions: 112,
    deletions: 64,
    aiSummary:
      "Updates export schema cleanly, but retains unbounded `asyncio.gather` fan-out that triggers pool exhaustion under load.",
    potentialBugs: [
      "Silent `except Exception: pass` block on line 97 masks failed tenant exports.",
    ],
    missingTests: [
      "No regression check for empty tenant result sets.",
    ],
    suggestedImprovements: [
      "Introduce `asyncio.Semaphore(8)` alongside the schema change.",
    ],
  },
  {
    id: "pr-118",
    number: 118,
    title: "fix(tax): unify Decimal ROUND_HALF_UP calculation",
    author: "s-chen",
    branch: "fix/tax-rounding",
    baseBranch: "main",
    status: "approved",
    riskLevel: "low",
    createdAt: "2026-12-22T18:40:00Z",
    filesChanged: 2,
    additions: 24,
    deletions: 11,
    aiSummary: "Clean, minimal fix aligned with ledger precision rules. All verification checks passed.",
    potentialBugs: [],
    missingTests: [],
    suggestedImprovements: ["Document Decimal return type in OpenAPI invoice preview schema."],
    linkedFixId: "fix-003",
  },
];

export const DEMO_MEMORY_ENTRIES: MemoryEntry[] = [
  {
    id: "mem-001",
    kind: "decision",
    title: "All monetary math must use integer cents or Decimal ROUND_HALF_UP",
    summary:
      "Architectural decision after the Q3 rounding discrepancy: float arithmetic is forbidden across billing and invoice endpoints.",
    outcome: "Enforced by Quality Agent rule TR-DEC-04",
    tags: ["billing", "decimal", "architecture"],
    files: ["src/billing/tax_calculator.py", "src/billing/ledger.py"],
    recordedAt: "2026-10-14T12:00:00Z",
    author: "Architecture Team",
    relevanceNote: "Matched automatically during Investigation inv-004.",
  },
  {
    id: "mem-002",
    kind: "accepted-fix",
    title: "Pinned explicit JWT HS256 algorithm in access middleware",
    summary:
      "Accepted Patch fix-088 after Auth Auditor caught implicit algorithm acceptance in token parsing.",
    outcome: "Merged via PR #94 — 0 regressions",
    tags: ["auth", "security", "jwt"],
    files: ["src/auth/middleware.py"],
    recordedAt: "2026-11-08T16:40:00Z",
    author: "maya-k",
    relevanceNote: "Used as convention template for Patch fix-002.",
  },
  {
    id: "mem-003",
    kind: "rejected-recommendation",
    title: "Rejected replacing SQLAlchemy ORM with raw asyncpg in ledger module",
    summary:
      "Suggested for marginal latency gain, but declined to keep transactional unit-of-work semantics consistent across the backend.",
    outcome: "Declined — maintainability trade-off too high",
    tags: ["database", "orm", "performance"],
    files: ["src/billing/ledger.py"],
    recordedAt: "2026-11-29T09:20:00Z",
    author: "d-patel",
    relevanceNote: "Prevents future agents from proposing ORM rewrites for pool tuning.",
  },
  {
    id: "mem-004",
    kind: "investigation",
    title: "Redis connection churn after idle container recycle",
    summary:
      "Traced intermittent 502 spikes to missing `health_check_interval=30` on the shared Redis connection pool.",
    outcome: "Resolved in commit 8c19e10",
    tags: ["redis", "infra", "resilience"],
    files: ["src/core/cache.py"],
    recordedAt: "2026-12-06T14:55:00Z",
    author: "CI Agent",
    relevanceNote: "Referenced when profiling auth revocation store latency.",
  },
];

export const DEMO_AGENT_ACTIVITIES: AgentActivityRecord[] = [
  {
    id: "ag-orchestrator",
    name: "Orchestrator Agent",
    role: "Coordinates investigation plan and verification gates",
    status: "active",
    objective: "Triage webhook retry storm and coordinate patch verification",
    currentTask: "Waiting for human review on Patch fix-001",
    progress: 86,
    durationSec: 142,
    tools: ["LangGraph", "Task Router", "Memory Lookup"],
    findingsCount: 5,
    emblem: "cone",
    trace: [
      { timestamp: "00:46:02", level: "OK", message: "Loaded repository context for traceroot-demo/backend-service@main" },
      { timestamp: "00:46:08", level: "OK", message: "Dispatched Bug Hunter, Security, and CI agents in parallel" },
      { timestamp: "00:48:11", level: "NOTE", message: "Consolidated root cause evidence chain for inv-001" },
      { timestamp: "00:48:24", level: "RUN", message: "Holding PR creation gate until developer approval" },
    ],
  },
  {
    id: "ag-bug-hunter",
    name: "Bug Hunter Agent",
    role: "Detects logic defects and traces causal root paths",
    status: "completed",
    objective: "Isolate duplicate charge trigger in billing webhooks",
    currentTask: "Completed root cause trace for inv-001",
    progress: 100,
    durationSec: 38,
    tools: ["Tree-sitter", "Call Graph", "Git Blame"],
    findingsCount: 2,
    parentId: "ag-orchestrator",
    emblem: "leaf",
    trace: [
      { timestamp: "00:46:10", level: "OK", message: "Parsed AST for src/billing/webhook_handler.py (214 lines)" },
      { timestamp: "00:46:24", level: "WARN", message: "Non-atomic read/write boundary detected on WebhookEvent" },
      { timestamp: "00:46:48", level: "OK", message: "Confirmed concurrent race window via Pytest reproduction" },
    ],
  },
  {
    id: "ag-security",
    name: "Security Agent",
    role: "Scans for vulnerabilities, exposed secrets, and auth gaps",
    status: "active",
    objective: "Audit token rotation paths and staging scripts",
    currentTask: "Cross-referencing CVE-2024-26130 call reachability",
    progress: 72,
    durationSec: 64,
    tools: ["Semgrep", "Gitleaks", "OSV-Scanner"],
    findingsCount: 5,
    parentId: "ag-orchestrator",
    emblem: "seed",
    trace: [
      { timestamp: "00:46:11", level: "OK", message: "Gitleaks scanned 148 files and 240 commits" },
      { timestamp: "00:46:39", level: "WARN", message: "Flagged hardcoded staging secret in scripts/seed_webhooks.py:18" },
      { timestamp: "00:47:05", level: "RUN", message: "Checking PKCS#12 parsing exposure in src/core/secrets.py" },
    ],
  },
  {
    id: "ag-fix",
    name: "Fix Agent",
    role: "Drafts minimal sandboxed patches with rationale",
    status: "completed",
    objective: "Prepare atomic idempotency fix for inv-001",
    currentTask: "Patch fix-001 awaiting developer sign-off",
    progress: 100,
    durationSec: 29,
    tools: ["AST Patcher", "Diff Formatter"],
    findingsCount: 2,
    parentId: "ag-bug-hunter",
    emblem: "branch",
    trace: [
      { timestamp: "00:47:15", level: "OK", message: "Generated minimal patch touching 12 added / 7 removed lines" },
      { timestamp: "00:47:44", level: "OK", message: "Handed patch off to Verification Agent sandbox" },
    ],
  },
  {
    id: "ag-verification",
    name: "Verification Agent",
    role: "Executes tests and regression checks inside Docker",
    status: "waiting",
    objective: "Re-verify fix-002 after developer edits",
    currentTask: "Idle — ready for next verification trigger",
    progress: 100,
    durationSec: 18,
    tools: ["Docker Sandbox", "Pytest"],
    findingsCount: 0,
    parentId: "ag-fix",
    emblem: "root",
    trace: [
      { timestamp: "00:48:02", level: "OK", message: "Executed 18/18 billing tests in isolated container" },
      { timestamp: "00:48:18", level: "OK", message: "0 regression warnings across downstream contracts" },
    ],
  },
  {
    id: "ag-ci",
    name: "CI Agent",
    role: "Diagnoses GitHub Actions failures and flaky suites",
    status: "active",
    objective: "Correlate QueuePool timeout with recent export PR",
    currentTask: "Inspecting asyncio gather batching in ledger_export.py",
    progress: 54,
    durationSec: 47,
    tools: ["GitHub Actions API", "Log Parser"],
    findingsCount: 2,
    parentId: "ag-orchestrator",
    emblem: "spore",
    trace: [
      { timestamp: "00:47:20", level: "OK", message: "Fetched logs for workflow run ci-842 and ci-841" },
      { timestamp: "00:47:51", level: "RUN", message: "Comparing pool utilization against PR #121 diff" },
    ],
  },
];

export const DEMO_FILE_TREE: FileTreeNode[] = [
  {
    path: "src",
    name: "src",
    type: "dir",
    children: [
      {
        path: "src/app",
        name: "app",
        type: "dir",
        children: [
          {
            path: "src/app/main.py",
            name: "main.py",
            type: "file",
            language: "python",
            risk: "low",
            dependencies: ["src/api/routes/webhooks.py", "src/api/routes/auth.py", "src/core/config.py"],
            dependents: ["Dockerfile"],
            symbols: [
              { name: "create_app", kind: "function", line: 18 },
              { name: "health_check", kind: "function", line: 54 },
            ],
            content: `from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os

from src.api.routes import auth, invoices, webhooks

def create_app() -> FastAPI:
    app = FastAPI(title="TraceRoot Demo Backend", version="2.4.0")

    # NOTE: Fallback wildcard flagged by Config Auditor (sec-005)
    origins = os.getenv("ALLOWED_ORIGINS", "*").split(",")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth.router, prefix="/v1/auth")
    app.include_router(invoices.router, prefix="/v1/invoices")
    app.include_router(webhooks.router, prefix="/v1/webhooks")
    return app

app = create_app()

@app.get("/health")
def health_check():
    return {"status": "ok", "version": "2.4.0"}`,
          },
        ],
      },
      {
        path: "src/billing",
        name: "billing",
        type: "dir",
        children: [
          {
            path: "src/billing/webhook_handler.py",
            name: "webhook_handler.py",
            type: "file",
            language: "python",
            risk: "critical",
            dependencies: ["src/billing/ledger.py", "src/db/models/webhook_event.py"],
            dependents: ["src/api/routes/webhooks.py", "tests/billing/test_webhook_idempotency.py"],
            symbols: [
              { name: "dispatch_event", kind: "function", line: 42 },
              { name: "handle_payment_succeeded", kind: "function", line: 68 },
            ],
            content: `from sqlalchemy.orm import Session
from src.billing import ledger
from src.db.models.webhook_event import WebhookEvent

async def dispatch_event(event, db: Session):
    if event.type == "payment_intent.succeeded":
        return await handle_payment_succeeded(event, db)
    if event.type == "invoice.payment_failed":
        return await handle_payment_failed(event, db)
    return {"status": "unhandled"}

async def handle_payment_succeeded(event, db: Session):
    existing = (
        db.query(WebhookEvent)
        .filter_by(external_id=event.id)
        .first()
    )
    if existing and existing.processed:
        return {"status": "ignored"}

    # ROOT CAUSE (inv-001): side effect executes before idempotency lock
    result = ledger.record_charge(
        invoice_id=event.invoice_id,
        amount_cents=event.amount,
    )
    db.add(WebhookEvent(external_id=event.id, processed=True))
    db.commit()
    return {"status": "processed", "charge_id": result.id}`,
          },
          {
            path: "src/billing/ledger.py",
            name: "ledger.py",
            type: "file",
            language: "python",
            risk: "high",
            dependencies: ["src/db/session.py", "src/billing/tax_calculator.py"],
            dependents: ["src/billing/webhook_handler.py", "src/jobs/ledger_export.py"],
            symbols: [
              { name: "LedgerEntry", kind: "class", line: 12 },
              { name: "record_charge", kind: "function", line: 48 },
            ],
            content: `from src.db.session import SessionLocal
from src.db.models.ledger import LedgerEntry

def record_charge(invoice_id: str, amount_cents: int, session=None):
    """Persist an immutable ledger charge entry."""
    own_session = session is None
    tx = session or SessionLocal()
    try:
        entry = LedgerEntry(
            invoice_id=invoice_id,
            amount_cents=amount_cents,
            currency="USD",
        )
        tx.add(entry)
        if own_session:
            tx.commit()
            tx.refresh(entry)
        return entry
    finally:
        if own_session:
            tx.close()`,
          },
          {
            path: "src/billing/tax_calculator.py",
            name: "tax_calculator.py",
            type: "file",
            language: "python",
            risk: "medium",
            dependencies: [],
            dependents: ["src/billing/ledger.py", "src/api/routes/invoices.py"],
            symbols: [{ name: "calculate_tax", kind: "function", line: 38 }],
            content: `from decimal import Decimal, ROUND_HALF_UP

def calculate_tax(subtotal_cents: int, tax_rate: str) -> Decimal:
    """Compute exact invoice tax matching ledger settlement."""
    subtotal = Decimal(subtotal_cents) / Decimal(100)
    return (subtotal * Decimal(tax_rate)).quantize(
        Decimal("0.01"),
        rounding=ROUND_HALF_UP,
    )`,
          },
        ],
      },
      {
        path: "src/auth",
        name: "auth",
        type: "dir",
        children: [
          {
            path: "src/auth/token_service.py",
            name: "token_service.py",
            type: "file",
            language: "python",
            risk: "critical",
            dependencies: ["src/auth/revocation.py", "src/core/config.py"],
            dependents: ["src/api/routes/auth.py", "src/auth/middleware.py"],
            symbols: [
              { name: "issue_token_pair", kind: "function", line: 32 },
              { name: "refresh_session", kind: "function", line: 132 },
            ],
            content: `from jose import jwt, ExpiredSignatureError

def issue_token_pair(subject: str) -> dict:
    # Issues access (15m) and refresh (7d) JWT pair
    return {"subject": subject, "access_token": "...", "refresh_token": "..."}

def refresh_session(access_token: str, refresh_token: str):
    try:
        claims = decode_token(access_token)
        return issue_token_pair(claims["sub"])
    except ExpiredSignatureError:
        # FINDING (inv-002 / sec-001): misses revocation_store check
        claims = jwt.decode(
            refresh_token,
            key="env:JWT_SECRET",
            options={"verify_exp": True},
        )
        return issue_token_pair(claims["sub"])`,
          },
        ],
      },
      {
        path: "src/jobs",
        name: "jobs",
        type: "dir",
        children: [
          {
            path: "src/jobs/ledger_export.py",
            name: "ledger_export.py",
            type: "file",
            language: "python",
            risk: "high",
            dependencies: ["src/db/session.py", "src/billing/ledger.py"],
            dependents: [],
            symbols: [
              { name: "run_nightly_export", kind: "function", line: 48 },
              { name: "export_tenant", kind: "function", line: 72 },
            ],
            content: `import asyncio

async def run_nightly_export(active_tenants):
    # FINDING (inv-003): unbounded gather exhausts QueuePool(20)
    await asyncio.gather(*[export_tenant(t.id) for t in active_tenants])

async def export_tenant(tenant_id: str):
    try:
        return await write_csv_stream(tenant_id)
    except Exception:
        # CODE SMELL (q-004): swallows transient DB errors silently
        pass`,
          },
        ],
      },
    ],
  },
  {
    path: "requirements.txt",
    name: "requirements.txt",
    type: "file",
    language: "text",
    risk: "high",
    dependencies: [],
    dependents: ["Dockerfile"],
    content: `fastapi==0.109.2
sqlalchemy==2.0.25
pydantic==2.6.1
cryptography==41.0.2  # CVE-2024-26130 (fix: >=42.0.4)
python-jose==3.3.0    # Deprecated — migrate to PyJWT
redis==5.2.1
pytest==8.3.4`,
  },
];

export const DEMO_DOCS: DocEntry[] = [
  {
    id: "doc-1",
    title: "Service Architecture Overview",
    path: "docs/architecture.md",
    kind: "existing",
    coverage: 88,
    lastUpdated: "2026-12-18T11:00:00Z",
    summary: "High-level component layout covering API gateway, billing engine, auth, and Postgres ledger.",
    markdown: `# Backend Service Architecture

The service is organized around four domain boundaries:
- **API Routes** (\`src/api/routes\`) validate incoming payloads and delegate to domain services.
- **Billing & Ledger** (\`src/billing\`) own invoice totals, tax rules, and idempotent payment webhooks.
- **Authentication** (\`src/auth\`) issues short-lived access tokens paired with Redis-backed refresh revocation.
- **Background Jobs** (\`src/jobs\`) handle nightly CSV exports and retry cleanup.`,
  },
  {
    id: "doc-2",
    title: "Webhook Idempotency Contract",
    path: "src/billing/webhook_handler.py",
    kind: "missing",
    coverage: 22,
    lastUpdated: "2026-10-02T09:15:00Z",
    summary: "Missing concurrency guarantees, retry error codes, and dead-letter recovery runbook.",
    missingSections: [
      "Transaction boundary & unique lock guarantee",
      "Expected HTTP status codes for duplicate deliveries",
      "Manual reconciliation steps after partial failure",
    ],
    markdown: `# Missing Documentation Detected

TraceRoot identified 3 undocumented operational invariants in \`src/billing/webhook_handler.py\`.`,
  },
  {
    id: "doc-3",
    title: "Token Rotation & Revocation Flow (Generated Draft)",
    path: "docs/generated/auth-token-rotation.md",
    kind: "generated",
    coverage: 96,
    lastUpdated: "2026-12-24T22:00:00Z",
    summary: "Drafted by Documentation Agent from AST symbols and Security Agent findings.",
    markdown: `# Token Rotation & Revocation Flow

> Draft generated from \`src/auth/token_service.py\` and \`src/auth/revocation.py\`. Review before committing.

## Rotation Sequence
1. Validate incoming access token signature and expiry.
2. When expired, verify the refresh token signature using pinned \`HS256\`.
3. Confirm the refresh token's \`jti\` is **not** present in \`revocation_store\`.
4. Issue a fresh token pair and record the rotated timestamp.`,
  },
];

export const DEMO_ACTIVITY_EVENTS: ActivityEvent[] = [
  {
    id: "act-1",
    type: "scan",
    title: "Full repository intelligence scan completed",
    meta: "commit 9f42c1a · 148 files · 42s",
    timestamp: "2026-12-25T01:12:00Z",
    href: "/app/history",
  },
  {
    id: "act-2",
    type: "issue",
    title: "Root cause traced for duplicate invoice charges",
    meta: "inv-001 · Bug Hunter Agent · 94% confidence",
    timestamp: "2026-12-25T00:48:00Z",
    href: "/app/investigations/inv-001",
  },
  {
    id: "act-3",
    type: "pr",
    title: "PR #124 reviewed: atomic webhook idempotency guard",
    meta: "maya-k · 1 potential bug · 1 missing test",
    timestamp: "2026-12-24T22:18:00Z",
    href: "/app/pull-requests",
  },
  {
    id: "act-4",
    type: "commit",
    title: "Commit 6b18e04 triggered security gate failure",
    meta: "Gitleaks + OSV-Scanner · 2 alerts",
    timestamp: "2026-12-24T19:16:00Z",
    href: "/app/cicd",
  },
  {
    id: "act-5",
    type: "change",
    title: "Tax rounding fix verified with 0 ledger drift",
    meta: "fix-003 · PR #118 approved",
    timestamp: "2026-12-23T19:00:00Z",
    href: "/app/fix-studio",
  },
];

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Patch ready for review: inv-001",
    detail: "Fix Agent prepared an atomic idempotency guard. Awaiting your approval.",
    timestamp: "2026-12-25T00:48:00Z",
    severity: "critical",
    read: false,
    href: "/app/fix-studio",
  },
  {
    id: "notif-2",
    title: "Security finding: Auth revocation bypass",
    detail: "Refresh rotation skips Redis check on ExpiredSignatureError.",
    timestamp: "2026-12-24T21:10:00Z",
    severity: "high",
    read: false,
    href: "/app/security",
  },
  {
    id: "notif-3",
    title: "CI workflow failed on fix/retry-idempotency",
    detail: "backend-tests.yml exited with 2 failed idempotency tests.",
    timestamp: "2026-12-25T00:53:00Z",
    severity: "medium",
    read: true,
    href: "/app/cicd",
  },
];

export const DEMO_HISTORY: HistoryRecord[] = [
  {
    id: "h-1",
    timestamp: "2026-12-25T01:12:00Z",
    category: "scan",
    title: "Repository scan completed (health 81/100)",
    actor: "Repository Agent",
    commitSha: "9f42c1a",
    result: "148 files indexed, 2 fewer issues vs previous scan",
  },
  {
    id: "h-2",
    timestamp: "2026-12-25T00:48:00Z",
    category: "fix",
    title: "Drafted Patch fix-001 for webhook race condition",
    actor: "Fix Agent",
    commitSha: "9f42c1a",
    result: "Awaiting human approval (18/18 preview tests passed)",
  },
  {
    id: "h-3",
    timestamp: "2026-12-24T21:10:00Z",
    category: "investigation",
    title: "Completed root cause trace for inv-002",
    actor: "Security Agent",
    commitSha: "6b18e04",
    result: "High severity · CWE-613 confirmed",
  },
  {
    id: "h-4",
    timestamp: "2026-12-23T19:00:00Z",
    category: "pr",
    title: "PR #118 tax rounding fix approved",
    actor: "s-chen",
    commitSha: "3a0d912",
    result: "Verified — 0 rounding drift across 250 invoices",
  },
  {
    id: "h-5",
    timestamp: "2026-12-20T11:30:00Z",
    category: "config",
    title: "Enabled Gitleaks & OSV-Scanner gates in demo policy",
    actor: "Workspace Settings",
    result: "Policy updated",
  },
];

export const ARCHITECTURE_NODES: Node<ArchitectureNodeData>[] = [
  {
    id: "gateway",
    type: "botanical",
    position: { x: 360, y: 20 },
    data: {
      label: "FastAPI Gateway",
      path: "src/app/main.py",
      kind: "gateway",
      risk: "low",
      health: 89,
      lines: 214,
      functionsCount: 6,
      summary: "Entry router configuring CORS, lifespan hooks, and versioned domain routers.",
      issuesCount: 1,
      dependencies: ["api-auth", "api-billing", "api-invoices"],
    },
  },
  {
    id: "api-auth",
    type: "botanical",
    position: { x: 70, y: 155 },
    data: {
      label: "Auth Token Service",
      path: "src/auth/token_service.py",
      kind: "service",
      risk: "critical",
      health: 64,
      lines: 342,
      functionsCount: 14,
      summary: "JWT signing, refresh rotation, and revocation verification boundary.",
      issuesCount: 2,
      dependencies: ["redis-store"],
    },
  },
  {
    id: "api-billing",
    type: "botanical",
    position: { x: 360, y: 155 },
    data: {
      label: "Webhook Handler",
      path: "src/billing/webhook_handler.py",
      kind: "service",
      risk: "critical",
      health: 61,
      lines: 286,
      functionsCount: 9,
      summary: "Processes Stripe payment callbacks. Active root cause inv-001 lives here.",
      issuesCount: 2,
      dependencies: ["ledger-core", "stripe-ext"],
    },
  },
  {
    id: "api-invoices",
    type: "botanical",
    position: { x: 650, y: 155 },
    data: {
      label: "Invoice & Tax API",
      path: "src/api/routes/invoices.py",
      kind: "module",
      risk: "medium",
      health: 79,
      lines: 398,
      functionsCount: 12,
      summary: "Serves invoice listings, preview calculations, and search queries.",
      issuesCount: 1,
      dependencies: ["ledger-core", "tax-calc"],
    },
  },
  {
    id: "redis-store",
    type: "botanical",
    position: { x: 70, y: 310 },
    data: {
      label: "Redis Revocation",
      path: "src/auth/revocation.py",
      kind: "data",
      risk: "low",
      health: 92,
      lines: 118,
      functionsCount: 5,
      summary: "Stores revoked JWT jti keys with automatic expiry matching refresh TTL.",
      issuesCount: 0,
      dependencies: [],
    },
  },
  {
    id: "ledger-core",
    type: "botanical",
    position: { x: 360, y: 310 },
    data: {
      label: "Ledger Core",
      path: "src/billing/ledger.py",
      kind: "service",
      risk: "high",
      health: 74,
      lines: 428,
      functionsCount: 17,
      summary: "Immutable double-entry charge writer shared by webhooks and export workers.",
      issuesCount: 1,
      dependencies: ["postgres-db", "export-worker"],
    },
  },
  {
    id: "tax-calc",
    type: "botanical",
    position: { x: 650, y: 310 },
    data: {
      label: "Tax Calculator",
      path: "src/billing/tax_calculator.py",
      kind: "module",
      risk: "low",
      health: 95,
      lines: 96,
      functionsCount: 4,
      summary: "Decimal ROUND_HALF_UP tax engine aligned with ledger settlement rules.",
      issuesCount: 0,
      dependencies: [],
    },
  },
  {
    id: "stripe-ext",
    type: "botanical",
    position: { x: 185, y: 465 },
    data: {
      label: "Stripe Webhook Feed",
      path: "external://stripe.com/events",
      kind: "external",
      risk: "low",
      health: 90,
      lines: 0,
      functionsCount: 0,
      summary: "External event source delivering payment_intent and invoice notifications.",
      issuesCount: 0,
      dependencies: [],
    },
  },
  {
    id: "postgres-db",
    type: "botanical",
    position: { x: 400, y: 465 },
    data: {
      label: "PostgreSQL Ledger",
      path: "src/db/session.py",
      kind: "data",
      risk: "medium",
      health: 82,
      lines: 184,
      functionsCount: 8,
      summary: "Primary relational store (QueuePool size 20, overflow 10).",
      issuesCount: 1,
      dependencies: [],
    },
  },
  {
    id: "export-worker",
    type: "botanical",
    position: { x: 620, y: 465 },
    data: {
      label: "Nightly Export Job",
      path: "src/jobs/ledger_export.py",
      kind: "worker",
      risk: "high",
      health: 66,
      lines: 204,
      functionsCount: 7,
      summary: "Streams tenant CSV exports; unbounded gather causes connection spikes.",
      issuesCount: 2,
      dependencies: ["postgres-db"],
    },
  },
];

export const ARCHITECTURE_EDGES: Edge[] = [
  { id: "e-gw-auth", source: "gateway", target: "api-auth", animated: false },
  { id: "e-gw-bill", source: "gateway", target: "api-billing", animated: true, label: "hot path" },
  { id: "e-gw-inv", source: "gateway", target: "api-invoices", animated: false },
  { id: "e-auth-redis", source: "api-auth", target: "redis-store", label: "missed on expiry" },
  { id: "e-bill-ledger", source: "api-billing", target: "ledger-core", animated: true, label: "non-atomic" },
  { id: "e-bill-stripe", source: "api-billing", target: "stripe-ext" },
  { id: "e-inv-ledger", source: "api-invoices", target: "ledger-core" },
  { id: "e-inv-tax", source: "api-invoices", target: "tax-calc" },
  { id: "e-ledger-pg", source: "ledger-core", target: "postgres-db" },
  { id: "e-ledger-exp", source: "ledger-core", target: "export-worker" },
  { id: "e-exp-pg", source: "export-worker", target: "postgres-db", label: "pool pressure" },
];
