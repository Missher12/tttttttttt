export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 2 || trimmed.length > 24) {
    return '用户名长度需为 2-24 位';
  }
  if (!/^[\u4e00-\u9fa5A-Za-z0-9_]+$/.test(trimmed)) {
    return '用户名仅支持中文字母、数字与下划线';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return '密码长度不能少于 8 位';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return '密码必须同时包含字母和数字';
  }
  return null;
}

export function validateRuleForm(pattern: string, type: string): string | null {
  if (!pattern.trim()) {
    return '请填写规则模式（正则或关键词）';
  }
  try {
    new RegExp(pattern.trim());
  } catch (err) {
    return `正则表达式无效：${err instanceof Error ? err.message : '语法错误'}`;
  }
  if (!type.trim()) {
    return '请填写差错类型';
  }
  return null;
}

export function parseConnectionJson(raw: string): {
  ok: boolean;
  baseUrl?: string;
  apiKey?: string;
  autoAppendedV1?: boolean;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return { ok: false, error: '连接配置解析失败：不是有效的 JSON 格式' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: '连接配置必须为 JSON 对象' };
  }
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.url !== 'string' || !obj.url.trim() || typeof obj.key !== 'string' || !obj.key.trim()) {
    return { ok: false, error: '连接配置缺少 url 或 key 字段（应为 new-api 渠道连接 JSON）' };
  }
  let url = obj.url.trim();
  let autoAppendedV1 = false;
  if (!/\/v1\/?$/i.test(url)) {
    url = `${url.replace(/\/+$/, '')}/v1`;
    autoAppendedV1 = true;
  }
  return {
    ok: true,
    baseUrl: url,
    apiKey: obj.key.trim(),
    autoAppendedV1,
  };
}

export function maskApiKey(key: string): string {
  const clean = key.trim();
  if (!clean) return '';
  if (clean.length <= 8) return `${clean.slice(0, 2)}••••`;
  return `${clean.slice(0, 5)}••••${clean.slice(-4)}`;
}
