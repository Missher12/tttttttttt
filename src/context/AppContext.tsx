import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AuthState,
  ConfirmOptions,
  LlmConfig,
  PageId,
  ReviewMode,
  ReviewResult,
  ReviewRule,
  ThemeMode,
  UsageRecord,
  UserAccount,
} from '../types/review';
import {
  SEED_LLM_CONFIG,
  SEED_RULES,
  SEED_USERS,
  createSeedUsageRecords,
} from '../data/seedData';
import { formatTimestamp, serializeUsageToCsv } from '../core/analytics';
import { maskApiKey } from '../core/validation';
import { downloadTextFile } from '../utils/download';

const STORAGE_KEYS = {
  theme: 'rs_theme',
  mode: 'rs_mode',
  rules: 'rs_rules_v1',
  usage: 'rs_usage_v1',
  history: 'rs_history_v1',
  llm: 'rs_llm_v1',
  users: 'rs_users_v1',
  auth: 'rs_auth_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getInitialPage(): PageId {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'dashboard' || hash === 'admin' || hash === 'settings' || hash === 'workbench') {
    return hash;
  }
  const path = window.location.pathname;
  if (path.includes('dashboard')) return 'dashboard';
  if (path.includes('admin')) return 'admin';
  if (path.includes('settings')) return 'settings';
  return 'workbench';
}

interface AppContextValue {
  page: PageId;
  setPage: (p: PageId) => void;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  toggleTheme: () => void;
  reviewMode: ReviewMode;
  setReviewMode: (m: ReviewMode) => void;

  rules: ReviewRule[];
  addRule: (rule: Omit<ReviewRule, 'id' | 'hits'>) => ReviewRule;
  updateRule: (id: string, patch: Partial<Omit<ReviewRule, 'id' | 'hits'>>) => void;
  deleteRule: (id: string) => void;
  incrementRuleHits: (ruleIds: string[]) => void;

  usageRecords: UsageRecord[];
  historyItems: ReviewResult[];
  recordReview: (result: ReviewResult) => void;
  exportUsageCsv: () => void;

  llmConfig: LlmConfig;
  saveLlmConfig: (patch: { baseUrl?: string; model?: string; timeout?: number; apiKey?: string }) => void;
  clearLlmKey: () => void;
  fetchAvailableModels: () => Promise<string[]>;
  testLlmConnection: (overrideModel?: string) => Promise<{ ok: boolean; model: string; latencyMs: number; sample?: string; error?: string }>;

  users: UserAccount[];
  addUser: (user: string, role: 'admin' | 'user') => { ok: boolean; error?: string };
  toggleUserRole: (username: string) => { ok: boolean; nextRole?: 'admin' | 'user'; error?: string };
  resetUserPassword: (username: string) => { ok: boolean; error?: string };
  deleteUser: (username: string) => { ok: boolean; error?: string };

  auth: AuthState;
  isAdmin: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  toggleRequireLogin: () => void;
  loginAs: (username: string, role?: 'admin' | 'user') => void;
  logout: () => void;

  confirmDialog: ConfirmOptions | null;
  askConfirm: (opts: ConfirmOptions) => void;
  closeConfirm: () => void;

  commandOpen: boolean;
  setCommandOpen: React.Dispatch<React.SetStateAction<boolean>>;
  pendingDocument: ReviewResult | null;
  clearPendingDocument: () => void;
  openDocumentInWorkbench: (doc: ReviewResult) => void;
  pendingRuleQuery: string;
  clearPendingRuleQuery: () => void;
  openRuleSearchInAdmin: (pattern: string) => void;

  serviceVersion: string;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [page, setPageState] = useState<PageId>(getInitialPage);

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [reviewMode, setReviewModeState] = useState<ReviewMode>(() =>
    localStorage.getItem(STORAGE_KEYS.mode) === 'deep' ? 'deep' : 'fast'
  );

  const [rules, setRules] = useState<ReviewRule[]>(() =>
    readStorage<ReviewRule[]>(STORAGE_KEYS.rules, SEED_RULES)
  );

