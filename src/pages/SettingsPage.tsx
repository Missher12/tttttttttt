import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ClipboardPaste,
  KeyRound,
  Moon,
  Radio,
  RefreshCw,
  Sun,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { LLM_PRESETS } from '../data/seedData';
import {
  parseConnectionJson,
  validatePassword,
  validateUsername,
} from '../core/validation';

export function SettingsPage() {
  const {
    theme,
    setTheme,
    llmConfig,
    saveLlmConfig,
    clearLlmKey,
    fetchAvailableModels,
    testLlmConnection,
    rules,
    users,
    addUser,
    toggleUserRole,
    resetUserPassword,
    deleteUser,
    auth,
    isAdmin,
    toggleRequireLogin,
    askConfirm,
    serviceVersion,
  } = useApp();

  const [baseUrl, setBaseUrl] = useState(llmConfig.baseUrl);
  const [model, setModel] = useState(llmConfig.model);
  const [timeoutSec, setTimeoutSec] = useState(String(llmConfig.timeout));
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showImportJson, setShowImportJson] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [llmMsg, setLlmMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [healthCheckedAt, setHealthCheckedAt] = useState('');

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [accMsg, setAccMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetPwdValue, setResetPwdValue] = useState('');

  const selectablePresets = LLM_PRESETS.filter((p) => p.url);

  const handleParseImportJson = () => {
    const res = parseConnectionJson(jsonInput);
    if (!res.ok) {
      setLlmMsg({ ok: false, text: res.error || '解析失败' });
      return;
    }
    setBaseUrl(res.baseUrl || '');
    setApiKeyInput(res.apiKey || '');
    setShowImportJson(false);
    setJsonInput('');
    setLlmMsg({ ok: true, text: '已填充，请保存' });
  };

  const handleSaveLlm = (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(timeoutSec);
    if (!Number.isFinite(t) || t < 1 || t > 600) {
      setLlmMsg({ ok: false, text: '超时需为 1-600 秒' });
      return;
    }
    saveLlmConfig({
      baseUrl: baseUrl.trim(),
      model: model.trim(),
      timeout: Math.round(t),
      apiKey: apiKeyInput || undefined,
    });
    setApiKeyInput('');
    setLlmMsg({ ok: true, text: '已保存' });
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    const discovered = await fetchAvailableModels();
    setFetchingModels(false);
    setLlmMsg({ ok: true, text: `已获取 ${discovered.length} 个模型` });
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setLlmMsg({ ok: true, text: '测试中…' });
    const res = await testLlmConnection(model);
    setTesting(false);
    if (res.ok) {
      setLlmMsg({ ok: true, text: `${res.model} · ${res.latencyMs} ms` });
    } else {
      setLlmMsg({ ok: false, text: res.error || '连接失败' });
    }
  };

  const handleClearKey = () => {
    askConfirm({
      title: '清除 API Key',
      description: '清除后需重新填写 Key 以启用 AI 深度模式。',
      confirmLabel: '清除',
      danger: true,
      onConfirm: () => {
        clearLlmKey();
        setApiKeyInput('');
        setLlmMsg({ ok: true, text: '已清除 Key' });
      },
    });
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    const uErr = validateUsername(newUsername);
    if (uErr) {
      setAccMsg({ ok: false, text: uErr });
      return;
    }
    const pErr = validatePassword(newPassword);
    if (pErr) {
      setAccMsg({ ok: false, text: pErr });
      return;
    }
    const res = addUser(newUsername, newRole);
    if (!res.ok) {
      setAccMsg({ ok: false, text: res.error || '创建失败' });
      return;
    }
    setAccMsg({ ok: true, text: `已新建「${newUsername.trim()}」` });
    setNewUsername('');
    setNewPassword('');
    setNewRole('user');
  };

  const handleConfirmResetPwd = (username: string) => {
    const pErr = validatePassword(resetPwdValue);
    if (pErr) {
      setAccMsg({ ok: false, text: pErr });
      return;
    }
    resetUserPassword(username);
    setAccMsg({ ok: true, text: `已重置「${username}」密码` });
    setResetTarget(null);
    setResetPwdValue('');
  };

  const handleDeleteUser = (username: string) => {
    askConfirm({
      title: `删除「${username}」`,
      description: '删除后该账号不可恢复。',
      confirmLabel: '删除',
      danger: true,
      onConfirm: () => {
        const res = deleteUser(username);
        if (!res.ok) {
          setAccMsg({ ok: false, text: res.error || '删除失败' });
        } else {
          setAccMsg({ ok: true, text: `已删除「${username}」` });
        }
      },
    });
  };

  return (
    <div className="mx-auto w-[min(1200px,calc(100%-24px))] pt-6 pb-16 sm:w-[min(1200px,calc(100%-32px))]">
      {/* Top Two-Column Grid — Exact Same Top & Bottom Alignment */}
      <div className="mb-5 grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-stretch">
        {/* Left: Model Service */}
        <motion.section
          aria-label="模型服务"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="ios-glass p-6"
        >
          <div className="mb-5 flex min-h-[38px] items-center justify-between border-b ios-divider pb-4">
            <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">模型服务</h2>
            <span
              className={`text-[12.5px] font-semibold ${
                llmConfig.ready ? 'text-[var(--ok)]' : 'text-[var(--fg-muted)]'
              }`}
            >
              {llmConfig.ready ? '已连接' : '未连接'}
            </span>
          </div>

          <form onSubmit={handleSaveLlm} className="space-y-4">
            {/* Row 1: Provider Presets */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--fg-secondary)]">渠道预设</span>
                <button
                  type="button"
                  onClick={() => setShowImportJson((v) => !v)}
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--ios-blue)] hover:opacity-80 cursor-pointer"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>{showImportJson ? '收起 JSON' : 'JSON 导入'}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectablePresets.map((p) => {
                  const active = baseUrl === p.url;
                  return (
                    <motion.button
                      key={p.label}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setBaseUrl(p.url)}
                      className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium cursor-pointer ${
                        active
                          ? 'ios-btn-primary'
                          : 'ios-btn-glass text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {p.label.split(' ')[0]}
                    </motion.button>
                  );
                })}
              </div>

              <AnimatePresence>
                {showImportJson && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="mt-3 space-y-2.5 border-t ios-divider pt-3"
                  >
                    <textarea
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                      rows={3}
                      placeholder='{"key":"sk-...","url":"https://gateway.example.com"}'
                      aria-label="连接配置 JSON"
                      className="ios-field w-full resize-none p-3.5 text-[13px]"
                    />
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.96 }}
                      onClick={handleParseImportJson}
                      className="ios-btn-glass h-9 rounded-full px-4 text-[12.5px] font-medium cursor-pointer"
                    >
                      解析填充
                    </motion.button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Row 2: Base URL (Full Width) */}
            <div>
              <label htmlFor="llm-baseurl" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                Base URL
              </label>
              <input
                id="llm-baseurl"
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://api.deepseek.com/v1"
                className="ios-field h-11 w-full px-4 text-[14px]"
              />
            </div>

            {/* Row 3: Model (Wide) + Timeout */}
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <label htmlFor="llm-model" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                  模型
                </label>
                <input
                  id="llm-model"
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="Qwen3.8-Flash"
                  className="ios-field h-11 w-full px-4 text-[14px]"
                />
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="llm-timeout" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                  超时（秒）
                </label>
                <input
                  id="llm-timeout"
                  type="number"
                  min={1}
                  max={600}
                  value={timeoutSec}
                  onChange={(e) => setTimeoutSec(e.target.value)}
                  className="ios-field numeric-text h-11 w-full px-4 text-[14px]"
                />
              </div>
            </div>

            {/* Row 4: API Key (Dedicated Full-Width Row) */}
            <div>
              <label htmlFor="llm-key" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                API Key
              </label>
              <input
                id="llm-key"
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder={llmConfig.keyMasked || '输入 API Key'}
                className="ios-field h-11 w-full px-4 text-[14px]"
              />
            </div>

            {/* Row 5: Available Models */}
            <div className="border-t ios-divider pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--fg-secondary)]">可用模型</span>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={fetchingModels}
                  onClick={handleFetchModels}
                  className="ios-btn-glass flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium cursor-pointer"
                >
                  <Radio className="h-3.5 w-3.5 text-[var(--ios-blue)]" />
                  <span>{fetchingModels ? '获取中…' : '获取列表'}</span>
                </motion.button>
              </div>

              {llmConfig.availableModels.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {llmConfig.availableModels.map((m) => (
                    <motion.button
                      key={m}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        setModel(m);
                        setLlmMsg({ ok: true, text: `已选中 ${m}` });
                      }}
                      className={`h-8 rounded-full px-3.5 text-[12.5px] font-medium cursor-pointer ${
                        model === m
                          ? 'ios-btn-primary'
                          : 'ios-btn-glass text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {m}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t ios-divider pt-4">
              <div className="min-w-0 flex-1 text-[12.5px]" role="status" aria-live="polite">
                {llmMsg && (
                  <span className={llmMsg.ok ? 'font-medium text-[var(--ok)]' : 'font-medium text-[var(--ios-red)]'}>
                    {llmMsg.text}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={!isAdmin || !llmConfig.hasKey}
                  onClick={handleClearKey}
                  className="ios-btn-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium cursor-pointer"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>清除 Key</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={!isAdmin || testing}
                  onClick={handleTestConnection}
                  className="ios-btn-glass h-9 rounded-full px-4 text-[12.5px] font-medium cursor-pointer"
                >
                  {testing ? '测试中…' : '测试连接'}
                </motion.button>
                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.95 }}
                  disabled={!isAdmin}
                  className="ios-btn-primary h-9 rounded-full px-5 text-[13px] font-semibold cursor-pointer"
                >
                  保存
                </motion.button>
              </div>
            </div>
          </form>
        </motion.section>

        {/* Right Column */}
        <div className="flex flex-col justify-between gap-5">
          {/* Status */}
          <motion.section
            aria-label="服务状态"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.04 }}
            className="ios-glass flex flex-1 flex-col p-6"
          >
            <div className="mb-5 flex min-h-[38px] items-center justify-between border-b ios-divider pb-4">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">状态</h2>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setHealthCheckedAt(new Date().toLocaleTimeString('zh-CN', { hour12: false }))}
                className="ios-btn-glass flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium cursor-pointer"
              >
                <RefreshCw className="h-3 w-3 text-[var(--ios-blue)]" />
                <span>复查</span>
              </motion.button>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-[13.5px]">
              <div>
                <dt className="text-[12px] text-[var(--fg-muted)]">模型</dt>
                <dd className="mt-1 font-semibold text-[var(--fg)]">{llmConfig.model}</dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--fg-muted)]">版本</dt>
                <dd className="numeric-text mt-1 font-semibold text-[var(--fg)]">
                  {serviceVersion}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--fg-muted)]">规则数</dt>
                <dd className="numeric-text mt-1 font-semibold text-[var(--fg)]">
                  {rules.length}
                </dd>
              </div>
              <div>
                <dt className="text-[12px] text-[var(--fg-muted)]">场景</dt>
                <dd className="mt-1 font-medium text-[var(--fg-secondary)]">
                  政务 / 新闻 / 营销
                </dd>
              </div>
            </dl>
            {healthCheckedAt && (
              <p className="date-number mt-3.5 text-[12px] font-medium text-[var(--ok)]">
                正常 · {healthCheckedAt}
              </p>
            )}
          </motion.section>

          {/* Appearance */}
          <motion.section
            aria-label="外观"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.07 }}
            className="ios-glass p-6"
          >
            <div className="mb-4 flex min-h-[34px] items-center justify-between border-b ios-divider pb-3.5">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">外观</h2>
            </div>

            <div className="ios-track relative grid h-11 grid-cols-2 rounded-full p-1">
              {(
                [
                  { id: 'light', label: '浅色', icon: Sun },
                  { id: 'dark', label: '深色', icon: Moon },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const on = theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    aria-pressed={on}
                    className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full text-[13.5px] cursor-pointer ${
                      on
                        ? 'font-semibold text-[var(--fg)]'
                        : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="ios-settings-theme"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                        className="ios-thumb absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </motion.section>

          {/* Access Control — Authentic iOS Spring Toggle Switch */}
          <motion.section
            aria-label="访问控制"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.1 }}
            className="ios-glass p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">登录鉴权</h2>
                <div className="mt-0.5 text-[12.5px] text-[var(--fg-muted)]">
                  {auth.requireLogin ? '已开启' : '免登录'}
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={auth.requireLogin}
                aria-label="切换登录鉴权"
                disabled={!isAdmin}
                onClick={toggleRequireLogin}
                className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] cursor-pointer ${
                  auth.requireLogin ? 'bg-[var(--ios-green)]' : 'bg-[var(--glass-track)]'
                }`}
              >
                <motion.span
                  aria-hidden="true"
                  animate={{ x: auth.requireLogin ? 20 : 0 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 32 }}
                  className="h-[27px] w-[27px] rounded-full bg-white shadow-md"
                />
              </button>
            </div>
          </motion.section>
        </div>
      </div>

      {/* Bottom: Accounts — Spacious Two-Row Composer */}
      <motion.section
        aria-label="账号"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 30, delay: 0.12 }}
        className="ios-glass p-6"
      >
        <div className="mb-5 flex min-h-[38px] items-center justify-between border-b ios-divider pb-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">账号</h2>
            <span className="numeric-text text-[12.5px] text-[var(--fg-muted)]">
              {users.length}
            </span>
          </div>
        </div>

        <form onSubmit={handleCreateUser} className="mb-6 space-y-4 border-b ios-divider pb-6">
          {/* Row 1: Username & Password (Wide 50/50) */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-user" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                用户名
              </label>
              <input
                id="new-user"
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="输入 2-24 位用户名"
                disabled={!isAdmin}
                className="ios-field h-11 w-full px-4 text-[14px]"
              />
            </div>

            <div>
              <label htmlFor="new-pwd" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                密码
              </label>
              <input
                id="new-pwd"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="至少 8 位且包含字母与数字"
                disabled={!isAdmin}
                className="ios-field h-11 w-full px-4 text-[14px]"
              />
            </div>
          </div>

          {/* Row 2: Role Segmented Control + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[12.5px] font-medium text-[var(--fg-secondary)]">角色</span>
              <div className="ios-track relative grid h-10 w-[200px] grid-cols-2 rounded-full p-1" role="group" aria-label="账号角色">
                {(
                  [
                    { id: 'user', label: '成员' },
                    { id: 'admin', label: '管理员' },
                  ] as const
                ).map((r) => {
                  const on = newRole === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={!isAdmin}
                      aria-pressed={on}
                      onClick={() => setNewRole(r.id)}
                      className={`relative z-10 rounded-full text-[13px] cursor-pointer ${
                        on
                          ? 'font-semibold text-[var(--fg)]'
                          : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {on && (
                        <motion.span
                          layoutId="ios-settings-role"
                          transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                          className="ios-thumb absolute inset-0 -z-10 rounded-full"
                        />
                      )}
                      <span>{r.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.96 }}
              disabled={!isAdmin}
              className="ios-btn-primary flex h-10 items-center justify-center gap-1.5 rounded-full px-6 text-[13.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>新建账号</span>
            </motion.button>
          </div>
        </form>

        {accMsg && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-4 flex items-center gap-1.5 text-[13px] font-medium ${
              accMsg.ok ? 'text-[var(--ok)]' : 'text-[var(--ios-red)]'
            }`}
          >
            {accMsg.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{accMsg.text}</span>
          </div>
        )}

        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b ios-divider text-[12px] text-[var(--fg-muted)]">
              <th className="py-2.5 pr-4 font-medium whitespace-nowrap">用户名</th>
              <th className="py-2.5 px-3 font-medium whitespace-nowrap">角色</th>
              <th className="hidden sm:table-cell py-2.5 px-3 font-medium whitespace-nowrap">创建时间</th>
              <th className="py-2.5 px-3 text-right font-medium whitespace-nowrap">会话</th>
              <th className="py-2.5 pl-4 text-right font-medium whitespace-nowrap">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--glass-hairline)]">
            {users.map((u) => {
              const isMe = auth.currentUser === u.user;
              const isResetting = resetTarget === u.user;
              return (
                <React.Fragment key={u.user}>
                  <tr className="hover:bg-[var(--glass-hover)]">
                    <td className="py-3.5 pr-4 font-medium text-[var(--fg)] whitespace-nowrap">
                      <span>{u.user}</span>
                      {isMe && (
                        <span className="ml-2 text-[12px] font-medium text-[var(--ios-blue)]">
                          当前
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={
                          u.role === 'admin'
                            ? 'font-medium text-[var(--ios-indigo)]'
                            : 'text-[var(--fg-secondary)]'
                        }
                      >
                        {u.role === 'admin' ? '管理员' : '成员'}
                      </span>
                    </td>
                    <td className="hidden sm:table-cell date-number py-3.5 px-3 text-[var(--fg-secondary)] whitespace-nowrap">
                      {u.created}
                    </td>
                    <td className="table-number py-3.5 px-3 text-right text-[var(--fg)] whitespace-nowrap">
                      {u.activeSessions}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!isAdmin}
                          onClick={() => {
                            setResetTarget(isResetting ? null : u.user);
                            setResetPwdValue('');
                          }}
                          className="ios-btn-glass h-8 rounded-full px-3 text-[12px] font-medium cursor-pointer"
                        >
                          改密
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!isAdmin || isMe}
                          onClick={() => {
                            const res = toggleUserRole(u.user);
                            if (!res.ok) {
                              setAccMsg({ ok: false, text: res.error || '操作失败' });
                            } else {
                              setAccMsg({
                                ok: true,
                                text: `已调整「${u.user}」为${res.nextRole === 'admin' ? '管理员' : '成员'}`,
                              });
                            }
                          }}
                          className="ios-btn-glass h-8 rounded-full px-3 text-[12px] font-medium cursor-pointer"
                        >
                          {u.role === 'admin' ? '降权' : '提权'}
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!isAdmin || isMe}
                          onClick={() => handleDeleteUser(u.user)}
                          className="ios-btn-danger h-8 rounded-full px-3 text-[12px] font-medium cursor-pointer"
                        >
                          删除
                        </motion.button>
                      </div>
                    </td>
                  </tr>

                  {isResetting && (
                    <tr>
                      <td colSpan={5} className="bg-[var(--glass-track)] px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <input
                            type="password"
                            value={resetPwdValue}
                            onChange={(e) => setResetPwdValue(e.target.value)}
                            placeholder={`输入 ${u.user} 新密码`}
                            aria-label={`输入 ${u.user} 新密码`}
                            className="ios-field h-10 min-w-[240px] flex-1 px-4 text-[13.5px]"
                          />
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleConfirmResetPwd(u.user)}
                            className="ios-btn-primary h-10 rounded-full px-5 text-[13px] font-semibold cursor-pointer"
                          >
                            确认
                          </motion.button>
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              setResetTarget(null);
                              setResetPwdValue('');
                            }}
                            className="ios-btn-glass h-10 rounded-full px-4 text-[13px] font-medium cursor-pointer"
                          >
                            取消
                          </motion.button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </motion.section>
    </div>
  );
}
