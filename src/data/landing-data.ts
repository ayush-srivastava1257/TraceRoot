export interface AgentSpec {
  id: string;
  name: string;
  responsibility: string;
  mode: "Agent workflow" | "Hybrid tool + agent" | "Deterministic tool";
  emblem: "leaf" | "seed" | "cone" | "root" | "branch" | "spore";
  branch: "crown" | "left-upper" | "right-upper" | "left-lower" | "right-lower" | "roots";
}

export const PROBLEM_ITEMS = [
  {
    id: "hours-debugging",
    title: "Hours lost chasing symptoms",
    description:
      "Stack traces point where execution stopped, rarely where the flawed assumption began. Engineers trace logs across five services before locating the real defect.",
    motif: "tangled-root" as const,
  },
  {
    id: "opaque-architecture",
    title: "Architecture outgrows memory",
    description:
      "Undocumented service boundaries, circular imports, and implicit data contracts make every change slower and harder to reason about with confidence.",
    motif: "branching-map" as const,
  },
  {
    id: "hidden-vulnerabilities",
    title: "Silent security exposures",
    description:
      "Overlooked auth checks, stale transitive packages, and leaked configuration values linger unnoticed in branches until an audit or incident surfaces them.",
    motif: "hidden-knot" as const,
  },
  {
    id: "technical-debt",
    title: "Quietly compounding debt",
    description:
      "Duplicated helpers, dead paths, and deeply nested functions accumulate sprint after sprint until routine maintenance feels fragile.",
    motif: "ring-scar" as const,
  },
  {
    id: "unexpected-regressions",
    title: "Surprise regressions",
    description:
      "A two-line edit in a shared utility ripples downstream into unrelated API endpoints, billing jobs, or background workers.",
    motif: "broken-branch" as const,
  },
  {
    id: "ci-failures",
    title: "Opaque CI/CD failures",
    description:
      "Red workflow logs mix flaky test noise, dependency drift, and real breaking changes—forcing developers to manually correlate commits and traces.",
    motif: "severed-root" as const,
  },
];

export const SOLUTION_PANELS = [
  {
    id: "repo-intel",
    title: "Repository Intelligence",
    description:
      "Indexes files, AST symbols, call graphs, and module boundaries into a structured map your team can query in plain language.",
    capabilities: [
      "AST-aware symbol & import indexing",
      "Interactive dependency & architecture maps",
      "Natural-language codebase Q&A with citations",
    ],
    motif: "canopy" as const,
  },
  {
    id: "bug-investigation",
    title: "Bug Investigation",
    description:
      "Follows execution paths downward from visible symptoms to the underlying cause, attaching concrete evidence at every link in the chain.",
    capabilities: [
      "Multi-step root cause tracing",
      "Duplicate issue clustering",
      "Isolated reproduction scripts",
    ],
    motif: "tangled-root" as const,
  },
  {
    id: "security-intel",
    title: "Security Intelligence",
    description:
      "Pairs static scanners, secret detection, and package advisories with contextual agent triage to separate real risk from scanner noise.",
    capabilities: [
      "Semgrep, Gitleaks & OSV-Scanner pipelines",
      "Auth & configuration boundary audits",
      "Exploitability-aware severity triage",
    ],
    motif: "hidden-knot" as const,
  },
  {
    id: "code-quality",
    title: "Code Quality",
    description:
      "Surfaces rising complexity, duplication, dead code, and maintainability drift before they turn clean modules into brittle bottlenecks.",
    capabilities: [
      "Cyclomatic complexity & hotspot scoring",
      "Dead code & duplication detection",
      "Tracked technical debt budgets",
    ],
    motif: "ring-scar" as const,
  },
  {
    id: "autonomous-fixes",
    title: "Autonomous Fixes",
    description:
      "Drafts minimal patches inside isolated sandboxes, writes targeted regression tests, and waits for your explicit approval before opening a PR.",
    capabilities: [
      "Side-by-side diffs & rationale",
      "Generated Pytest & Playwright checks",
      "Human-authorized pull request creation",
    ],
    motif: "sprout" as const,
  },
  {
    id: "engineering-memory",
    title: "Engineering Memory",
    description:
      "Retains past root causes, architectural decisions, accepted patches, and rejected suggestions so TraceRoot learns your repository's conventions.",
    capabilities: [
      "Searchable decision & fix ledger",
      "Historical regression recall",
      "Feedback-informed recommendations",
    ],
    motif: "seed" as const,
  },
];

