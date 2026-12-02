export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildWordCompatibleHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<style>
  body { font-family: "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.8; color: #111; padding: 24px; }
  h1 { font-size: 20px; border-bottom: 1px solid #ddd; padding-bottom: 8px; }
  .item { margin: 10px 0; padding: 8px 12px; border-bottom: 1px solid #eee; }
</style>
</head>
<body>
  <h1>${title}</h1>
  ${bodyHtml}
</body>
</html>`;
}
