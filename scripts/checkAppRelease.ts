import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { offlineAssetPath, offlineDocumentSource, type OfflineRelease } from './pwaBuild.ts';
import { SITE_SEARCH_ORIGIN, SEARCH_PAGES, siteRobotsText, siteSitemapXml } from '../src/config/siteSearchMetadata.ts';

const root = resolve('dist');
const release = JSON.parse(readFileSync(resolve(root, 'app-release.json'), 'utf8')) as OfflineRelease;
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
assert.equal(release.version, pkg.version, 'Offline release must match the app package');
assert.match(release.id, /^[a-f0-9]{20}$/);
assert.equal(new Set(release.resources.map(row => row.path)).size, release.resources.length);
assert.deepEqual(release.pages, release.resources.filter(row => row.path.endsWith('.html')).map(row => row.path));
let bytes = 0;
for (const resource of release.resources) {
  const file = resolve(root, resource.path);
  assert.ok(file.startsWith(root + sep) && offlineAssetPath(resource.path), 'Unexpected release resource: ' + resource.path);
  const content = readFileSync(file);
  assert.equal(content.length, resource.bytes, resource.path + ': size mismatch');
  assert.equal(createHash('sha256').update(content).digest('hex'), resource.hash, resource.path + ': hash mismatch');
  if (resource.path.endsWith('.html')) {
    assert.equal(resource.source, offlineDocumentSource(resource.path, resource.hash), 'Missing CDN-independent offline document');
    const payload = JSON.parse(readFileSync(resolve(root, resource.source), 'utf8'));
    assert.equal(payload.html, content.toString('utf8'), resource.path + ': offline copy differs');
  }
  bytes += content.length;
}
for (const required of ['index.html', 'todo.html', 'summary.html', 'material.progress.html', 'vocabulary.review.html', 'gpt.prompt.html']) {
  assert.ok(release.pages.includes(required), required + ': missing offline entry');
}
const worker = readFileSync(resolve(root, 'app-worker.js'), 'utf8');
assert.ok(worker.includes('const RELEASE = ' + JSON.stringify(release) + ';'), 'Worker and release index differ');
assert.ok(!worker.includes('__GSAT_RELEASE__'), 'Unbuilt worker template');
assert.match(readFileSync(resolve(root, '_headers'), 'utf8'), /\/app-worker\.js\n[\s\S]*Cache-Control: no-cache, no-store/);
assert.equal(readFileSync(resolve(root, 'robots.txt'), 'utf8'), siteRobotsText(), 'robots.txt must be actual crawler instructions');
assert.equal(readFileSync(resolve(root, 'sitemap.xml'), 'utf8'), siteSitemapXml(), 'Sitemap must contain this edition\'s final URLs');
for (const page of SEARCH_PAGES) {
  const html = readFileSync(resolve(root, page.file), 'utf8');
  assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1, page.file + ': exactly one canonical is required');
  assert.ok(html.includes(`<link rel="canonical" href="${SITE_SEARCH_ORIGIN + page.path}">`), page.file + ': wrong canonical origin or path');
  assert.ok(!/<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/.test(html), page.file + ': public entry must remain indexable');
}
assert.match(readFileSync(resolve(root, '_headers'), 'utf8'), /\/\*\.json\n  X-Robots-Tag: noindex/);
assert.match(readFileSync(resolve(root, '404.html'), 'utf8'), /name="robots" content="noindex,follow"/);
assert.equal(JSON.parse(readFileSync('wrangler.jsonc', 'utf8')).assets.not_found_handling, '404-page');
console.log(`App v${release.version}: ${release.pages.length} pages, ${release.resources.length} verified files, ${(bytes / 1048576).toFixed(2)} MB; release ${release.id}`);
console.log(`Search metadata: ${SEARCH_PAGES.length} canonical pages, sitemap, robots, JSON noindex and 404 routing verified.`);
