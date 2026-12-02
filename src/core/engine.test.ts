import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptFinding,
  buildAutoRevisedDocument,
  ignoreFinding,
  runReviewEngine,
  testRegexAgainstSample,
} from './ruleEngine';
import { computeDashboardSummary, serializeUsageToCsv } from './analytics';
import {
  parseConnectionJson,
  validatePassword,
  validateRuleForm,
  validateUsername,
} from './validation';
import { buildCommandItems, filterCommandItems } from './commandSearch';
import { SAMPLE_MANUSCRIPT, SEED_RULES, createSeedUsageRecords } from '../data/seedData';

test('runReviewEngine matches sample manuscript rules accurately in fast mode', () => {
  const result = runReviewEngine(SAMPLE_MANUSCRIPT, SEED_RULES, 'fast', true);
  assert.ok(result.findings.length >= 12, 'should detect at least 12 seeded rule matches');
  assert.equal(result.stats.total, result.findings.length);
  assert.equal(result.stats.llm, 0);
  assert.equal(
    result.stats.high + result.stats.mid + result.stats.low,
    result.stats.total
  );
  // Ensure spans are sorted and non-overlapping
  for (let i = 1; i < result.findings.length; i++) {
    assert.ok(result.findings[i].start >= result.findings[i - 1].end);
  }
});

test('runReviewEngine deep mode includes AI contextual findings when LLM is ready', () => {
  const fast = runReviewEngine(SAMPLE_MANUSCRIPT, SEED_RULES, 'fast', true);
  const deep = runReviewEngine(SAMPLE_MANUSCRIPT, SEED_RULES, 'deep', true);
  assert.ok(deep.findings.length > fast.findings.length);
  assert.ok(deep.stats.llm > 0);
});

test('acceptFinding updates text inline and shifts subsequent finding offsets accurately', () => {
  const text = '广西省的项目非常精采。';
  const { findings } = runReviewEngine(text, SEED_RULES, 'fast', false);
  assert.equal(findings.length, 2);

  const first = findings[0];
  assert.equal(first.quote, '广西省');

  const afterFirst = acceptFinding(text, findings, first.id);
  assert.equal(afterFirst.text, '广西壮族自治区的项目非常精采。');
  assert.equal(afterFirst.findings[0].state, 'ok');

  // Second finding offset must point to '精采' in the updated string
  const second = afterFirst.findings[1];
  assert.equal(afterFirst.text.slice(second.start, second.end), '精采');

  const afterSecond = acceptFinding(afterFirst.text, afterFirst.findings, second.id);
  assert.equal(afterSecond.text, '广西壮族自治区的项目非常精彩。');
});

test('ignoreFinding marks target finding ignored without modifying text', () => {
  const { findings } = runReviewEngine('这里很精采', SEED_RULES, 'fast', false);
  const next = ignoreFinding(findings, findings[0].id);
  assert.equal(next[0].state, 'ign');
});

test('buildAutoRevisedDocument applies replaceable rules and keeps manual suggestions', () => {
  const text = '广西省的产品药到病除，效果精采。';
  const { findings } = runReviewEngine(text, SEED_RULES, 'fast', false);
  const res = buildAutoRevisedDocument(text, findings);
  assert.equal(res.applied, 2);
  assert.equal(res.revisedText, '广西壮族自治区的产品药到病除，效果精彩。');
  assert.equal(res.manualSuggestions.length, 1);
  assert.equal(res.manualSuggestions[0].quote, '药到病除');
});

test('testRegexAgainstSample handles valid matches, misses, and invalid regex', () => {
  const hit = testRegexAgainstSample('帐号', '请登录您的帐号');
  assert.equal(hit.valid, true);
  assert.equal(hit.matched, '帐号');

  const miss = testRegexAgainstSample('帐号', '请登录您的账号');
  assert.equal(miss.valid, true);
  assert.equal(miss.matched, null);

  const invalid = testRegexAgainstSample('[未闭合', '测试');
  assert.equal(invalid.valid, false);
  assert.ok(invalid.error);
});

test('computeDashboardSummary aggregates metrics, 7-day trend, and Top 10 order', () => {
  const records = createSeedUsageRecords();
  const summary = computeDashboardSummary(records, new Date());
  assert.equal(summary.totalReviews, records.length);
  assert.equal(summary.dailyTrend.length, 7);
  assert.ok(summary.todayReviews >= 2);
  assert.equal(
    summary.highTotal + summary.midTotal + summary.lowTotal,
    summary.totalFindings
  );
  assert.ok(summary.topRecords[0].total >= summary.topRecords[1].total);

  const csv = serializeUsageToCsv(records);
  assert.ok(csv.startsWith('ts,kind,scenario,filename'));
  assert.equal(csv.split('\n').length, records.length + 1);
});

test('validation utilities enforce user, password, rule, and JSON import contracts', () => {
  assert.equal(validateUsername('a'), '用户名长度需为 2-24 位');
  assert.equal(validateUsername('editor_01'), null);
  assert.equal(validatePassword('1234567'), '密码长度不能少于 8 位');
  assert.equal(validatePassword('abcdefgh'), '密码必须同时包含字母和数字');
  assert.equal(validatePassword('Review2026'), null);

  assert.ok(validateRuleForm('', '术语统一'));
  assert.equal(validateRuleForm('帐号', '术语统一'), null);

  const parsed = parseConnectionJson('{"url":"https://gw.example.com","key":"sk-1234567890"}');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.baseUrl, 'https://gw.example.com/v1');
  assert.equal(parsed.autoAppendedV1, true);

  const bad = parseConnectionJson('{not json}');
  assert.equal(bad.ok, false);
});

test('commandSearch builds views, recent documents, and rules and filters accurately', () => {
  const usage = createSeedUsageRecords();
  const items = buildCommandItems([], usage, SEED_RULES);

  const defaultResults = filterCommandItems(items, '');
  assert.equal(defaultResults.filter((i) => i.kind === 'view').length, 4);
  assert.ok(defaultResults.filter((i) => i.kind === 'document').length > 0);

  const settingsMatches = filterCommandItems(items, '设置');
  assert.ok(settingsMatches.some((i) => i.targetPage === 'settings'));

  const ruleMatches = filterCommandItems(items, '广西省');
  assert.ok(ruleMatches.some((i) => i.kind === 'rule' && i.rulePattern === '广西省'));
});