  const [usageRecords, setUsageRecords] = useState<UsageRecord[]>(() =>
    readStorage<UsageRecord[]>(STORAGE_KEYS.usage, createSeedUsageRecords())
  );

  const [historyItems, setHistoryItems] = useState<ReviewResult[]>(() =>
    readStorage<ReviewResult[]>(STORAGE_KEYS.history, [])
  );

  const [llmConfig, setLlmConfig] = useState<LlmConfig>(() =>
    readStorage<LlmConfig>(STORAGE_KEYS.llm, SEED_LLM_CONFIG)
  );

  const [users, setUsers] = useState<UserAccount[]>(() =>
    readStorage<UserAccount[]>(STORAGE_KEYS.users, SEED_USERS)
  );

  const [auth, setAuth] = useState<AuthState>(() =>
    readStorage<AuthState>(STORAGE_KEYS.auth, {
      requireLogin: false,
      currentUser: 'admin',
      currentRole: 'admin',
    })
  );

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmOptions | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [pendingDocument, setPendingDocument] = useState<ReviewResult | null>(null);
  const [pendingRuleQuery, setPendingRuleQuery] = useState('');

  // Sync theme to <html>
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  // Sync page title & hash
  useEffect(() => {
    const titles: Record<PageId, string> = {
      workbench: '工作台 · 审校台 ReviewStudio',
      dashboard: '用量看板 · 审校台 ReviewStudio',
      admin: '知识库管理 · 审校台 ReviewStudio',
      settings: '系统设置 · 审校台 ReviewStudio',
    };
    document.title = titles[page];
    const targetHash = `#/${page}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [page]);

  useEffect(() => {
    const onHash = () => setPageState(getInitialPage());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Persist domain state
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules));
  }, [rules]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.usage, JSON.stringify(usageRecords));
  }, [usageRecords]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(historyItems.slice(0, 20)));
  }, [historyItems]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.llm, JSON.stringify(llmConfig));
  }, [llmConfig]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.auth, JSON.stringify(auth));
  }, [auth]);

  const setPage = useCallback((p: PageId) => {
    setPageState(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setTheme = useCallback((t: ThemeMode) => setThemeState(t), []);
  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setReviewMode = useCallback((m: ReviewMode) => {
    setReviewModeState(m);
    localStorage.setItem(STORAGE_KEYS.mode, m);
  }, []);

  const addRule = useCallback((rule: Omit<ReviewRule, 'id' | 'hits'>): ReviewRule => {
    const created: ReviewRule = {
      ...rule,
      id: `R-${Date.now().toString().slice(-4)}`,
      hits: 0,
    };
    setRules((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateRule = useCallback((id: string, patch: Partial<Omit<ReviewRule, 'id' | 'hits'>>) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }, []);

  const deleteRule = useCallback((id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const incrementRuleHits = useCallback((ruleIds: string[]) => {
    if (ruleIds.length === 0) return;
    const counts = new Map<string, number>();
    for (const id of ruleIds) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    setRules((prev) =>
      prev.map((r) => (counts.has(r.id) ? { ...r, hits: r.hits + (counts.get(r.id) || 0) } : r))
    );
  }, []);

  const recordReview = useCallback((result: ReviewResult) => {
    setHistoryItems((prev) => [result, ...prev].slice(0, 20));
    const kindLabel =
      result.kind === 'image'
        ? '图片'
        : result.kind === 'video'
          ? '视频'
          : result.filename
            ? '文档'
            : '文本';
    const record: UsageRecord = {
      id: result.id,
      ts: result.ts,
      kind: kindLabel,
      scenario: result.scenario,
      filename: result.filename || '在线稿件',
      chars: result.stats.chars,
      total: result.stats.total,
      high: result.stats.high,
      mid: result.stats.mid,
      low: result.stats.low,
      rule: result.stats.rule,
      llm: result.stats.llm,
      tookMs: result.tookMs,
      version: '1.4.0',
    };
    setUsageRecords((prev) => [record, ...prev]);
  }, []);

  const exportUsageCsv = useCallback(() => {
    const csv = serializeUsageToCsv(usageRecords);
    const today = formatTimestamp(new Date()).slice(0, 10);
    downloadTextFile(`review-stats-${today}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8');
  }, [usageRecords]);

