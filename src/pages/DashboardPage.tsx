import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  ShieldAlert,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { computeDashboardSummary, formatDuration } from '../core/analytics';
import type { UsageRecord } from '../types/review';

type TableFilter = 'all' | 'risk';

function RecordKindIcon({ kind }: { kind: UsageRecord['kind'] }) {
  if (kind === '图片') return <ImageIcon className="h-4 w-4" strokeWidth={2} />;
  if (kind === '视频') return <Video className="h-4 w-4" strokeWidth={2} />;
  return <FileText className="h-4 w-4" strokeWidth={2} />;
}

export function DashboardPage() {
  const {
    usageRecords,
    historyItems,
    exportUsageCsv,
    isAdmin,
    setPage,
    openDocumentInWorkbench,
  } = useApp();

  const [refreshTick, setRefreshTick] = useState(0);
  const [tableFilter, setTableFilter] = useState<TableFilter>('all');
  const tableSectionRef = useRef<HTMLElement | null>(null);

  const summary = useMemo(
    () => computeDashboardSummary(usageRecords, new Date()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [usageRecords, refreshTick]
  );

  const dailySeries = useMemo(() => {
    const findingsMap = new Map<string, number>();
    for (const rec of usageRecords) {
      const key = rec.ts.slice(0, 10);
      findingsMap.set(key, (findingsMap.get(key) || 0) + rec.total);
    }
    return summary.dailyTrend.map((bucket) => ({
      ...bucket,
      findings: findingsMap.get(bucket.dateKey) || 0,
    }));
  }, [summary.dailyTrend, usageRecords]);

  const maxChartVal = useMemo(() => {
    const rawMax = Math.max(
      1,
      ...dailySeries.map((d) => Math.max(d.count * 4, d.findings))
    );
    return Math.ceil(rawMax / 5) * 5;
  }, [dailySeries]);

  const atRiskRecords = useMemo(
    () =>
      [...usageRecords]
        .filter((r) => r.high > 0)
        .sort((a, b) => b.high - a.high || b.total - a.total),
    [usageRecords]
  );

  const attentionList = useMemo(
    () => (atRiskRecords.length > 0 ? atRiskRecords.slice(0, 3) : summary.topRecords.slice(0, 3)),
    [atRiskRecords, summary.topRecords]
  );

  const tableRecords = useMemo(() => {
    const base = tableFilter === 'risk' ? atRiskRecords : summary.topRecords;
    return base.slice(0, 8);
  }, [tableFilter, atRiskRecords, summary.topRecords]);

  const ruleTotal = useMemo(
    () => usageRecords.reduce((acc, r) => acc + r.rule, 0),
    [usageRecords]
  );
  const ruleShare =
    summary.totalFindings > 0 ? Math.round((ruleTotal / summary.totalFindings) * 100) : 0;

  const handleOpenRecord = (rec: UsageRecord) => {
    const match = historyItems.find((h) => h.id === rec.id);
    if (match) {
      openDocumentInWorkbench(match);
    } else {
      setPage('workbench');
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto w-[min(1200px,calc(100%-24px))] pt-6 pb-16 sm:w-[min(1200px,calc(100%-32px))]">
        <section className="ios-glass p-10 text-center">
          <h2 className="text-[16px] font-semibold text-[var(--fg)]">需要管理员权限</h2>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto w-[min(1200px,calc(100%-24px))] pt-6 pb-16 sm:w-[min(1200px,calc(100%-32px))]">
      {/* Top Asymmetric Liquid Glass Bento Row — Aligned to Exact Same Top Edge */}
      <div className="mb-5 grid gap-5 lg:grid-cols-[minmax(0,1.56fr)_minmax(0,1fr)] lg:items-stretch">
        {/* Left: Overview + Animated 7-Day Chart */}
        <motion.section
          aria-label="审校概览"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          className="ios-glass flex flex-col justify-between p-6"
        >
          <div>
            {/* Unified Card Header */}
            <div className="mb-5 flex min-h-[38px] flex-wrap items-center justify-between gap-3 border-b ios-divider pb-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">概览</h2>
                <span className="numeric-text text-[12.5px] text-[var(--fg-muted)]">近 7 天</span>
              </div>

              <div className="flex items-center gap-2">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setRefreshTick((n) => n + 1)}
                  className="ios-btn-glass flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[var(--ios-blue)]" />
                  <span>刷新</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={exportUsageCsv}
                  className="ios-btn-primary flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>导出 CSV</span>
                </motion.button>
              </div>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <div className="text-[13px] font-medium text-[var(--fg-secondary)]">累计发现</div>
                <div className="stat-number mt-1 text-[44px] leading-[1.04] font-semibold tracking-tight text-[var(--fg)]">
                  {summary.totalFindings}
                </div>
                <div className="numeric-text mt-2 text-[13px] text-[var(--fg-muted)]">
                  <span className="font-semibold text-[var(--ok)]">{summary.totalReviews} 次</span>
                  <span className="ml-1.5">审校</span>
                </div>
              </div>

              <div className="flex items-start gap-8 pt-1">
                <div>
                  <div className="text-[13px] font-medium text-[var(--fg-secondary)]">今日</div>
                  <div className="stat-number mt-1 text-[26px] leading-tight font-semibold tracking-tight text-[var(--fg)]">
                    {summary.todayReviews}
                  </div>
                  <div className="date-number mt-1 text-[12.5px] text-[var(--fg-muted)]">
                    {formatDuration(summary.avgTookMs)}
                  </div>
                </div>

                <div>
                  <div className="text-[13px] font-medium text-[var(--fg-secondary)]">高风险</div>
                  <div className="stat-number mt-1 text-[26px] leading-tight font-semibold tracking-tight text-[var(--ios-red)]">
                    {summary.highTotal}
                  </div>
                  <div className="numeric-text mt-1 text-[12.5px] text-[var(--fg-muted)]">
                    中 {summary.midTotal} · 低 {summary.lowTotal}
                  </div>
                </div>
              </div>
            </div>

            {/* Spring-Animated 7-Day Paired Chart */}
            <div className="mt-7">
              <div className="mb-2.5 flex items-center justify-between text-[12px] text-[var(--fg-muted)]">
                <span>每日趋势</span>
                <div className="flex items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--ios-indigo)]/35" />
                    <span>审校</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[var(--ios-blue)]" />
                    <span>发现</span>
                  </span>
                </div>
              </div>

              <div className="relative flex h-[132px] items-end gap-2 sm:gap-3 pt-4">
                <div className="pointer-events-none absolute inset-x-0 top-4 bottom-6 flex flex-col justify-between">
                  <div className="border-t border-dashed ios-divider" />
                  <div className="border-t border-dashed ios-divider" />
                  <div className="border-t ios-divider" />
                </div>

                {dailySeries.map((bucket, idx) => {
                  const isLatest = idx === dailySeries.length - 1;
                  const reviewBarH = Math.max(
                    8,
                    Math.round(((bucket.count * 4) / maxChartVal) * 86)
                  );
                  const findingBarH = Math.max(
                    8,
                    Math.round((bucket.findings / maxChartVal) * 86)
                  );

                  return (
                    <div
                      key={`${bucket.dateKey}-${refreshTick}`}
                      className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-2"
                    >
                      <div
                        className="flex h-[88px] w-full items-end justify-center gap-1.5"
                        title={`${bucket.dateKey}：审校 ${bucket.count}，发现 ${bucket.findings}`}
                      >
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 340,
                            damping: 26,
                            delay: idx * 0.04,
                          }}
                          className="w-[12px] sm:w-[14px] origin-bottom rounded-t-full rounded-b-[4px]"
                          style={{
                            height: `${reviewBarH}px`,
                            backgroundColor: 'var(--ios-indigo-soft)',
                          }}
                        />
                        <motion.div
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            type: 'spring',
                            stiffness: 340,
                            damping: 26,
                            delay: idx * 0.04 + 0.05,
                          }}
                          className="w-[12px] sm:w-[14px] origin-bottom rounded-t-full rounded-b-[4px]"
                          style={{
                            height: `${findingBarH}px`,
                            background: isLatest
                              ? 'var(--ink-solid)'
                              : 'linear-gradient(180deg, rgba(88,86,214,0.42) 0%, rgba(0,122,255,0.42) 100%)',
                          }}
                        />
                      </div>
                      <span className="date-number text-[11.5px] text-[var(--fg-muted)] whitespace-nowrap">
                        {bucket.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t ios-divider pt-3.5 text-[12.5px] text-[var(--fg-muted)]">
            <span className="numeric-text">规则拦截 {ruleShare}%</span>
            <span className="numeric-text">
              累计 {usageRecords.reduce((s, r) => s + r.chars, 0).toLocaleString('zh-CN')} 字
            </span>
          </div>
        </motion.section>

        {/* Right: Needs Attention */}
        <motion.section
          aria-label="需要关注"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.05 }}
          className="ios-glass flex flex-col justify-between p-6"
        >
          <div>
            {/* Unified Card Header */}
            <div className="mb-3 flex min-h-[38px] items-center justify-between gap-2 border-b ios-divider pb-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">需要关注</h2>
                <span className="numeric-text text-[13px] font-semibold text-[var(--ios-red)]">
                  {atRiskRecords.length}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[var(--glass-hairline)]">
              {attentionList.length === 0 ? (
                <div className="py-12 text-center text-[13.5px] text-[var(--fg-muted)]">
                  暂无高风险项
                </div>
              ) : (
                attentionList.map((rec, idx) => {
                  const tileStyle =
                    idx === 0
                      ? { backgroundColor: 'var(--ios-red-soft)', color: 'var(--ios-red)' }
                      : idx === 1
                        ? { backgroundColor: 'var(--ios-orange-soft)', color: 'var(--ios-orange)' }
                        : { backgroundColor: 'var(--ios-blue-soft)', color: 'var(--ios-blue)' };
                  return (
                    <motion.button
                      key={rec.id}
                      type="button"
                      whileHover={{ x: 2 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => handleOpenRecord(rec)}
                      className="group flex w-full items-center justify-between gap-3 py-3.5 text-left cursor-pointer"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px]"
                          style={tileStyle}
                        >
                          {idx === 0 ? (
                            <ShieldAlert className="h-4 w-4" strokeWidth={2} />
                          ) : (
                            <RecordKindIcon kind={rec.kind} />
                          )}
                        </span>

                        <div className="min-w-0">
                          <div className="numeric-text text-[12px] font-semibold text-[var(--ios-red)]">
                            高风险 {rec.high} · {rec.ts.slice(5, 10)}
                          </div>
                          <div className="mt-0.5 truncate text-[14px] font-semibold text-[var(--fg)]">
                            {rec.filename || '在线稿件'}
                          </div>
                          <div className="numeric-text mt-0.5 truncate text-[12px] text-[var(--fg-muted)]">
                            {rec.scenario} · 共 {rec.total} 项
                          </div>
                        </div>
                      </div>

                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--ios-blue)]" />
                    </motion.button>
                  );
                })
              )}
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setTableFilter('risk');
              tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="mt-3 flex w-full items-center justify-between border-t ios-divider pt-3.5 text-[13px] font-medium text-[var(--ios-blue)] hover:opacity-80 cursor-pointer"
          >
            <span className="numeric-text">查看全部 {atRiskRecords.length} 条高风险</span>
            <ArrowUpRight className="h-4 w-4" />
          </motion.button>
        </motion.section>
      </div>

      {/* Bottom Unified Glass Card with Internal Header Bar */}
      <motion.section
        ref={tableSectionRef}
        aria-label="审校记录"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 340, damping: 30, delay: 0.08 }}
        className="ios-glass overflow-hidden"
      >
        <div className="flex min-h-[70px] flex-wrap items-center justify-between gap-3 border-b ios-divider px-6 py-4">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-[15.5px] font-semibold tracking-tight text-[var(--fg)]">审校记录</h2>
            <span className="numeric-text text-[12.5px] text-[var(--fg-muted)]">
              {usageRecords.length}
            </span>
          </div>

          <div className="ios-track relative inline-flex h-9 items-center rounded-full p-1" role="group" aria-label="记录筛选">
            {(
              [
                { key: 'all', label: '全部', count: summary.topRecords.length },
                { key: 'risk', label: '高风险', count: atRiskRecords.length },
              ] as const
            ).map((tab) => {
              const on = tableFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTableFilter(tab.key)}
                  className={`numeric-text relative z-10 flex h-7 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] whitespace-nowrap cursor-pointer ${
                    on
                      ? 'font-semibold text-[var(--fg)]'
                      : 'font-medium text-[var(--fg-secondary)] hover:text-[var(--fg)]'
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="ios-dash-filter"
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

        <table className="w-full border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b ios-divider text-[12px] text-[var(--fg-muted)]">
              <th className="py-3.5 pl-6 pr-4 font-medium whitespace-nowrap">稿件</th>
              <th className="py-3.5 px-4 font-medium whitespace-nowrap">状态</th>
              <th className="py-3.5 px-4 font-medium whitespace-nowrap">风险密度</th>
              <th className="hidden sm:table-cell py-3.5 px-4 font-medium whitespace-nowrap">类型</th>
              <th className="py-3.5 px-4 font-medium whitespace-nowrap">时间</th>
              <th className="py-3.5 pr-6 pl-2 text-right font-medium whitespace-nowrap" aria-label="打开" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--glass-hairline)]">
            {tableRecords.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-[var(--fg-muted)]">
                  暂无记录
                </td>
              </tr>
            ) : (
              tableRecords.map((rec) => {
                const isAtRisk = rec.high > 0;
                const barWidth = rec.total > 0 ? Math.max(12, Math.min(100, rec.total * 10)) : 8;

                return (
                  <tr
                    key={rec.id}
                    onClick={() => handleOpenRecord(rec)}
                    className="group hover:bg-[var(--glass-hover)] cursor-pointer"
                  >
                    <td className="py-3.5 pl-6 pr-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px]"
                          style={{
                            backgroundColor: isAtRisk
                              ? 'var(--ios-red-soft)'
                              : 'var(--ios-green-soft)',
                            color: isAtRisk ? 'var(--ios-red)' : 'var(--ok)',
                          }}
                        >
                          <RecordKindIcon kind={rec.kind} />
                        </span>
                        <div className="min-w-0">
                          <div className="max-w-[260px] truncate font-semibold text-[var(--fg)]">
                            {rec.filename || '在线稿件'}
                          </div>
                          <div className="text-[12px] text-[var(--fg-muted)]">{rec.scenario}</div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`numeric-text text-[13px] font-medium ${
                          isAtRisk ? 'text-[var(--ios-red)]' : 'text-[var(--ok)]'
                        }`}
                      >
                        {isAtRisk ? `高风险 ${rec.high}` : '正常'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 w-[84px] overflow-hidden rounded-full bg-[var(--glass-track)]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                            className="h-full origin-left rounded-full"
                            style={{
                              width: `${barWidth}%`,
                              background: isAtRisk
                                ? 'linear-gradient(90deg, var(--ios-orange), var(--ios-red))'
                                : 'linear-gradient(90deg, var(--ios-blue), var(--ios-green))',
                            }}
                          />
                        </div>
                        <span className="table-number text-[12.5px] font-medium text-[var(--fg-secondary)]">
                          {rec.total}
                        </span>
                      </div>
                    </td>

                    <td className="hidden sm:table-cell py-3.5 px-4 text-[var(--fg-secondary)] whitespace-nowrap">
                      {rec.kind}
                    </td>

                    <td className="date-number py-3.5 px-4 text-[12.5px] text-[var(--fg-secondary)] whitespace-nowrap">
                      {rec.ts.slice(5, 16)}
                    </td>

                    <td className="py-3.5 pr-6 pl-2 text-right whitespace-nowrap">
                      <ArrowUpRight className="inline-block h-4 w-4 text-[var(--fg-muted)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--ios-blue)]" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </motion.section>
    </div>
  );
}
