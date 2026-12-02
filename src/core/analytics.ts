import type { UsageRecord } from '../types/review';

export interface DailyBucket {
  dateKey: string;
  label: string;
  count: number;
}

export interface DashboardSummary {
  totalReviews: number;
  todayReviews: number;
  todayKey: string;
  avgTookMs: number;
  totalFindings: number;
  highTotal: number;
  midTotal: number;
  lowTotal: number;
  dailyTrend: DailyBucket[];
  topRecords: UsageRecord[];
}

export function formatDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${formatDateKey(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function computeDashboardSummary(
  records: UsageRecord[],
  referenceDate: Date = new Date()
): DashboardSummary {
  const todayKey = formatDateKey(referenceDate);
  const todayReviews = records.filter((r) => r.ts.slice(0, 10) === todayKey).length;

  let totalFindings = 0;
  let highTotal = 0;
  let midTotal = 0;
  let lowTotal = 0;
  let tookSum = 0;
  let tookCount = 0;

  for (const r of records) {
    totalFindings += r.total || 0;
    highTotal += r.high || 0;
    midTotal += r.mid || 0;
    lowTotal += r.low || 0;
    if (Number.isFinite(r.tookMs) && r.tookMs > 0) {
      tookSum += r.tookMs;
      tookCount += 1;
    }
  }

  const avgTookMs = tookCount > 0 ? Math.round(tookSum / tookCount) : 0;

  const dailyTrend: DailyBucket[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - i);
    const key = formatDateKey(d);
    const count = records.filter((r) => r.ts.slice(0, 10) === key).length;
    dailyTrend.push({
      dateKey: key,
      label: key.slice(5),
      count,
    });
  }

  const topRecords = [...records]
    .sort((a, b) => (b.total || 0) - (a.total || 0) || b.ts.localeCompare(a.ts))
    .slice(0, 10);

  return {
    totalReviews: records.length,
    todayReviews,
    todayKey,
    avgTookMs,
    totalFindings,
    highTotal,
    midTotal,
    lowTotal,
    dailyTrend,
    topRecords,
  };
}

export function formatDuration(ms: number): string {
  if (!ms || ms <= 0) return '—';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} 秒` : `${ms} 毫秒`;
}

export function serializeUsageToCsv(records: UsageRecord[]): string {
  const header = 'ts,kind,scenario,filename,chars,total,high,mid,low,rule,llm,took_ms,version';
  const rows = records.map((r) =>
    [
      r.ts,
      r.kind,
      r.scenario,
      `"${(r.filename || '').replace(/"/g, '""')}"`,
      r.chars,
      r.total,
      r.high,
      r.mid,
      r.low,
      r.rule,
      r.llm,
      r.tookMs,
      r.version,
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
