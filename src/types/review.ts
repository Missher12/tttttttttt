export type PageId = 'workbench' | 'dashboard' | 'admin' | 'settings';

export type ThemeMode = 'light' | 'dark';

export type ReviewMode = 'fast' | 'deep';

export type Severity = 'high' | 'mid' | 'low';

export type FindingSource = 'rule' | 'llm';

export type FindingState = '' | 'ok' | 'ign' | 'ov';

export interface ReviewRule {
  id: string;
  pattern: string;
  type: string;
  severity: Severity;
  suggestion: string;
  replace: string;
  scenarios: string[];
  hits: number;
}

export interface Finding {
  id: string;
  ruleId?: string;
  start: number;
  end: number;
  quote: string;
  type: string;
  severity: Severity;
  source: FindingSource;
  suggestion: string;
  reason?: string;
  replace?: string;
  file?: string;
  state: FindingState;
}

export interface ReviewStats {
  total: number;
  high: number;
  mid: number;
  low: number;
  chars: number;
  rule: number;
  llm: number;
}

export interface ReviewResult {
  id: string;
  ts: string;
  kind: 'text' | 'file' | 'image' | 'video';
  scenario: string;
  mode: ReviewMode;
  filename?: string;
  text: string;
  findings: Finding[];
  stats: ReviewStats;
  tookMs: number;
  llmError?: string;
  imagePreviewUrl?: string;
  imageText?: string;
}

export interface UsageRecord {
  id: string;
  ts: string;
  kind: string;
  scenario: string;
  filename: string;
  chars: number;
  total: number;
  high: number;
  mid: number;
  low: number;
  rule: number;
  llm: number;
  tookMs: number;
  version: string;
}

export interface LlmConfig {
  baseUrl: string;
  model: string;
  timeout: number;
  keyMasked: string;
  hasKey: boolean;
  ready: boolean;
  availableModels: string[];
}

export interface UserAccount {
  user: string;
  role: 'admin' | 'user';
  created: string;
  activeSessions: number;
}

export interface AuthState {
  requireLogin: boolean;
  currentUser: string | null;
  currentRole: 'admin' | 'user';
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
}