  const saveLlmConfig = useCallback(
    (patch: { baseUrl?: string; model?: string; timeout?: number; apiKey?: string }) => {
      setLlmConfig((prev) => {
        const nextHasKey = patch.apiKey ? true : prev.hasKey;
        const nextMasked = patch.apiKey ? maskApiKey(patch.apiKey) : prev.keyMasked;
        const nextBase = patch.baseUrl?.trim() ? patch.baseUrl.trim() : prev.baseUrl;
        const nextModel = patch.model?.trim() ? patch.model.trim() : prev.model;
        return {
          ...prev,
          baseUrl: nextBase,
          model: nextModel,
          timeout: patch.timeout ?? prev.timeout,
          hasKey: nextHasKey,
          keyMasked: nextMasked,
          ready: Boolean(nextBase && nextModel && nextHasKey),
        };
      });
    },
    []
  );

  const clearLlmKey = useCallback(() => {
    setLlmConfig((prev) => ({
      ...prev,
      hasKey: false,
      keyMasked: '',
      ready: false,
    }));
  }, []);

  const fetchAvailableModels = useCallback(async (): Promise<string[]> => {
    await new Promise((r) => setTimeout(r, 240));
    const discovered = [
      'Qwen3.8-Flash',
      'DeepSeek-V3.2-Fast',
      'GLM-4.5-Flash',
      'Qwen3.8-VL-Plus',
      'Doubao-1.6-Lite',
    ];
    setLlmConfig((prev) => ({ ...prev, availableModels: discovered }));
    return discovered;
  }, []);

  const testLlmConnection = useCallback(
    async (overrideModel?: string) => {
      await new Promise((r) => setTimeout(r, 320));
      const targetModel = overrideModel?.trim() || llmConfig.model;
      if (!llmConfig.baseUrl.trim() || !llmConfig.hasKey) {
        setLlmConfig((prev) => ({ ...prev, ready: false }));
        return {
          ok: false,
          model: targetModel || '未指定',
          latencyMs: 0,
          error: '尚未配置有效的 Base URL 或 API Key',
        };
      }
      setLlmConfig((prev) => ({ ...prev, ready: true }));
      return {
        ok: true,
        model: targetModel,
        latencyMs: 286,
        sample: '审校模型连接正常',
      };
    },
    [llmConfig.baseUrl, llmConfig.hasKey, llmConfig.model]
  );

  const addUser = useCallback(
    (username: string, role: 'admin' | 'user') => {
      const clean = username.trim();
      if (users.some((u) => u.user.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: `账号「${clean}」已存在` };
      }
      const created: UserAccount = {
        user: clean,
        role,
        created: formatTimestamp(new Date()).slice(0, 16),
        activeSessions: 0,
      };
      setUsers((prev) => [created, ...prev]);
      return { ok: true };
    },
    [users]
  );

  const toggleUserRole = useCallback(
    (username: string) => {
      if (auth.currentUser === username) {
        return { ok: false, error: '不能修改当前登录账号的角色' };
      }
      let nextRole: 'admin' | 'user' = 'user';
      setUsers((prev) =>
        prev.map((u) => {
          if (u.user !== username) return u;
          nextRole = u.role === 'admin' ? 'user' : 'admin';
          return { ...u, role: nextRole };
        })
      );
      return { ok: true, nextRole };
    },
    [auth.currentUser]
  );