export const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "CONNECT REPOSITORY",
    summary: "Connect a GitHub repository or start with the interactive demo workspace.",
    detail: "Read-only scoping keeps credentials server-side and respects branch permissions.",
  },
  {
    number: "02",
    title: "UNDERSTAND CODEBASE",
    summary: "TraceRoot analyzes files, dependencies, functions, and architecture.",
    detail: "Tree-sitter parses AST structures into a navigable dependency and symbol graph.",
  },
  {
    number: "03",
    title: "INVESTIGATE",
    summary: "Specialized agents identify and investigate possible problems.",
    detail: "Static tools and reasoning workflows examine issues, PR diffs, and CI logs in parallel.",
  },
  {
    number: "04",
    title: "TRACE ROOT CAUSE",
    summary: "TraceRoot collects evidence and traces affected components.",
    detail: "Every hypothesis is linked directly to exact lines, commits, and dependency paths.",
  },
  {
    number: "05",
    title: "GENERATE FIX",
    summary: "The Fix Agent prepares a patch in an isolated environment.",
    detail: "Changes stay minimal, idiomatic, and scoped to the verified root cause.",
  },
  {
    number: "06",
    title: "VERIFY",
    summary: "Tests and regression checks validate the proposed change.",
    detail: "Targeted unit tests and impacted module checks run in isolated containers.",
  },
  {
    number: "07",
    title: "APPROVE & CREATE PR",
    summary: "The developer reviews and authorizes GitHub pull request creation.",
    detail: "Nothing touches your repository without explicit human sign-off.",
  },
];

export const SPECIALIZED_AGENTS: AgentSpec[] = [
  {
    id: "orchestrator",
    name: "Orchestrator Agent",
    responsibility: "Plans the work and coordinates the other agents",
    mode: "Agent workflow",
    emblem: "cone",
    branch: "crown",
  },
  {
    id: "repository",
    name: "Repository Agent",
    responsibility: "Scans and indexes the repository",
    mode: "Hybrid tool + agent",
    emblem: "root",
    branch: "left-upper",
  },
  {
    id: "architecture",
    name: "Architecture Agent",
    responsibility: "Maps modules and relationships",
    mode: "Hybrid tool + agent",
    emblem: "branch",
    branch: "right-upper",
  },
  {
    id: "bug-hunter",
    name: "Bug Hunter Agent",
    responsibility: "Finds likely defects",
    mode: "Hybrid tool + agent",
    emblem: "leaf",
    branch: "left-upper",
  },
  {
    id: "issue",
    name: "Issue Agent",
    responsibility: "Investigates issues and spots duplicates",
    mode: "Agent workflow",
    emblem: "seed",
    branch: "right-upper",
  },
  {
    id: "security",
    name: "Security Agent",
    responsibility: "Detects vulnerabilities and secrets",
    mode: "Hybrid tool + agent",
    emblem: "cone",
    branch: "left-upper",
  },
  {
    id: "quality",
    name: "Quality Agent",
    responsibility: "Measures complexity and technical debt",
    mode: "Deterministic tool",
    emblem: "leaf",
    branch: "right-upper",
  },
  {
    id: "dependency",
    name: "Dependency Agent",
    responsibility: "Audits packages and upgrades",
    mode: "Deterministic tool",
    emblem: "seed",
    branch: "left-lower",
  },
  {
    id: "ci",
    name: "CI Agent",
    responsibility: "Diagnoses workflow failures",
    mode: "Hybrid tool + agent",
    emblem: "spore",
    branch: "right-lower",
  },
  {
    id: "pr-review",
    name: "PR Review Agent",
    responsibility: "Reviews pull requests",
    mode: "Agent workflow",
    emblem: "leaf",
    branch: "left-lower",
  },
  {
    id: "fix",
    name: "Fix Agent",
    responsibility: "Prepares patches",
    mode: "Agent workflow",
    emblem: "branch",
    branch: "right-lower",
  },
  {
    id: "testing",
    name: "Testing Agent",
    responsibility: "Generates and runs tests",
    mode: "Hybrid tool + agent",
    emblem: "spore",
    branch: "left-lower",
  },
  {
    id: "verification",
    name: "Verification Agent",
    responsibility: "Checks fixes and regressions",
    mode: "Deterministic tool",
    emblem: "cone",
    branch: "right-lower",
  },
  {
    id: "documentation",
    name: "Documentation Agent",
    responsibility: "Finds gaps and writes documentation",
    mode: "Agent workflow",
    emblem: "leaf",
    branch: "roots",
  },
  {
    id: "memory",
    name: "Memory Agent",
    responsibility: "Records decisions and past fixes",
    mode: "Hybrid tool + agent",
    emblem: "seed",
    branch: "roots",
  },
  {
    id: "impact",
    name: "Impact Agent",
    responsibility: "Predicts the effect of changes",
    mode: "Hybrid tool + agent",
    emblem: "root",
    branch: "roots",
  },
];

