import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpDown, Download, Plus, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SEV_LABELS, testRegexAgainstSample } from '../core/ruleEngine';
import { validateRuleForm } from '../core/validation';
import type { ReviewRule, Severity } from '../types/review';

const PAGE_SIZE = 10;

type SeverityFilter = '' | Severity;

const SEV_OPTIONS: Array<{ value: Severity; label: string }> = [
  { value: 'high', label: '高' },
  { value: 'mid', label: '中' },
  { value: 'low', label: '低' },
];

export function KnowledgeBasePage() {
  const {
    rules,
    addRule,
    updateRule,
    deleteRule,
    exportUsageCsv,
    isAdmin,
    askConfirm,
    pendingRuleQuery,
    clearPendingRuleQuery,
  } = useApp();

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pattern, setPattern] = useState('');
  const [type, setType] = useState('');
  const [severity, setSeverity] = useState<Severity>('mid');
  const [suggestion, setSuggestion] = useState('');
  const [replace, setReplace] = useState('');
  const [sampleText, setSampleText] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [query, setQuery] = useState('');
  const [sevFilter, setSevFilter] = useState<SeverityFilter>('');
  const [sortByHits, setSortByHits] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (pendingRuleQuery) {
      setQuery(pendingRuleQuery);
      setSevFilter('');
      setPage(1);
      clearPendingRuleQuery();
    }
  }, [pendingRuleQuery, clearPendingRuleQuery]);

  const liveTestResult = useMemo(() => {
    if (!pattern.trim() || !sampleText.trim()) return null;
    return testRegexAgainstSample(pattern, sampleText);
  }, [pattern, sampleText]);

  const highCount = useMemo(() => rules.filter((r) => r.severity === 'high').length, [rules]);
  const midCount = useMemo(() => rules.filter((r) => r.severity === 'mid').length, [rules]);
  const lowCount = useMemo(() => rules.filter((r) => r.severity === 'low').length, [rules]);

  const filteredRules = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rules.filter((r) => {
      if (sevFilter && r.severity !== sevFilter) return false;
      if (!q) return true;
      return (
        r.pattern.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        r.suggestion.toLowerCase().includes(q) ||
        r.replace.toLowerCase().includes(q)
      );
    });
    return sortByHits ? [...list].sort((a, b) => b.hits - a.hits) : list;
  }, [rules, query, sevFilter, sortByHits]);

  const totalPages = Math.max(1, Math.ceil(filteredRules.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRules = filteredRules.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetForm = () => {
    setEditingId(null);
    setPattern('');
    setType('');
    setSeverity('mid');
    setSuggestion('');
    setReplace('');
    setSampleText('');
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const err = validateRuleForm(pattern, type);
    if (err) {
      setFeedback({ ok: false, text: err });
      return;
    }

    if (editingId) {
      updateRule(editingId, {
        pattern: pattern.trim(),
        type: type.trim(),
        severity,
        suggestion: suggestion.trim(),
        replace: replace.trim(),
      });
      setFeedback({ ok: true, text: `已保存 ${editingId}` });
      resetForm();
      setComposerOpen(false);
      return;
    }

    const created = addRule({
      pattern: pattern.trim(),
      type: type.trim(),
      severity,
      suggestion: suggestion.trim(),
      replace: replace.trim(),
      scenarios: ['通用'],
    });
    setFeedback({ ok: true, text: `已添加 ${created.id}` });
    resetForm();
    setComposerOpen(false);
    setPage(1);
  };

  const handleEdit = (rule: ReviewRule) => {
    setEditingId(rule.id);
    setPattern(rule.pattern);
    setType(rule.type);
    setSeverity(rule.severity);
    setSuggestion(rule.suggestion);
    setReplace(rule.replace);
    setFeedback(null);
    setComposerOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = (rule: ReviewRule) => {
    askConfirm({
      title: `删除「${rule.pattern}」`,
      description: '删除后该规则立即失效。',
      confirmLabel: '删除',
      danger: true,
      onConfirm: () => {
        if (editingId === rule.id) {
          resetForm();
          setComposerOpen(false);
        }
        deleteRule(rule.id);
        setFeedback({ ok: true, text: `已删除「${rule.pattern}」` });
      },
    });
  };

  const maxHits = useMemo(() => Math.max(1, ...rules.map((r) => r.hits)), [rules]);

  return (
    <div className="mx-auto w-[min(1200px,calc(100%-24px))] pt-6 pb-16 sm:w-[min(1200px,calc(100%-32px))]">
      {/* Animated Collapsible Rule Form — Spacious Multi-Row Layout */}
      <AnimatePresence>
        {composerOpen && (
          <motion.section
            aria-label="规则表单"
            initial={{ opacity: 0, y: -10, scale: 0.99 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { type: 'spring', stiffness: 420, damping: 32 },
            }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.99,
              transition: { duration: 0.12, ease: [0.22, 1, 0.36, 1] },
            }}
            className="ios-glass mb-5 p-6"
          >
            <div className="mb-5 flex min-h-[38px] items-center justify-between border-b ios-divider pb-4">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">
                {editingId ? `编辑 · ${editingId}` : '新增规则'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setComposerOpen(false);
                }}
                aria-label="关闭表单"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--glass-track)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-4">
              {/* Row 1: Pattern, Type, Severity */}
              <div className="grid gap-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label htmlFor="rule-pattern" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                    模式
                  </label>
                  <input
                    id="rule-pattern"
                    type="text"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value)}
                    placeholder="输入词条或正则表达式"
                    disabled={!isAdmin}
                    className="ios-field h-11 w-full px-4 text-[14px]"
                  />
                </div>

                <div className="md:col-span-4">
                  <label htmlFor="rule-type" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                    类型
                  </label>
                  <input
                    id="rule-type"
                    type="text"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    placeholder="如 术语规范 / 错别字"
                    disabled={!isAdmin}
                    className="ios-field h-11 w-full px-4 text-[14px]"
                  />
                </div>

                <div className="md:col-span-3">
                  <span className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                    级别
                  </span>
                  <div className="ios-track relative grid h-11 grid-cols-3 rounded-full p-1" role="group" aria-label="规则级别">
                    {SEV_OPTIONS.map((opt) => {
                      const on = severity === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={!isAdmin}
                          aria-pressed={on}
                          onClick={() => setSeverity(opt.value)}
                          className={`relative z-10 rounded-full text-[13px] cursor-pointer ${
                            on
                              ? 'font-semibold text-[var(--fg)]'
                              : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                          }`}
                        >
                          {on && (
                            <motion.span
                              layoutId="ios-kb-sev"
                              transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                              className="ios-thumb absolute inset-0 -z-10 rounded-full"
                            />
                          )}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Row 2: Replace & Suggestion (Generous Full Width) */}
              <div className="grid gap-4 md:grid-cols-12">
                <div className="md:col-span-5">
                  <label htmlFor="rule-replace" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                    替换为
                  </label>
                  <input
                    id="rule-replace"
                    type="text"
                    value={replace}
                    onChange={(e) => setReplace(e.target.value)}
                    placeholder="可选，如 账号"
                    disabled={!isAdmin}
                    className="ios-field h-11 w-full px-4 text-[14px]"
                  />
                </div>

                <div className="md:col-span-7">
                  <label htmlFor="rule-suggestion" className="mb-2 block text-[12.5px] font-medium text-[var(--fg-secondary)]">
                    建议
                  </label>
                  <input
                    id="rule-suggestion"
                    type="text"
                    value={suggestion}
                    onChange={(e) => setSuggestion(e.target.value)}
                    placeholder="可选，填写修订说明"
                    disabled={!isAdmin}
                    className="ios-field h-11 w-full px-4 text-[14px]"
                  />
                </div>
              </div>

              {/* Row 3: Live Regex Tester + Submit */}
              <div className="flex flex-wrap items-center gap-3 border-t ios-divider pt-4">
                <div className="min-w-[260px] flex-1">
                  <input
                    id="rule-sample"
                    type="text"
                    value={sampleText}
                    onChange={(e) => setSampleText(e.target.value)}
                    placeholder="输入测试文本验证命中效果…"
                    aria-label="测试文本"
                    className="ios-field h-11 w-full px-4 text-[14px]"
                  />
                </div>

                {liveTestResult && (
                  <div className="text-[13px] font-medium" aria-live="polite">
                    {!liveTestResult.valid ? (
                      <span className="text-[var(--ios-red)]">{liveTestResult.error}</span>
                    ) : liveTestResult.matched ? (
                      <span className="text-[var(--ok)]">命中「{liveTestResult.matched}」</span>
                    ) : (
                      <span className="text-[var(--fg-muted)]">未命中</span>
                    )}
                  </div>
                )}

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.96 }}
                  disabled={!isAdmin}
                  className="ios-btn-primary ml-auto h-10 rounded-full px-6 text-[13.5px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  {editingId ? '保存' : '添加'}
                </motion.button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            aria-live="polite"
            className={`ios-glass mb-5 flex items-center justify-between px-6 py-3.5 text-[13px] font-medium ${
              feedback.ok ? 'text-[var(--ok)]' : 'text-[var(--ios-red)]'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="关闭提示"
              className="text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Rules Liquid Glass Card — Aligned to Exact Same Top Edge */}
      <section aria-label="规则列表" className="ios-glass overflow-hidden">
        {/* Unified Card Header Bar: Search + Filter + Actions */}
        <div className="flex min-h-[70px] flex-wrap items-center justify-between gap-3 border-b ios-divider px-6 py-4">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1 max-w-[340px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="搜索模式、类型或替换词…"
                aria-label="搜索规则"
                className="ios-field h-9 w-full rounded-full pr-4 pl-10 text-[13.5px]"
              />
            </div>

            <div className="ios-track relative inline-flex h-9 items-center rounded-full p-1" role="group" aria-label="按级别筛选">
              {(
                [
                  { key: '', label: '全部', count: rules.length },
                  { key: 'high', label: '高', count: highCount },
                  { key: 'mid', label: '中', count: midCount },
                  { key: 'low', label: '低', count: lowCount },
                ] as const
              ).map((tab) => {
                const on = sevFilter === tab.key;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => {
                      setSevFilter(tab.key);
                      setPage(1);
                    }}
                    className={`numeric-text relative z-10 flex h-7 items-center gap-1 rounded-full px-3 text-[12.5px] whitespace-nowrap cursor-pointer ${
                      on
                        ? 'font-semibold text-[var(--fg)]'
                        : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="ios-kb-filter"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                        className="ios-thumb absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <span>{tab.label}</span>
                    <span className="opacity-70">{tab.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={!isAdmin}
              onClick={exportUsageCsv}
              className="ios-btn-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-[var(--ios-blue)]" />
              <span>导出 CSV</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              disabled={!isAdmin}
              onClick={() => {
                if (composerOpen && !editingId) {
                  setComposerOpen(false);
                } else {
                  resetForm();
                  setComposerOpen(true);
                }
              }}
              className="ios-btn-primary flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>新增规则</span>
            </motion.button>
          </div>
        </div>

        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b ios-divider text-[12px] text-[var(--fg-muted)]">
              <th className="py-3.5 pl-6 pr-3 font-medium whitespace-nowrap">模式</th>
              <th className="py-3.5 px-3 font-medium whitespace-nowrap">级别</th>
              <th className="hidden md:table-cell py-3.5 px-3 font-medium whitespace-nowrap">建议</th>
              <th className="py-3.5 px-3 font-medium whitespace-nowrap">替换</th>
              <th className="py-3.5 px-3 font-medium whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => setSortByHits((s) => !s)}
                  className="inline-flex items-center gap-1 font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                  aria-label="按命中排序"
                >
                  <span>命中</span>
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="py-3.5 pr-6 pl-3 text-right font-medium whitespace-nowrap">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--glass-hairline)]">
            {pagedRules.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--fg-muted)]">
                  无匹配规则
                </td>
              </tr>
            ) : (
              pagedRules.map((rule) => {
                const hitPct = Math.max(8, Math.round((rule.hits / maxHits) * 100));
                const isHigh = rule.severity === 'high';
                return (
                  <tr
                    key={rule.id}
                    className="hover:bg-[var(--glass-hover)]"
                  >
                    <td className="py-3.5 pl-6 pr-3">
                      <div className="numeric-text max-w-[190px] break-all font-semibold text-[var(--ios-blue)] leading-snug">
                        {rule.pattern}
                      </div>
                      <div className="mt-0.5 text-[12px] text-[var(--fg-muted)]">
                        {rule.type} · {rule.scenarios.join('/')}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`text-[13px] font-medium ${
                          isHigh
                            ? 'text-[var(--ios-red)]'
                            : rule.severity === 'mid'
                              ? 'text-[var(--sev-mid)]'
                              : 'text-[var(--ios-blue)]'
                        }`}
                      >
                        {SEV_LABELS[rule.severity]}
                      </span>
                    </td>

                    <td className="hidden md:table-cell max-w-[260px] py-3.5 px-3 text-[var(--fg-secondary)]">
                      {rule.suggestion || '—'}
                    </td>

                    <td className="py-3.5 px-3 font-medium text-[var(--fg)] whitespace-nowrap">
                      {rule.replace || '—'}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="hidden sm:block h-1.5 w-[60px] overflow-hidden rounded-full bg-[var(--glass-track)]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${hitPct}%`,
                              background: isHigh
                                ? 'linear-gradient(90deg, var(--ios-orange), var(--ios-red))'
                                : 'linear-gradient(90deg, var(--ios-blue), var(--ios-indigo))',
                            }}
                          />
                        </div>
                        <span className="table-number text-[12.5px] font-medium text-[var(--fg-secondary)]">
                          {rule.hits}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 pr-6 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!isAdmin}
                          onClick={() => handleEdit(rule)}
                          aria-label={`编辑规则 ${rule.pattern}`}
                          className="ios-btn-glass h-8 rounded-full px-3 text-[12px] font-medium cursor-pointer"
                        >
                          编辑
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          disabled={!isAdmin}
                          onClick={() => handleDelete(rule)}
                          aria-label={`删除规则 ${rule.pattern}`}
                          className="ios-btn-danger h-8 rounded-full px-3 text-[12px] font-medium cursor-pointer"
                        >
                          删除
                        </motion.button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t ios-divider px-6 py-3.5">
            <span className="numeric-text text-[12.5px] text-[var(--fg-muted)]">
              第 {safePage} / {totalPages} 页
            </span>
            <div className="flex items-center gap-1.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="ios-btn-glass numeric-text h-8 rounded-full px-3 text-[12px] cursor-pointer"
              >
                上一页
              </motion.button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => (
                <motion.button
                  key={p}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setPage(p)}
                  className={`numeric-text h-8 min-w-[32px] rounded-full px-2.5 text-[12px] font-semibold cursor-pointer ${
                    p === safePage ? 'ios-btn-primary' : 'ios-btn-glass'
                  }`}
                >
                  {p}
                </motion.button>
              ))}
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="ios-btn-glass numeric-text h-8 rounded-full px-3 text-[12px] cursor-pointer"
              >
                下一页
              </motion.button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
