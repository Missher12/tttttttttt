import type { PageId, ReviewResult, ReviewRule, UsageRecord } from '../types/review';

export type CommandItemKind = 'view' | 'document' | 'rule';

export interface CommandItem {
  id: string;
  kind: CommandItemKind;
  title: string;
  subtitle: string;
  meta?: string;
  targetPage: PageId;
  historyResult?: ReviewResult;
  rulePattern?: string;
}

const VIEW_COMMANDS: CommandItem[] = [
  {
    id: 'view-workbench',
    kind: 'view',
    title: '工作台',
    subtitle: '稿件审校与在线修订',
    meta: '视图',
    targetPage: 'workbench',
  },
  {
    id: 'view-dashboard',
    kind: 'view',
    title: '看板',
    subtitle: '用量统计与风险趋势',
    meta: '视图',
    targetPage: 'dashboard',
  },
  {
    id: 'view-admin',
    kind: 'view',
    title: '知识库',
    subtitle: '审校规则检索与维护',
    meta: '视图',
    targetPage: 'admin',
  },
  {
    id: 'view-settings',
    kind: 'view',
    title: '设置',
    subtitle: '模型服务、主题与账号',
    meta: '视图',
    targetPage: 'settings',
  },
];

export function buildCommandItems(
  historyItems: ReviewResult[],
  usageRecords: UsageRecord[],
  rules: ReviewRule[]
): CommandItem[] {
  const seenDocIds = new Set<string>();
  const docItems: CommandItem[] = [];

  for (const h of historyItems.slice(0, 6)) {
    seenDocIds.add(h.id);
    docItems.push({
      id: `doc-${h.id}`,
      kind: 'document',
      title: h.filename || h.text.slice(0, 26) || '在线审校稿件',
      subtitle: `${h.ts} · ${h.stats.total} 项发现`,
      meta: h.mode === 'deep' ? 'AI' : '普通',
      targetPage: 'workbench',
      historyResult: h,
    });
  }

  for (const u of usageRecords.slice(0, 6)) {
    if (seenDocIds.has(u.id)) continue;
    docItems.push({
      id: `usage-${u.id}`,
      kind: 'document',
      title: u.filename || '在线稿件',
      subtitle: `${u.ts} · ${u.scenario} · ${u.total} 项`,
      meta: u.high > 0 ? `高 ${u.high}` : u.kind,
      targetPage: 'dashboard',
    });
  }

  const ruleItems: CommandItem[] = rules.slice(0, 8).map((r) => ({
    id: `rule-${r.id}`,
    kind: 'rule',
    title: r.pattern,
    subtitle: `${r.type}${r.replace ? ` → ${r.replace}` : ''}`,
    meta: `命中 ${r.hits}`,
    targetPage: 'admin',
    rulePattern: r.pattern,
  }));

  return [...VIEW_COMMANDS, ...docItems, ...ruleItems];
}

export function filterCommandItems(items: CommandItem[], query: string): CommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    // Show all views + top 5 recent docs by default
    const views = items.filter((i) => i.kind === 'view');
    const docs = items.filter((i) => i.kind === 'document').slice(0, 5);
    return [...views, ...docs];
  }
  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      (item.meta && item.meta.toLowerCase().includes(q))
  );
}