export const CAPABILITY_CATEGORIES = [
  {
    id: "repository-intelligence",
    name: "Repository Intelligence",
    count: 6,
    summary: "Deep structural indexing, dependency graphs, and natural-language codebase understanding.",
    items: [
      { name: "Repository Deep Scan", desc: "Indexes files, symbols, configs, and commit history incrementally." },
      { name: "Codebase Knowledge Engine", desc: "Combines AST graphs with semantic retrieval for grounded answers." },
      { name: "Architecture Mapper", desc: "Visualizes modules, layers, boundaries, and high-coupling hotspots." },
      { name: "Codebase Q&A", desc: "Answers engineering questions with direct file and line citations." },
      { name: "Dependency Graph", desc: "Traces internal imports and external package call chains." },
      { name: "Repository Comparison", desc: "Highlights architectural divergence across branches or services." },
    ],
  },
  {
    id: "bug-issue-intelligence",
    name: "Bug & Issue Intelligence",
    count: 6,
    summary: "Moves from raw bug reports and stack traces directly to verified root causes.",
    items: [
      { name: "Bug Hunter", desc: "Spots edge-case logic flaws, null paths, and race conditions." },
      { name: "Issue Investigator", desc: "Triages open issues and links them to suspected source modules." },
      { name: "Duplicate Issue Detector", desc: "Groups symptoms that trace back to the same underlying defect." },
      { name: "Root Cause Analyzer", desc: "Produces step-by-step causal chains backed by repository evidence." },
      { name: "Bug Reproduction Engine", desc: "Builds minimal failing scripts inside isolated sandboxes." },
      { name: "Regression Detector", desc: "Flags commits likely to have reintroduced previously resolved bugs." },
    ],
  },
  {
    id: "code-quality",
    name: "Code Quality",
    count: 6,
    summary: "Continuous visibility into structural health, complexity, and maintainability.",
    items: [
      { name: "Technical Debt Analyzer", desc: "Estimates remediation effort across files and modules." },
      { name: "Code Complexity Analyzer", desc: "Tracks cyclomatic and cognitive complexity over time." },
      { name: "Code Duplication Detector", desc: "Identifies repeated logic ready for safe extraction." },
      { name: "Dead Code Detector", desc: "Surfaces unreachable branches, unused exports, and orphaned helpers." },
      { name: "Code Smell Detector", desc: "Catches overly broad handlers, god classes, and tight coupling." },
      { name: "Maintainability Scorer", desc: "Rolls structural signals into a clear module health score." },
    ],
  },
  {
    id: "security-intelligence",
    name: "Security Intelligence",
    count: 6,
    summary: "Deterministic security scanners reinforced with repository-aware risk triage.",
    items: [
      { name: "Vulnerability Scanner", desc: "Detects injection, SSRF, and unsafe deserialization patterns." },
      { name: "Secret Detector", desc: "Scans code and git history for tokens, keys, and credentials." },
      { name: "Dependency Security Scanner", desc: "Matches lockfiles against live vulnerability advisories." },
      { name: "Authentication Auditor", desc: "Reviews middleware, token validation, and permission guards." },
      { name: "Configuration Auditor", desc: "Checks CORS, headers, debug flags, and container defaults." },
      { name: "Security Risk Analyzer", desc: "Prioritizes reachable risks over unexposed library alerts." },
    ],
  },
  {
    id: "dependency-intelligence",
    name: "Dependency Intelligence",
    count: 6,
    summary: "Clear upgrade paths with breaking-change foresight before you bump a version.",
    items: [
      { name: "Package Analyzer", desc: "Inventories direct and transitive dependencies with licenses." },
      { name: "Outdated Dependency Detector", desc: "Tracks version drift across Python and JavaScript ecosystems." },
      { name: "Dependency Conflict Analyzer", desc: "Spots incompatible version constraints early." },
      { name: "Abandoned Package Detector", desc: "Warns when critical libraries go unmaintained." },
      { name: "Upgrade Recommendation Engine", desc: "Suggests minimal safe upgrade sequences." },
      { name: "Upgrade Impact Analyzer", desc: "Predicts which call sites break across major releases." },
    ],
  },
  {
    id: "autonomous-engineering",
    name: "Autonomous Engineering",
    count: 8,
    summary: "Sandboxed patching, verification, and PR review—always gated by human approval.",
    items: [
      { name: "Autonomous Fix Generator", desc: "Produces minimal, idiomatic diffs scoped to the root cause." },
      { name: "Test Generator", desc: "Drafts targeted unit and integration tests for new fixes." },
      { name: "Self-Verification Engine", desc: "Runs checks inside isolated Docker containers." },
      { name: "Patch Comparison", desc: "Presents clean side-by-side diffs with plain-English rationale." },
      { name: "Pull Request Creator", desc: "Opens draft or review-ready PRs only after developer approval." },
      { name: "Automated Code Reviewer", desc: "Reviews incoming PRs for defects, risk, and test gaps." },
      { name: "Missing Change Detector", desc: "Spots companion files, schemas, or docs forgotten in a diff." },
      { name: "CI/CD Failure Investigator", desc: "Reads workflow logs and pinpoints the failing commit or file." },
    ],
  },
  {
    id: "advanced-intelligence",
    name: "Advanced Intelligence",
    count: 8,
    summary: "Long-horizon context across engineering decisions, evolution, and multiple repositories.",
    items: [
      { name: "Change Impact Predictor", desc: "Maps downstream modules affected by a proposed edit." },
      { name: "Regression Risk Predictor", desc: "Scores change risk from coupling, history, and coverage." },
      { name: "Repository Health Monitor", desc: "Tracks longitudinal quality, security, and debt signals." },
      { name: "Documentation Intelligence", desc: "Flags stale guides and undocumented public interfaces." },
      { name: "Documentation Generator", desc: "Drafts concise API, module, and onboarding notes." },
      { name: "Engineering Memory", desc: "Stores accepted fixes, architectural decisions, and rationale." },
      { name: "Repository Evolution Analyzer", desc: "Visualizes churn hotspots and shifting ownership patterns." },
      { name: "Multi-Repository Intelligence", desc: "Follows contracts and shared packages across services." },
    ],
  },
];

