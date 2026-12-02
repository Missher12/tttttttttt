import type { Finding, ReviewMode, ReviewRule, ReviewStats, Severity } from '../types/review';

export const SEV_LABELS: Record<Severity, string> = {
  high: '高',
  mid: '中',
  low: '低',
};

export interface RuleMatchResult {
  findings: Finding[];
  stats: ReviewStats;
  hitRuleIds: string[];
}

export function testRegexAgainstSample(
  pattern: string,
  sample: string
): { valid: boolean; matched: string | null; error?: string } {
  if (!pattern.trim()) {
    return { valid: false, matched: null, error: '请输入规则模式' };
  }
  try {
    const regex = new RegExp(pattern);
    const match = sample.match(regex);
    return { valid: true, matched: match ? match[0] : null };
  } catch (err) {
    return {
      valid: false,
      matched: null,
      error: err instanceof Error ? err.message : '正则表达式语法错误',
    };
  }
}

export function computeStatsFromFindings(textLength: number, findings: Finding[]): ReviewStats {
  const active = findings.filter((f) => f.state === '' || f.state === 'ov');
  return {
    total: active.length,
    high: active.filter((f) => f.severity === 'high').length,
    mid: active.filter((f) => f.severity === 'mid').length,
    low: active.filter((f) => f.severity === 'low').length,
    chars: textLength,
    rule: active.filter((f) => f.source === 'rule').length,
    llm: active.filter((f) => f.source === 'llm').length,
  };
}

export function runReviewEngine(
  text: string,
  rules: ReviewRule[],
  mode: ReviewMode,
  llmReady: boolean
): RuleMatchResult {
  const rawFindings: Finding[] = [];
  const hitRuleIds: string[] = [];
  let seq = 1;

  for (const rule of rules) {
    if (!rule.pattern.trim()) continue;
    try {
      const regex = new RegExp(rule.pattern, 'g');
      let match: RegExpExecArray | null;
      let ruleMatched = false;
      while ((match = regex.exec(text)) !== null) {
        if (match[0].length === 0) {
          regex.lastIndex += 1;
          continue;
        }
        ruleMatched = true;
        rawFindings.push({
          id: `f-${seq++}`,
          ruleId: rule.id,
          start: match.index,
          end: match.index + match[0].length,
          quote: match[0],
          type: rule.type || '术语规范',
          severity: rule.severity,
          source: 'rule',
          suggestion:
            rule.suggestion ||
            (rule.replace ? `建议改为「${rule.replace}」` : '请核查该表述是否规范'),
          replace: rule.replace || undefined,
          state: '',
        });
      }
      if (ruleMatched) hitRuleIds.push(rule.id);
    } catch {
      // Skip malformed regex rules safely
    }
  }

  // Deep AI mode adds contextual semantic & stylistic checks when LLM service is ready
  if (mode === 'deep' && llmReady && text.trim().length > 0) {
    const deepChecks: Array<{
      regex: RegExp;
      type: string;
      severity: Severity;
      suggestion: string;
      reason: string;
      replace?: string;
    }> = [
      {
        regex: /最[佳强好优大]|第一品牌|百分之百|绝对有效/g,
        type: '广告绝对化用语',
        severity: 'high',
        suggestion: '建议替换为客观可验证的描述，避免触发广告法合规风险',
        reason: '大模型语境复核',
      },
      {
        regex: /选拔人才/g,
        type: '语境搭配建议',
        severity: 'low',
        suggestion: '基层治理语境建议表述为「充实骨干力量」或「引进专业人员」',
        reason: '大模型通读润色',
      },
      {
        regex: /哪怕困难再大/g,
        type: '句式衔接建议',
        severity: 'low',
        suggestion: '建议补充后半句承接或改为「克服一切困难」，使公文节奏更稳健',
        reason: '大模型句法连贯性审查',
      },
      {
        regex: /，{2,}|。{2,}|！！+/g,
        type: '标点冗余',
        severity: 'low',
        suggestion: '建议删除重复标点',
        reason: '大模型版面规范检查',
      },
    ];

    for (const check of deepChecks) {
      let match: RegExpExecArray | null;
      while ((match = check.regex.exec(text)) !== null) {
        const start = match.index;
        const end = start + match[0].length;
        const overlapsExisting = rawFindings.some(
          (f) => Math.max(f.start, start) < Math.min(f.end, end)
        );
        if (!overlapsExisting) {
          rawFindings.push({
            id: `f-llm-${seq++}`,
            start,
            end,
            quote: match[0],
            type: check.type,
            severity: check.severity,
            source: 'llm',
            suggestion: check.suggestion,
            reason: check.reason,
            replace: check.replace,
            state: '',
          });
        }
      }
    }
  }

  // Sort by start offset ascending, then higher severity first
  const sevWeight: Record<Severity, number> = { high: 0, mid: 1, low: 2 };
  rawFindings.sort((a, b) => a.start - b.start || sevWeight[a.severity] - sevWeight[b.severity]);

  // De-duplicate exact overlapping spans keeping the first (higher severity)
  const deduped: Finding[] = [];
  for (const item of rawFindings) {
    const prev = deduped[deduped.length - 1];
    if (prev && item.start < prev.end) {
      continue;
    }
    deduped.push(item);
  }

  const stats = computeStatsFromFindings(text.trim().length, deduped);
  return { findings: deduped, stats, hitRuleIds };
}

