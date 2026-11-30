/** Public page identity is fixed at build time and never contains account or filter data. */
export const SITE_SEARCH_ORIGIN = 'https://myself.liviayeh.dev';
export const SEARCH_PAGES = [
  { file: 'index.html', path: '/', description: 'Study Tracker：整理每日讀書紀錄、待辦事項、教材進度與英文單字，透過週／月總結掌握學習狀態。' },
  { file: 'todo.html', path: '/todo', description: '依科目與期間整理逾期待辦，記錄完成進度與學習時間。' },
  { file: 'summary.html', path: '/summary', description: '查看每週與每月的學習時間、完成率、科目分配及作息統計。' },
  { file: 'material.progress.html', path: '/material.progress', description: '管理讀書教材與章節範圍，依實際紀錄查看各科教材完成進度。' },
  { file: 'vocabulary.review.html', path: '/vocabulary.review', description: '複習記錄過的英文單字、組合與句子，查閱翻譯、聆聽發音並匯出學習單。' },
  { file: 'gpt.prompt.html', path: '/gpt.prompt', description: '讀書排程與進度管理的參考指引，整理教材、範圍與 Google Calendar 排程規則。' },
  { file: 'privacy.html', path: '/privacy', description: 'Study Tracker 隱私權政策與資料使用說明。' },
  { file: 'terms.html', path: '/terms', description: 'Study Tracker 服務條款與使用說明。' },
  { file: 'support.html', path: '/support', description: 'Study Tracker 使用者支援與聯絡方式。' },
  { file: 'vocabulary.sources.html', path: '/vocabulary.sources', description: 'Study Tracker 英文詞庫、中文翻譯與詞性資料的來源及授權說明。' },
] as const;

function searchPage(path: string): typeof SEARCH_PAGES[number] | undefined {
  const clean = path.split(/[?#]/, 1)[0].replace(/^\//, '');
  let file = !clean || clean === 'index' ? 'index.html' : clean.endsWith('.html') ? clean : clean + '.html';
  if (file === 'material.catalog.html') file = 'material.progress.html';
  return SEARCH_PAGES.find(page => page.file === file);
}

export function canonicalPageUrl(path: string): string | undefined {
  const page = searchPage(path);
  return page ? SITE_SEARCH_ORIGIN + page.path : undefined;
}

export function injectSearchMetadata(html: string, path: string): string {
  const page = searchPage(path);
  if (!page) return html;
  const clean = html.replace(/<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>\s*/gi, '');
  const canonical = `<link rel="canonical" href="${SITE_SEARCH_ORIGIN + page.path}">`;
  // Preserve legal-page descriptions and their language switch rather than replacing them.
  const description = /<meta\b[^>]*\bname\s*=\s*["']description["']/i.test(clean) ? ''
    : `\n<meta name="description" content="${page.description}">`;
  return clean.replace(/(<head\b[^>]*>\s*)/i, `$1${canonical}${description}\n`);
}

export function siteRobotsText(): string {
  // Keep JSON crawlable so Google can read its X-Robots-Tag: noindex response.
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_SEARCH_ORIGIN}/sitemap.xml\n`;
}

export function siteSitemapXml(): string {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + SEARCH_PAGES.map(page => `  <url><loc>${SITE_SEARCH_ORIGIN + page.path}</loc></url>`).join('\n') + '\n</urlset>\n';
}

export function searchResourceHeaders(path: string): Record<string, string> {
  const pathname = path.split(/[?#]/, 1)[0];
  if (pathname === '/robots.txt') return { 'Content-Type': 'text/plain; charset=utf-8' };
  if (pathname === '/sitemap.xml') return { 'Content-Type': 'application/xml; charset=utf-8' };
  if (/\.json$/i.test(pathname) || ['/manifest.webmanifest', '/app-worker.js', '/404.html'].includes(pathname)) return { 'X-Robots-Tag': 'noindex' };
  return {};
}

export function cloudflareSearchHeaders(): string {
  return '\n/robots.txt\n  Content-Type: text/plain; charset=utf-8\n'
    + '\n/sitemap.xml\n  Content-Type: application/xml; charset=utf-8\n'
    + '\n/*.json\n  X-Robots-Tag: noindex\n'
    + '\n/404.html\n  X-Robots-Tag: noindex\n';
}
