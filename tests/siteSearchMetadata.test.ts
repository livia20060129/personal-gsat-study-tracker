import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SITE_SEARCH_ORIGIN, SEARCH_PAGES, canonicalPageUrl, injectSearchMetadata,
  siteRobotsText, siteSitemapXml, searchResourceHeaders, cloudflareSearchHeaders } from '../src/config/siteSearchMetadata.ts';

test('the production search origin belongs to this edition and never comes from an incoming request', () => {
  const name = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).name;
  assert.equal(SITE_SEARCH_ORIGIN, name === 'gsat-study-tracker-public' ? 'https://gsat-study-tracker.liviayeh.dev' : 'https://myself.liviayeh.dev');
  assert.equal(canonicalPageUrl('https://other.test/todo'), undefined);
});

test('clean and legacy paths share one canonical without filter, date or OAuth data', () => {
  for (const path of ['/todo', 'todo.html', '/todo?period=week&item=english:英文文法總複習', '/todo.html?date=2026-11-30#english']) {
    assert.equal(canonicalPageUrl(path), SITE_SEARCH_ORIGIN + '/todo');
  }
  for (const path of ['/', 'index', '/index.html?google_auth=1&code=private#access_token=private']) assert.equal(canonicalPageUrl(path), SITE_SEARCH_ORIGIN + '/');
  assert.equal(canonicalPageUrl('/material.catalog.html'), SITE_SEARCH_ORIGIN + '/material.progress');
  assert.equal(canonicalPageUrl('/unknown-route'), undefined);
});

test('built HTML replaces conflicting canonical tags, stays idempotent and preserves content and legal descriptions', () => {
  const source = '<!doctype html><html><head>\n<link href="https://wrong.test/" rel="canonical">\n<meta name="description" content="原有法律說明"><title>待辦</title></head><body>原內容</body></html>';
  const result = injectSearchMetadata(source, 'todo.html');
  assert.equal([...result.matchAll(/rel="canonical"/g)].length, 1);
  assert.ok(result.includes(`href="${SITE_SEARCH_ORIGIN}/todo"`));
  assert.ok(result.includes('content="原有法律說明"'));
  assert.ok(result.includes('<body>原內容</body>'));
  assert.equal(injectSearchMetadata(result, 'todo.html'), result);
  const withoutDescription = injectSearchMetadata('<html><head>\n<title>首頁</title></head><body></body></html>', 'index.html');
  assert.match(withoutDescription, /name="description"/);
  assert.equal(injectSearchMetadata(withoutDescription, 'index.html'), withoutDescription);
  assert.equal(injectSearchMetadata(source, '404.html'), source);
});

test('robots and sitemap expose only final public page URLs, with no duplicate alias or synthetic modification dates', () => {
  const robots = siteRobotsText(), sitemap = siteSitemapXml();
  assert.equal(robots, `User-agent: *\nAllow: /\n\nSitemap: ${SITE_SEARCH_ORIGIN}/sitemap.xml\n`);
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  assert.equal(urls.length, SEARCH_PAGES.length);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(urls.every(url => new URL(url).origin === SITE_SEARCH_ORIGIN && !new URL(url).search));
  assert.doesNotMatch(sitemap, /\.html|material\.catalog|\.json|lastmod|private|access_token/);
  assert.match(sitemap, /xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9"/);
});

test('technical JSON can be crawled to read noindex while document pages remain indexable', () => {
  for (const path of ['/vocabulary-reference-manifest.json', '/app-release.json?version=1', '/dictionaries/ecdict-v1/manifest.json', '/offline-pages/index-hash.json', '/assets/ceecCoreMeanings-hash.json']) {
    assert.equal(searchResourceHeaders(path)['X-Robots-Tag'], 'noindex', path);
  }
  for (const path of ['/', '/todo', '/todo.html', '/privacy?lang=en', '/assets/app.js']) assert.equal(searchResourceHeaders(path)['X-Robots-Tag'], undefined);
  assert.equal(searchResourceHeaders('/robots.txt')['Content-Type'], 'text/plain; charset=utf-8');
  assert.equal(searchResourceHeaders('/sitemap.xml')['Content-Type'], 'application/xml; charset=utf-8');
  assert.match(cloudflareSearchHeaders(), /\/\*\.json\n  X-Robots-Tag: noindex/);
  assert.doesNotMatch(siteRobotsText(), /Disallow:.*json/);
});
