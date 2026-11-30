import assert from 'node:assert/strict';
import { SITE_SEARCH_ORIGIN, SEARCH_PAGES, siteRobotsText, siteSitemapXml } from '../src/config/siteSearchMetadata.ts';

const base = new URL(process.argv[2] ?? SITE_SEARCH_ORIGIN);
assert.ok(['http:', 'https:'].includes(base.protocol) && !base.username && !base.password && !base.search && !base.hash, 'Use the public site origin without credentials or query parameters');
const checks: { path: string; status: number; type: string | null; robots: string | null; location: string | null }[] = [];

async function read(path: string, status = 200): Promise<Response> {
  const response = await fetch(new URL(path, base), { redirect: 'manual', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(20000) });
  checks.push({ path, status: response.status, type: response.headers.get('content-type'), robots: response.headers.get('x-robots-tag'), location: response.headers.get('location') });
  assert.equal(response.status, status, path + ': unexpected HTTP status');
  return response;
}
function noindex(response: Response): boolean { return /(?:^|[,\s])noindex(?:$|[,\s])/i.test(response.headers.get('x-robots-tag') ?? ''); }

const robots = await read('/robots.txt');
assert.match(robots.headers.get('content-type') ?? '', /text\/plain/);
assert.equal(await robots.text(), siteRobotsText());
const sitemap = await read('/sitemap.xml');
assert.match(sitemap.headers.get('content-type') ?? '', /(?:application|text)\/xml/);
assert.equal(await sitemap.text(), siteSitemapXml());

for (const page of SEARCH_PAGES) {
  const response = await read(page.path);
  assert.ok(!noindex(response), page.path + ': public page was excluded from indexing');
  const html = await response.text();
  assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1, page.path + ': canonical count');
  assert.ok(html.includes(`<link rel="canonical" href="${SITE_SEARCH_ORIGIN + page.path}">`), page.path + ': incorrect canonical');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff', 'Keep existing security headers');
}

for (const [legacy, final] of [['/privacy.html', '/privacy'], ['/terms.html', '/terms'], ['/material.progress.html', '/material.progress'], ['/support.html', '/support'], ['/todo.html?period=week&item=english%3Atest', '/todo?period=week&item=english%3Atest'], ['/index.html?date=2026-11-30', '/?date=2026-11-30']]) {
  const response = await fetch(new URL(legacy, base), { redirect: 'manual', signal: AbortSignal.timeout(20000) });
  const location = response.headers.get('location');
  checks.push({ path: legacy, status: response.status, type: response.headers.get('content-type'), robots: response.headers.get('x-robots-tag'), location });
  assert.ok([301, 307, 308].includes(response.status), legacy + ': preserve the existing HTML redirect');
  assert.ok(location, legacy + ': missing destination');
  const actual = new URL(location, base), expected = new URL(final, base);
  assert.equal(actual.origin, base.origin, legacy + ': redirect must stay on the same site');
  assert.equal(actual.pathname, expected.pathname, legacy + ': wrong destination');
  assert.equal(actual.searchParams.toString(), expected.searchParams.toString(), legacy + ': filters/date must survive');
}

const filtered = await read('/todo?period=week&item=english%3Atest');
assert.ok((await filtered.text()).includes(`<link rel="canonical" href="${SITE_SEARCH_ORIGIN}/todo">`));

const releaseResponse = await read('/app-release.json');
assert.ok(noindex(releaseResponse), 'Release JSON must declare noindex');
const release = await releaseResponse.json() as { resources: { path: string; source?: string }[] };
const payload = release.resources.find(row => row.path === 'todo.html')?.source;
const dictionaryAsset = release.resources.find(row => row.path.startsWith('assets/') && row.path.endsWith('.json'))?.path;
assert.ok(payload && dictionaryAsset, 'Missing JSON fixtures from the built release');
for (const path of ['/vocabulary-reference-manifest.json', '/dictionaries/ecdict-v1/manifest.json', '/' + payload, '/' + dictionaryAsset]) {
  const response = await read(path);
  assert.match(response.headers.get('content-type') ?? '', /application\/json/);
  assert.ok(noindex(response), path + ': JSON must remain crawlable with noindex');
  assert.ok(await response.json(), path + ': preserve usable JSON payload');
}

for (const path of ['/__search_check_missing__', '/__search_check_missing__.json']) {
  const response = await read(path, 404);
  const html = await response.text();
  assert.ok(html.includes('找不到網頁'), 'Use the error page instead of the Tracker homepage');
  assert.match(html, /name="robots" content="noindex,follow"/);
  assert.ok(!html.includes('connectionSettings'), 'Missing routes must not return a successful app shell');
}
console.log(JSON.stringify({ base: base.origin, canonicalOrigin: SITE_SEARCH_ORIGIN, checks }, null, 2));
console.log(`Search hosting verified: ${checks.length} checks passed; canonical pages, HTML redirects, JSON noindex and true 404 responses.`);