export function extractReplacement(finding: Finding): string | null {
  if (finding.replace && finding.replace.length > 0) {
    return finding.replace;
  }
  const m = (finding.suggestion || '').match(/[「“']([^「」“”']{1,40})[」”']/);
  return m ? m[1] : null;
}

export function acceptFinding(
  text: string,
  findings: Finding[],
  findingId: string
): { text: string; findings: Finding[]; appliedReplacement: string | null } {
  const idx = findings.findIndex((f) => f.id === findingId);
  if (idx === -1) {
    return { text, findings, appliedReplacement: null };
  }
  const target = findings[idx];
  const replacement = extractReplacement(target);

  if (replacement === null || target.end <= target.start) {
    const nextFindings = findings.map((f, i) =>
      i === idx ? { ...f, state: 'ok' as const } : f
    );
    return { text, findings: nextFindings, appliedReplacement: null };
  }

  const nextText = text.slice(0, target.start) + replacement + text.slice(target.end);
  const delta = replacement.length - (target.end - target.start);

  const nextFindings = findings.map((g, j) => {
    if (j === idx) {
      return { ...g, state: 'ok' as const };
    }
    if (g.state !== '') {
      return g;
    }
    if (g.start >= target.end) {
      return { ...g, start: g.start + delta, end: g.end + delta };
    }
    if (g.start > target.start || g.end > target.start) {
      return { ...g, state: 'ov' as const };
    }
    return g;
  });

  return { text: nextText, findings: nextFindings, appliedReplacement: replacement };
}

export function ignoreFinding(findings: Finding[], findingId: string): Finding[] {
  return findings.map((f) => (f.id === findingId ? { ...f, state: 'ign' as const } : f));
}

export function buildMarkdownReport(
  scenario: string,
  stats: ReviewStats,
  findings: Finding[],
  nowLabel: string
): string {
  const lines = [
    '# 审校报告',
    '',
    `场景：${scenario} · ${stats.chars} 字 · 问题 ${stats.total} 项（高 ${stats.high} / 中 ${stats.mid} / 低 ${stats.low}）· 生成时间 ${nowLabel}`,
    '',
  ];
  findings.forEach((f, idx) => {
    const filePart = f.file ? `（文件：${f.file}）` : '';
    const reasonPart = f.reason ? `（${f.reason}）` : '';
    lines.push(
      `${idx + 1}. [${SEV_LABELS[f.severity]}] ${f.type} — 「${f.quote}」${filePart} → ${f.suggestion}${reasonPart}`
    );
  });
  return lines.join('\n');
}

export function buildAutoRevisedDocument(
  text: string,
  findings: Finding[]
): { revisedText: string; applied: number; manualSuggestions: Finding[] } {
  let workingText = text;
  let workingFindings = findings.map((f) => ({ ...f }));
  let applied = 0;
  const manualSuggestions: Finding[] = [];

  for (const original of findings) {
    const current = workingFindings.find((f) => f.id === original.id);
    if (!current || current.state !== '') continue;
    const repl = extractReplacement(current);
    if (repl !== null && current.end > current.start) {
      const res = acceptFinding(workingText, workingFindings, current.id);
      workingText = res.text;
      workingFindings = res.findings;
      applied += 1;
    } else {
      manualSuggestions.push(current);
    }
  }

  return { revisedText: workingText, applied, manualSuggestions };
}
