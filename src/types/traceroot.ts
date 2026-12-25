export type SeverityLevel = "critical" | "high" | "medium" | "low" | "info";

export type InvestigationStatus =
  | "open"
  | "investigating"
  | "root-found"
  | "fix-proposed"
  | "verified"
  | "resolved";

export type AgentStatus = "active" | "idle" | "completed" | "waiting" | "paused";

export type ConnectionMode = "demo" | "connected";

export type AnalysisModuleId =
  | "repository-scan"
  | "architecture"
  | "bug-detection"
  | "security-scan"
  | "code-quality"
  | "dependency-analysis";

export interface Repository {
  id: string;
  name: string;
  fullName: string;
  owner: string;
  description: string;
  language: string;
  defaultBranch: string;
  branches: string[];
  visibility: "private" | "public";
  lastUpdated: string;
  lastScanAt: string;
  healthScore: number;
  filesCount: number;
  linesOfCode: number;
  openIssues: number;
  securityFindings: number;
  techDebtHours: number;
  testCoverage: number;
  mode: ConnectionMode;
  healthBreakdown: {
    codeQuality: number;
    security: number;
    dependencies: number;
    maintainability: number;
    testCoverage: number;
  };
  scanHistory: {
    id: string;
    date: string;
    commitSha: string;
    healthScore: number;
    durationSec: number;
    findingsDelta: number;
    status: "completed" | "partial";
  }[];
}

export interface EvidenceStep {
  id: string;
  stage: "symptom" | "surface-trace" | "dependency-link" | "root-cause" | "verification";
  label: string;
  file: string;
  line: string;
  summary: string;
  snippet: string;
  tool: string;
  confidence: number;
}

export interface Investigation {
  id: string;
  title: string;
  description: string;
  severity: SeverityLevel;
  status: InvestigationStatus;
  confidence: number;
  file: string;
  line: number;
  category: "bug" | "regression" | "security" | "performance" | "ci";
  rootCause: string;
  reproductionStatus: "reproduced" | "intermittent" | "static-confirmed" | "pending";
  reproductionCommand: string;
  suggestedRemediation: string;
  createdAt: string;
  updatedAt: string;
  assignedAgent: string;
  linkedFixId?: string;
  affectedModules: string[];
  evidenceTrail: EvidenceStep[];
}

export interface SecurityFinding {
  id: string;
  title: string;
  category: "vulnerability" | "secret" | "dependency" | "auth" | "config";
  severity: SeverityLevel;
  cwe?: string;
  cvss?: number;
  file: string;
  line: number;
  tool: "Semgrep" | "Gitleaks" | "OSV-Scanner" | "Auth Auditor" | "Config Auditor";
  status: "open" | "triaged" | "fix-ready" | "resolved";
  description: string;
  evidence: string;
  remediation: string;
  detectedAt: string;
}

export interface QualityIssue {
  id: string;
  title: string;
  kind: "complexity" | "duplication" | "dead-code" | "code-smell";
  severity: SeverityLevel;
  file: string;
  line: number;
  metricLabel: string;
  debtMinutes: number;
  summary: string;
  suggestion: string;
}

export interface DependencyRecord {
  id: string;
  name: string;
  ecosystem: "Python" | "Node";
  currentVersion: string;
  latestVersion: string;
  isOutdated: boolean;
  isAbandoned: boolean;
  vulnerabilities: {
    id: string;
    severity: SeverityLevel;
    summary: string;
    fixedIn: string;
  }[];
  breakingRisk: "none" | "low" | "medium" | "high";
  upgradeNote: string;
  usedBy: string[];
  license: string;
}

export interface CiWorkflowRun {
  id: string;
  workflowName: string;
  branch: string;
  commitSha: string;
  commitMessage: string;
  author: string;
  status: "failed" | "passed" | "running";
  durationSec: number;
  triggeredAt: string;
  failureSummary?: string;
  suspectedFiles?: string[];
  logs?: string[];
  suggestedRemediation?: string;
  relatedInvestigationId?: string;
}

export interface FixPatch {
  id: string;
  investigationId: string;
  title: string;
  file: string;
  language: string;
  status: "awaiting-review" | "verified" | "approved" | "rejected" | "pr-opened";
  agentName: string;
  createdAt: string;
  confidence: number;
  summary: string;
  explanation: string[];
  originalCode: string;
  proposedCode: string;
  generatedTests: string;
  testResults: {
    suite: string;
    passed: number;
    failed: number;
    durationMs: number;
    items: { name: string; status: "passed" | "failed"; durationMs: number }[];
  };
  regressionChecks: {
    name: string;
    status: "passed" | "warning" | "pending";
    detail: string;
  }[];
  linesAdded: number;
  linesRemoved: number;
  prNumber?: number;
}

export interface PullRequestItem {
  id: string;
  number: number;
  title: string;
  author: string;
  branch: string;
  baseBranch: string;
  status: "open" | "changes-requested" | "approved" | "draft";
  riskLevel: SeverityLevel;
  createdAt: string;
  filesChanged: number;
  additions: number;
  deletions: number;
  aiSummary: string;
  potentialBugs: string[];
  missingTests: string[];
  suggestedImprovements: string[];
  linkedFixId?: string;
}

export interface MemoryEntry {
  id: string;
  kind: "investigation" | "decision" | "accepted-fix" | "rejected-recommendation";
  title: string;
  summary: string;
  outcome: string;
  tags: string[];
  files: string[];
  recordedAt: string;
  author: string;
  relevanceNote: string;
}

export interface AgentActivityRecord {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  objective: string;
  currentTask: string;
  progress: number;
  durationSec: number;
  tools: string[];
  findingsCount: number;
  parentId?: string;
  emblem: "leaf" | "seed" | "cone" | "root" | "branch" | "spore";
  trace: {
    timestamp: string;
    level: "OK" | "RUN" | "NOTE" | "WARN";
    message: string;
  }[];
}

export interface FileTreeNode {
  path: string;
  name: string;
  type: "dir" | "file";
  language?: string;
  risk?: SeverityLevel;
  children?: FileTreeNode[];
  content?: string;
  symbols?: { name: string; kind: "function" | "class" | "constant"; line: number }[];
  dependencies?: string[];
  dependents?: string[];
}

export interface DocEntry {
  id: string;
  title: string;
  path: string;
  kind: "existing" | "missing" | "generated";
  coverage: number;
  lastUpdated: string;
  summary: string;
  markdown: string;
  missingSections?: string[];
}

export interface ActivityEvent {
  id: string;
  type: "commit" | "pr" | "issue" | "scan" | "change";
  title: string;
  meta: string;
  timestamp: string;
  href: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  severity: SeverityLevel;
  read: boolean;
  href: string;
}

export interface HistoryRecord {
  id: string;
  timestamp: string;
  category: "scan" | "investigation" | "fix" | "pr" | "config";
  title: string;
  actor: string;
  commitSha?: string;
  result: string;
}

export interface ArchitectureNodeData extends Record<string, unknown> {
  label: string;
  path: string;
  kind: "gateway" | "service" | "module" | "data" | "worker" | "external";
  risk: SeverityLevel;
  health: number;
  lines: number;
  functionsCount: number;
  summary: string;
  issuesCount: number;
  dependencies: string[];
}
