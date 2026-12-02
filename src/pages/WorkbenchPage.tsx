import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Download,
  FileText,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  SEV_LABELS,
  acceptFinding,
  buildAutoRevisedDocument,
  buildMarkdownReport,
  computeStatsFromFindings,
  ignoreFinding,
  runReviewEngine,
} from '../core/ruleEngine';
import { formatTimestamp } from '../core/analytics';
import { SAMPLE_MANUSCRIPT } from '../data/seedData';
import type { Finding, ReviewResult, Severity } from '../types/review';
import { buildWordCompatibleHtml, downloadTextFile } from '../utils/download';

type FilterValue = '' | Severity;

const SEV_COLOR_CLASS: Record<Severity, string> = {
  high: 'text-[var(--sev-high)]',
  mid: 'text-[var(--sev-mid)]',
  low: 'text-[var(--ios-blue)]',
};

const SEV_DOT_CLASS: Record<Severity, string> = {
  high: 'bg-[var(--sev-high)]',
  mid: 'bg-[var(--ios-orange)]',
  low: 'bg-[var(--ios-blue)]',
};

export function WorkbenchPage() {
  const {
    rules,
    reviewMode,
    setReviewMode,
    llmConfig,
    recordReview,
    incrementRuleHits,
    historyItems,
    pendingDocument,
    clearPendingDocument,
  } = useApp();

  const [inputText, setInputText] = useState('');
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    kind: 'file' | 'image' | 'video';
    previewUrl?: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [currentResult, setCurrentResult] = useState<ReviewResult | null>(null);
  const [editableText, setEditableText] = useState('');
  const [findings, setFindings] = useState<Finding[]>([]);
  const [filter, setFilter] = useState<FilterValue>('');
  const [showHistory, setShowHistory] = useState(false);

  // Active text selection & active mark focus state for Liquid Glass CSS pulse
  const [hasEditorSelection, setHasEditorSelection] = useState(false);
  const [hasResultSelection, setHasResultSelection] = useState(false);
  const [activeMarkId, setActiveMarkId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const resultTextRef = useRef<HTMLDivElement | null>(null);
  const markRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (pendingDocument) {
      setCurrentResult(pendingDocument);
      setEditableText(pendingDocument.text);
      setFindings(pendingDocument.findings.map((f) => ({ ...f })));
      setInputText(pendingDocument.text);
      setFilter('');
      setShowHistory(false);
      setActiveMarkId(null);
      clearPendingDocument();
    }
  }, [pendingDocument, clearPendingDocument]);

  // Detect active text selection in both the editor textarea and reviewed manuscript area
  useEffect(() => {
    const handleSelectionChange = () => {
      const ta = editorRef.current;
      if (ta && document.activeElement === ta) {
        setHasEditorSelection(ta.selectionStart !== ta.selectionEnd);
      } else {
        setHasEditorSelection(false);
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !resultTextRef.current) {
        setHasResultSelection(false);
        return;
      }
      const anchorInResult =
        sel.anchorNode !== null && resultTextRef.current.contains(sel.anchorNode);
      const focusInResult =
        sel.focusNode !== null && resultTextRef.current.contains(sel.focusNode);
      setHasResultSelection(anchorInResult || focusInResult);
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, []);

  const modeWarning = useMemo(() => {
    if (reviewMode === 'deep' && !llmConfig.ready) return '模型未连接，将使用规则层';
    if (reviewMode === 'fast' && attachedFile?.kind === 'image') return '图片审查需切换至 AI 深度';
    if (reviewMode === 'fast' && attachedFile?.kind === 'video') return '视频审查需切换至 AI 深度';
    return '';
  }, [reviewMode, llmConfig.ready, attachedFile]);

  const activeStats = useMemo(() => {
    if (!currentResult) {
      return { total: 0, high: 0, mid: 0, low: 0, chars: 0, rule: 0, llm: 0 };
    }
    return computeStatsFromFindings(editableText.trim().length, findings);
  }, [currentResult, editableText, findings]);

  const visibleFindings = useMemo(() => {
    if (!filter) return findings;
    return findings.filter((f) => f.severity === filter);
  }, [findings, filter]);

  const handleInsertSample = () => {
    setAttachedFile(null);
    setInputText(SAMPLE_MANUSCRIPT);
    setErrorMsg('');
  };

  const handleClear = () => {
    setInputText('');
    setAttachedFile(null);
    setHasEditorSelection(false);
    setErrorMsg('');
  };

  const handleSelectFile = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    setErrorMsg('');

    if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
      const url = URL.createObjectURL(file);
      setAttachedFile({ name: file.name, kind: 'image', previewUrl: url });
      return;
    }
    if (/\.(mp4|mov|webm)$/i.test(file.name)) {
      setAttachedFile({ name: file.name, kind: 'video' });
      return;
    }
    if (/\.(txt|md)$/i.test(file.name)) {
      const content = await file.text();
      setInputText(content);
      setAttachedFile({ name: file.name, kind: 'file' });
      return;
    }
    setAttachedFile({ name: file.name, kind: 'file' });
    if (!inputText.trim()) {
      setInputText(SAMPLE_MANUSCRIPT);
    }
  };

  const runReview = async (overrideText?: string) => {
    if (isRunning) return;
    const textToReview = overrideText !== undefined ? overrideText : inputText;
    if (!textToReview.trim() && !attachedFile) {
      setErrorMsg('请先输入稿件或选择文件');
      return;
    }

    setErrorMsg('');
    setShowHistory(false);
    setActiveMarkId(null);
    setIsRunning(true);

    const t0 = performance.now();
    await new Promise((r) => setTimeout(r, reviewMode === 'deep' ? 420 : 180));

    const effectiveText = textToReview.trim()
      ? textToReview
      : attachedFile?.kind === 'image'
        ? ''
        : SAMPLE_MANUSCRIPT;

    const { findings: matched, stats, hitRuleIds } = runReviewEngine(
      effectiveText,
      rules,
      reviewMode,
      llmConfig.ready
    );

    const tookMs = Math.max(85, Math.round(performance.now() - t0) + (reviewMode === 'deep' ? 760 : 40));
    const result: ReviewResult = {
      id: `REV-${Date.now().toString().slice(-6)}`,
      ts: formatTimestamp(new Date()),
      kind: attachedFile ? attachedFile.kind : 'text',
      scenario: '综合审校',
      mode: reviewMode,
      filename: attachedFile?.name,
      text: effectiveText,
      findings: matched,
      stats,
      tookMs,
      llmError: reviewMode === 'deep' && !llmConfig.ready ? '规则层降级' : undefined,
      imagePreviewUrl: attachedFile?.previewUrl,
    };

    incrementRuleHits(hitRuleIds);
    recordReview(result);

    setCurrentResult(result);
    setEditableText(effectiveText);
    setFindings(matched);
    setFilter('');
    setIsRunning(false);
  };

  const handleAccept = (findingId: string) => {
    const res = acceptFinding(editableText, findings, findingId);
    setEditableText(res.text);
    setFindings(res.findings);
    if (activeMarkId === findingId) setActiveMarkId(null);
  };

  const handleIgnore = (findingId: string) => {
    setFindings((prev) => ignoreFinding(prev, findingId));
    if (activeMarkId === findingId) setActiveMarkId(null);
  };

  const handleRecheck = () => {
    setInputText(editableText);
    setAttachedFile(null);
    runReview(editableText);
  };

  const handleSelectMark = (findingId: string) => {
    setActiveMarkId((prev) => (prev === findingId ? null : findingId));
    const el = markRefs.current[findingId];
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  };

  const handleLoadHistory = (item: ReviewResult) => {
    setCurrentResult(item);
    setEditableText(item.text);
    setFindings(item.findings.map((f) => ({ ...f })));
    setInputText(item.text);
    setFilter('');
    setActiveMarkId(null);
    setShowHistory(false);
  };

  const handleExportMarkdownReport = () => {
    if (!currentResult) return;
    const md = buildMarkdownReport(
      currentResult.scenario,
      activeStats,
      findings,
      formatTimestamp(new Date())
    );
    downloadTextFile(
      `审校报告-${formatTimestamp(new Date()).slice(0, 10)}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportRevisedMarkdown = () => {
    if (!currentResult) return;
    const { revisedText, applied, manualSuggestions } = buildAutoRevisedDocument(
      editableText,
      findings
    );
    const lines = [
      `# 修订稿（自动修正 ${applied} 处）`,
      '',
      revisedText,
      '',
      '---',
      `## 人工建议（${manualSuggestions.length} 条）`,
      '',
      ...manualSuggestions.map(
        (s, idx) => `${idx + 1}. ${s.type} — 「${s.quote}」 → ${s.suggestion}`
      ),
    ];
    downloadTextFile(
      `修订稿-${formatTimestamp(new Date()).slice(0, 10)}.md`,
      lines.join('\n'),
      'text/markdown;charset=utf-8'
    );
  };

  const handleExportWordReport = () => {
    if (!currentResult) return;
    const body = findings
      .map(
        (f, i) =>
          `<div class="item"><b>${i + 1}. [${SEV_LABELS[f.severity]}] ${f.type}</b><div>原文：「${f.quote}」</div><div>建议：${f.suggestion}</div></div>`
      )
      .join('');
    const html = buildWordCompatibleHtml(
      `审校报告（${activeStats.total} 项）`,
      `<p>字数：${activeStats.chars}</p>${body}`
    );
    downloadTextFile(
      `审校报告-${formatTimestamp(new Date()).slice(0, 10)}.doc`,
      html,
      'application/msword;charset=utf-8'
    );
  };

  const handleExportEditedText = () => {
    downloadTextFile(
      `编辑稿-${formatTimestamp(new Date()).slice(0, 10)}.md`,
      editableText,
      'text/markdown;charset=utf-8'
    );
  };

  const highlightedNodes = useMemo(() => {
    if (!editableText) return null;
    const active = findings
      .filter((f) => f.state === '' && f.end > f.start && f.end <= editableText.length)
      .sort((a, b) => a.start - b.start);

    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    for (const f of active) {
      if (f.start < cursor) continue;
      if (f.start > cursor) {
        nodes.push(<span key={`t-${cursor}`}>{editableText.slice(cursor, f.start)}</span>);
      }
      const dimmed = filter !== '' && f.severity !== filter;
      const selected = activeMarkId === f.id;
      nodes.push(
        <mark
          key={f.id}
          ref={(el) => {
            markRefs.current[f.id] = el;
          }}
          onClick={() => handleSelectMark(f.id)}
          data-selected={selected ? 'true' : undefined}
          className={`rs-mark rs-mark-${f.severity} ${dimmed ? 'rs-mark-dim' : ''} ${
            selected ? 'rs-mark-active' : ''
          }`}
          title={`${f.type}：${f.suggestion}`}
        >
          {editableText.slice(f.start, f.end)}
        </mark>
      );
      cursor = f.end;
    }

    if (cursor < editableText.length) {
      nodes.push(<span key="t-end">{editableText.slice(cursor)}</span>);
    }
    return nodes;
  }, [editableText, findings, filter, activeMarkId]);

  const wordCount = inputText.trim().length;

  return (
    <div className="mx-auto w-[min(1200px,calc(100%-24px))] pt-6 pb-20 sm:w-[min(1200px,calc(100%-32px))]">
      {/* Equal-Height Two-Column Liquid Glass Workspace */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.22fr)] lg:items-stretch">
        {/* Left: Manuscript Input Card (exact equal height with right card) */}
        <motion.section
          aria-label="稿件输入"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleSelectFile(e.dataTransfer.files);
          }}
          className={`ios-glass flex min-h-[600px] flex-col p-6 ${
            isDragging ? 'ring-2 ring-[var(--ios-blue)]' : ''
          }`}
        >
          {/* Unified Card Header: Title + Mode Switch */}
          <div className="mb-5 flex min-h-[38px] flex-wrap items-center justify-between gap-3 border-b ios-divider pb-4">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">稿件</h2>
              <span className="numeric-text text-[12.5px] text-[var(--fg-muted)]">
                {wordCount} 字
              </span>
            </div>

            <div
              role="tablist"
              aria-label="审校模式"
              className="ios-track relative inline-flex h-9 items-center rounded-full p-1"
            >
              {(
                [
                  { id: 'fast', label: '普通', icon: Zap },
                  { id: 'deep', label: 'AI 深度', icon: Sparkles },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const on = reviewMode === m.id;
                return (
                  <motion.button
                    key={m.id}
                    type="button"
                    role="tab"
                    whileTap={{ scale: 0.96 }}
                    aria-selected={on}
                    onClick={() => setReviewMode(m.id)}
                    className={`relative z-10 flex h-7 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] whitespace-nowrap cursor-pointer ${
                      on
                        ? 'font-semibold text-[var(--fg)]'
                        : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="ios-wb-mode"
                        transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                        className="ios-thumb absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        on
                          ? m.id === 'deep'
                            ? 'text-[var(--ios-indigo)]'
                            : 'text-[var(--fg)]'
                          : 'text-[var(--fg-muted)]'
                      }`}
                    />
                    <span>{m.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <textarea
            ref={editorRef}
            id="manuscript-input"
            aria-label="稿件正文"
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              if (errorMsg) setErrorMsg('');
            }}
            onSelect={(e) => {
              const target = e.currentTarget;
              setHasEditorSelection(target.selectionStart !== target.selectionEnd);
            }}
            onBlur={() => setHasEditorSelection(false)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                runReview();
              }
            }}
            placeholder="粘贴正文或拖入文件…"
            rows={14}
            className={`ios-field min-h-[380px] flex-1 w-full resize-none p-4 text-[15px] leading-[1.85] ${
              hasEditorSelection ? 'rs-selection-active' : ''
            }`}
          />

          <AnimatePresence>
            {attachedFile && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="mt-3.5 flex items-center justify-between gap-2 border-b ios-divider pb-3 text-[13px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--ios-blue-soft)] text-[var(--ios-blue)]">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate font-medium text-[var(--fg)]">{attachedFile.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  aria-label="移除附件"
                  className="text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--fg)] hover:opacity-75 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>选择文件</span>
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleInsertSample}
              className="font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)] cursor-pointer"
            >
              示例稿
            </motion.button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={handleClear}
              className="font-medium text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              清空
            </motion.button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pptx,.xlsx,.pdf,.txt,.md,.png,.jpg,.jpeg,.webp,.mp4,.mov,.webm"
              onChange={(e) => handleSelectFile(e.target.files)}
              className="hidden"
            />
          </div>

          {modeWarning && (
            <p className="mt-2.5 text-[12.5px] text-[var(--sev-mid)]">{modeWarning}</p>
          )}
          {errorMsg && (
            <p role="alert" className="mt-2.5 text-[13px] font-medium text-[var(--ios-red)]">
              {errorMsg}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-3 border-t ios-divider pt-4">
            <span className="numeric-text text-[12px] text-[var(--fg-muted)]">
              ⌘ / Ctrl + Enter
            </span>
            <motion.button
              type="button"
              disabled={isRunning}
              whileTap={{ scale: 0.96 }}
              onClick={() => runReview()}
              className="ios-btn-primary h-10 rounded-full px-6 text-[13.5px] font-semibold whitespace-nowrap cursor-pointer"
            >
              {isRunning ? '审校中…' : '开始审校'}
            </motion.button>
          </div>
        </motion.section>

        {/* Right: Results Glass Card (exact equal height with left card) */}
        <motion.section
          aria-label="审校结果"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.04 }}
          className="ios-glass flex min-h-[600px] flex-col p-6"
        >
          {/* Unified Card Header (Exact Same Height & Divider as Left Card) */}
          <div className="mb-5 flex min-h-[38px] flex-wrap items-center justify-between gap-2.5 border-b ios-divider pb-4">
            <div className="ios-track relative inline-flex h-9 items-center rounded-full p-1" role="group" aria-label="按级别筛选">
              {(
                [
                  { key: '', label: '全部', count: activeStats.total },
                  { key: 'high', label: '高', count: activeStats.high },
                  { key: 'mid', label: '中', count: activeStats.mid },
                  { key: 'low', label: '低', count: activeStats.low },
                ] as const
              ).map((tab) => {
                const on = filter === tab.key && !showHistory;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    onClick={() => {
                      setShowHistory(false);
                      setFilter(tab.key);
                    }}
                    className={`numeric-text relative z-10 flex h-7 items-center gap-1 rounded-full px-3 text-[12.5px] whitespace-nowrap cursor-pointer ${
                      on
                        ? 'font-semibold text-[var(--fg)]'
                        : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="ios-wb-filter"
                        transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                        className="ios-thumb absolute inset-0 -z-10 rounded-full"
                      />
                    )}
                    <span>{tab.label}</span>
                    <span className="opacity-70">{tab.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowHistory((v) => !v)}
                className={`ios-btn-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                  showHistory ? 'ring-1 ring-[var(--fg)]' : ''
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>历史</span>
                {historyItems.length > 0 && (
                  <span className="numeric-text opacity-75">{historyItems.length}</span>
                )}
              </motion.button>

              {currentResult && !showHistory && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={handleRecheck}
                  className="ios-btn-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>复审</span>
                </motion.button>
              )}
            </div>
          </div>

          {currentResult && !showHistory && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b ios-divider pb-3 text-[12.5px]">
              <span className="numeric-text text-[var(--fg-muted)]">
                {currentResult.tookMs} ms
                {currentResult.llmError ? ` · ${currentResult.llmError}` : ''}
              </span>
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleExportWordReport}
                  className="inline-flex items-center gap-1 font-medium text-[var(--fg)] hover:opacity-75 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Word</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportRevisedMarkdown}
                  className="font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)] cursor-pointer"
                >
                  修订稿
                </button>
                <button
                  type="button"
                  onClick={handleExportEditedText}
                  className="font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)] cursor-pointer"
                >
                  编辑稿
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdownReport}
                  className="font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)] cursor-pointer"
                >
                  报告
                </button>
              </div>
            </div>
          )}

          {showHistory ? (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="flex flex-1 flex-col divide-y divide-[var(--glass-hairline)]"
            >
              {historyItems.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center text-center text-[var(--fg-muted)]">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-[16px] bg-[var(--glass-track)] text-[var(--fg)]">
                    <Clock className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  <p className="text-[14px] font-medium text-[var(--fg)]">暂无历史</p>
                </div>
              ) : (
                historyItems.map((item) => (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileHover={{ x: 2 }}
                    onClick={() => handleLoadHistory(item)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-3.5 text-left hover:bg-[var(--glass-hover)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-[var(--fg)]">
                        {item.filename || item.text.slice(0, 32) || '在线稿件'}
                      </div>
                      <div className="numeric-text mt-0.5 text-[12px] text-[var(--fg-muted)]">
                        {item.ts} · {item.stats.chars} 字
                      </div>
                    </div>
                    <span className="numeric-text shrink-0 text-[13px] font-semibold text-[var(--fg)]">
                      {item.stats.total} 项
                    </span>
                  </motion.button>
                ))
              )}
            </motion.div>
          ) : !currentResult ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.18 }}
              className="flex flex-1 flex-col items-center justify-center px-6 text-center text-[var(--fg-muted)]"
            >
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-[18px] bg-[var(--glass-track)] text-[var(--fg)]">
                <FileText className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <p className="text-[15px] font-semibold text-[var(--fg)]">等待审校</p>
              <p className="mt-1 text-[13px]">粘贴正文或点选「示例稿」</p>
            </motion.div>
          ) : (
            <motion.div
              key={currentResult.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="flex flex-1 flex-col"
            >
              <div
                ref={resultTextRef}
                className={`mb-2 rounded-[16px] border border-transparent px-3 py-3 text-[15px] leading-[2.0] text-[var(--fg)] whitespace-pre-wrap break-words ${
                  hasResultSelection ? 'rs-selection-active' : 'border-b ios-divider rounded-none px-0 pt-0 pb-4'
                }`}
              >
                {currentResult.imagePreviewUrl && (
                  <img
                    src={currentResult.imagePreviewUrl}
                    alt={currentResult.filename || '图片'}
                    referrerPolicy="no-referrer"
                    className="mb-3 max-h-[200px] rounded-2xl object-contain"
                  />
                )}
                {highlightedNodes || <span className="text-[var(--fg-muted)]">—</span>}
              </div>

              <div className="divide-y divide-[var(--glass-hairline)]">
                {visibleFindings.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-10 text-center text-[var(--fg-muted)]">
                    <Check className="mb-1.5 h-6 w-6 text-[var(--ok)]" />
                    <p className="text-[14px] font-medium text-[var(--fg)]">无待处理项</p>
                  </div>
                ) : (
                  visibleFindings.map((f, idx) => {
                    const isDone = f.state === 'ok';
                    const isIgnored = f.state === 'ign';
                    const isSelected = activeMarkId === f.id;
                    return (
                      <motion.div
                        key={f.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: isDone ? 0.5 : isIgnored ? 0.35 : 1, y: 0 }}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                          delay: Math.min(idx * 0.02, 0.2),
                        }}
                        className={`py-3.5 rounded-xl px-2 -mx-2 ${
                          isSelected ? 'bg-[var(--ios-blue-soft)]/50' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[13.5px]">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${SEV_DOT_CLASS[f.severity]}`}
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              onClick={() => handleSelectMark(f.id)}
                              className="font-semibold text-[var(--fg)] hover:text-[var(--ios-blue)] cursor-pointer"
                            >
                              {f.type}
                            </button>
                            <span className={`text-[12px] font-medium ${SEV_COLOR_CLASS[f.severity]}`}>
                              {SEV_LABELS[f.severity]}
                            </span>
                            <span className="text-[12px] text-[var(--fg-muted)]">
                              · {f.source === 'rule' ? '规则' : '模型'}
                            </span>
                            {isDone && (
                              <span className="text-[12px] font-medium text-[var(--ok)]">· 已采纳</span>
                            )}
                            {isIgnored && (
                              <span className="text-[12px] text-[var(--fg-muted)]">· 已忽略</span>
                            )}
                          </div>

                          {f.state === '' && (
                            <div className="flex items-center gap-1.5">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() => handleAccept(f.id)}
                                className="ios-btn-glass h-7 rounded-full px-3 text-[12px] font-medium text-[var(--ok)] cursor-pointer"
                              >
                                采纳
                              </motion.button>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.94 }}
                                onClick={() => handleIgnore(f.id)}
                                className="ios-btn-glass h-7 rounded-full px-3 text-[12px] font-medium text-[var(--fg-secondary)] cursor-pointer"
                              >
                                忽略
                              </motion.button>
                            </div>
                          )}
                        </div>

                        <div
                          className={`mt-1.5 pl-4 text-[13.5px] text-[var(--fg-secondary)] ${
                            isDone ? 'line-through' : ''
                          }`}
                        >
                          「{f.quote}」 → {f.suggestion}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </motion.div>
          )}
        </motion.section>
      </div>

      {/* Floating Glass-Morphic AI Processing Status Indicator (Bottom-Right) */}
      <motion.div
        role="status"
        aria-live="polite"
        data-testid="ai-status-pill"
        data-ai-state={isRunning ? 'analyzing' : 'idle'}
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
        className="ios-nav fixed right-5 bottom-5 z-30 flex h-10 items-center gap-2.5 rounded-full px-4 text-[12.5px] font-medium text-[var(--fg)]"
      >
        <span className="relative flex h-2.5 w-2.5 items-center justify-center" aria-hidden="true">
          <span
            className={`absolute h-2.5 w-2.5 rounded-full ${
              isRunning
                ? 'bg-[var(--ios-blue)] rs-status-dot-pulse'
                : currentResult
                  ? 'bg-[var(--ok)]'
                  : 'bg-[var(--fg-muted)]'
            }`}
          />
          <span
            className={`relative h-2 w-2 rounded-full ${
              isRunning
                ? 'bg-[var(--ios-blue)]'
                : currentResult
                  ? 'bg-[var(--ok)]'
                  : 'bg-[var(--fg-muted)]'
            }`}
          />
        </span>

        <span className="whitespace-nowrap">
          {isRunning ? 'Analyzing…' : 'Idle'}
        </span>

        <span className="h-3 w-px bg-[var(--glass-hairline)]" aria-hidden="true" />

        <span className="numeric-text whitespace-nowrap text-[12px] text-[var(--fg-muted)]">
          {isRunning
            ? reviewMode === 'deep'
              ? 'AI 深度分析中'
              : '规则扫描中'
            : currentResult
              ? `已检出 ${activeStats.total} 项`
              : reviewMode === 'deep'
                ? 'AI 深度待命'
                : '普通模式待命'}
        </span>
      </motion.div>
    </div>
  );
}
