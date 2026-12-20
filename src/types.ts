export type LanguageOptionId =
  | 'ts-vitest'
  | 'ts-jest'
  | 'python-pytest'
  | 'go-test'
  | 'rust-cargo'
  | 'php-phpunit';

export interface LanguageOption {
  id: LanguageOptionId;
  label: string;
  shortLabel: string;
  codeLang: 'typescript' | 'python' | 'go' | 'rust' | 'php';
  framework: string;
}

export type AgentKey = 'investigator' | 'reproducer' | 'patcher' | 'tester';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export type ChatTargetAgent = 'all' | AgentKey;

export interface RootCauseResult {
  title: string;
  severity: 'Kritis' | 'Tinggi' | 'Sedang' | 'Rendah';
  errorType: string;
  rootCauseLine: string;
  summary: string;
  dataFlowSteps: string[];
  sideEffects: string[];
  technicalBreakdown: string;
  assumptions: string[];
}

export interface ReproResult {
  filename: string;
  codeLanguage: string;
  runCommand: string;
  explanation: string;
  prerequisites: string[];
  scriptCode: string;
  expectedFailureOutput: string;
}

export interface DiffExplanationItem {
  section: string;
  change: string;
  reason: string;
}

export interface PatchResult {
  filename: string;
  codeLanguage: string;
  patchSummary: string;
  patchedCode: string;
  unifiedDiff: string;
  diffExplanations: DiffExplanationItem[];
  safetyNotes: string[];
}

export interface EdgeCaseItem {
  name: string;
  category: string;
  assertion: string;
}

export interface TestSuiteResult {
  filename: string;
  framework: string;
  codeLanguage: string;
  runCommand: string;
  coverageSummary: string;
  edgeCases: EdgeCaseItem[];
  testSuiteCode: string;
}

export interface InvestigationResults {
  investigator?: RootCauseResult;
  reproducer?: ReproResult;
  patcher?: PatchResult;
  tester?: TestSuiteResult;
}

export interface AgentRuntimeState {
  status: AgentStatus;
  durationMs?: number;
  error?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  agent?: ChatTargetAgent;
  content: string;
  timestamp: string;
  isError?: boolean;
}

export interface BugSampleCase {
  id: string;
  language: LanguageOptionId;
  title: string;
  subtitle: string;
  errorLog: string;
  sourceCode: string;
  extraContext?: string;
}

export interface SavedSession {
  id: string;
  savedAt: string;
  title: string;
  language: LanguageOptionId;
  errorLog: string;
  sourceCode: string;
  extraContext: string;
  results: InvestigationResults;
}