export const TECHNOLOGY_NODES = [
  { name: "GitHub API", role: "Source & PR integration", tier: 1 },
  { name: "GitHub Actions", role: "CI/CD workflow traces", tier: 1 },
  { name: "LangGraph", role: "Stateful agent orchestration", tier: 1 },
  { name: "Python", role: "Analysis & service runtime", tier: 1 },
  { name: "FastAPI", role: "Typed backend API layer", tier: 2 },
  { name: "Tree-sitter", role: "Incremental AST parsing", tier: 2 },
  { name: "Semgrep", role: "Static security & rule checks", tier: 2 },
  { name: "Gitleaks", role: "Secret & credential scanning", tier: 2 },
  { name: "OSV-Scanner", role: "Package vulnerability feeds", tier: 2 },
  { name: "Docker", role: "Isolated execution sandboxes", tier: 3 },
  { name: "PostgreSQL", role: "Relational findings store", tier: 3 },
  { name: "Qdrant", role: "Semantic code & memory index", tier: 3 },
  { name: "Pytest", role: "Backend verification suites", tier: 3 },
  { name: "Playwright", role: "End-to-end verification runs", tier: 3 },
];

export const LANDING_STATUS_METRICS = [
  { label: "REPOSITORIES ANALYZED", value: "1,284", note: "Illustrative sample" },
  { label: "AGENTS ACTIVE", value: "16", note: "Specialized workflows" },
  { label: "ISSUES INVESTIGATED", value: "9,412", note: "Illustrative sample" },
  { label: "FIXES VERIFIED", value: "3,108", note: "Illustrative sample" },
];
