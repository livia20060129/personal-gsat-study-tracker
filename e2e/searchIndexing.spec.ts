import { expect, test } from '@playwright/test';
import { SITE_SEARCH_ORIGIN, SEARCH_PAGES } from '../src/config/siteSearchMetadata.ts';

test('built responses declare canonical URLs before JavaScript and keep filter parameters out of the sitemap', async ({ request }) => {
  for (const page of SEARCH_PAGES) {
    const response = await request.get('/' + page.file + '?period=week&item=english%3Atest&date=2026-11-30');
    expect(response.ok()).toBe(true);
    const html = await response.text();
    expect([...html.matchAll(/rel="canonical"/g)]).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${SITE_SEARCH_ORIGIN + page.path}">`);
    expect(response.headers()['x-robots-tag']).toBeUndefined();
  }
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  expect(sitemap.headers()['content-type']).toContain('application/xml');
  const xml = await sitemap.text();
  expect([...xml.matchAll(/<loc>/g)]).toHaveLength(SEARCH_PAGES.length);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  expect(urls).toEqual(SEARCH_PAGES.map(page => SITE_SEARCH_ORIGIN + page.path));
  expect(urls.every(url => !new URL(url).search && !url.endsWith('.html'))).toBe(true);
  expect(xml).not.toContain('<html');
  const robots = await request.get('/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain(`Sitemap: ${SITE_SEARCH_ORIGIN}/sitemap.xml`);
  expect(await robots.text()).not.toContain('<html');
});

test('technical JSON has noindex without changing its payload or preventing dictionary use', async ({ request }) => {
  for (const path of ['/app-release.json', '/vocabulary-reference-manifest.json', '/dictionaries/ecdict-v1/manifest.json']) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    expect(response.headers()['x-robots-tag']).toContain('noindex');
    expect(response.headers()['content-type']).toContain('application/json');
    expect(await response.json()).toBeTruthy();
  }
});

test('todo filters and date queries remain in the address while search identity stays on the base page', async ({ page }) => {
  await page.route('https://*.supabase.co/**', route => route.fulfill({ json: [] }));
  await page.goto('/todo.html?period=week&item=english%3Atest');
  await expect(page.getByRole('main', { name: '待辦事項', exact: true })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE_SEARCH_ORIGIN + '/todo');
  expect(new URL(page.url()).searchParams.get('period')).toBe('week');
  expect(new URL(page.url()).searchParams.get('item')).toBe('english:test');
  await page.goto('/privacy.html');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE_SEARCH_ORIGIN + '/privacy');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Privacy|privacy/);
});