  const resetUserPassword = useCallback((username: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.user === username ? { ...u, activeSessions: 0 } : u))
    );
    return { ok: true };
  }, []);

  const deleteUser = useCallback(
    (username: string) => {
      if (auth.currentUser === username) {
        return { ok: false, error: '不能删除当前登录账号' };
      }
      setUsers((prev) => prev.filter((u) => u.user !== username));
      return { ok: true };
    },
    [auth.currentUser]
  );

  const toggleRequireLogin = useCallback(() => {
    setAuth((prev) => {
      const nextRequire = !prev.requireLogin;
      return {
        requireLogin: nextRequire,
        currentUser: prev.currentUser || 'admin',
        currentRole: prev.currentRole || 'admin',
      };
    });
  }, []);

  const loginAs = useCallback(
    (username: string, role?: 'admin' | 'user') => {
      const existing = users.find((u) => u.user === username.trim());
      const resolvedRole = role || existing?.role || 'user';
      setAuth((prev) => ({
        ...prev,
        currentUser: username.trim(),
        currentRole: resolvedRole,
      }));
      setAuthModalOpen(false);
    },
    [users]
  );

  const logout = useCallback(() => {
    setAuth((prev) => ({
      ...prev,
      currentUser: prev.requireLogin ? null : 'anonymous',
      currentRole: prev.requireLogin ? 'user' : 'admin',
    }));
    if (auth.requireLogin) {
      setAuthModalOpen(true);
    }
  }, [auth.requireLogin]);

  const askConfirm = useCallback((opts: ConfirmOptions) => {
    setConfirmDialog(opts);
  }, []);

  const closeConfirm = useCallback(() => {
    setConfirmDialog(null);
  }, []);

  const clearPendingDocument = useCallback(() => {
    setPendingDocument(null);
  }, []);

  const openDocumentInWorkbench = useCallback((doc: ReviewResult) => {
    setPendingDocument(doc);
    setPageState('workbench');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearPendingRuleQuery = useCallback(() => {
    setPendingRuleQuery('');
  }, []);

  const openRuleSearchInAdmin = useCallback((pattern: string) => {
    setPendingRuleQuery(pattern);
    setPageState('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const isAdmin = !auth.requireLogin || auth.currentRole === 'admin';

  const value = useMemo<AppContextValue>(
    () => ({
      page,
      setPage,
      theme,
      setTheme,
      toggleTheme,
      reviewMode,
      setReviewMode,
      rules,
      addRule,
      updateRule,
      deleteRule,
      incrementRuleHits,
      usageRecords,
      historyItems,
      recordReview,
      exportUsageCsv,
      llmConfig,
      saveLlmConfig,
      clearLlmKey,
      fetchAvailableModels,
      testLlmConnection,
      users,
      addUser,
      toggleUserRole,
      resetUserPassword,
      deleteUser,
      auth,
      isAdmin,
      authModalOpen,
      setAuthModalOpen,
      toggleRequireLogin,
      loginAs,
      logout,
      confirmDialog,
      askConfirm,
      closeConfirm,
      commandOpen,
      setCommandOpen,
      pendingDocument,
      clearPendingDocument,
      openDocumentInWorkbench,
      pendingRuleQuery,
      clearPendingRuleQuery,
      openRuleSearchInAdmin,
      serviceVersion: '1.4.0',
    }),
    [
      page,
      setPage,
      theme,
      setTheme,
      toggleTheme,
      reviewMode,
      setReviewMode,
      rules,
      addRule,
      updateRule,
      deleteRule,
      incrementRuleHits,
      usageRecords,
      historyItems,
      recordReview,
      exportUsageCsv,
      llmConfig,
      saveLlmConfig,
      clearLlmKey,
      fetchAvailableModels,
      testLlmConnection,
      users,
      addUser,
      toggleUserRole,
      resetUserPassword,
      deleteUser,
      auth,
      isAdmin,
      authModalOpen,
      toggleRequireLogin,
      loginAs,
      logout,
      confirmDialog,
      askConfirm,
      closeConfirm,
      commandOpen,
      pendingDocument,
      clearPendingDocument,
      openDocumentInWorkbench,
      pendingRuleQuery,
      clearPendingRuleQuery,
      openRuleSearchInAdmin,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
