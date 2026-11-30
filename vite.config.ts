import { defineConfig, loadEnv, type ConfigEnv, type UserConfig } from 'vite';
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { SITE_SECURITY_HEADERS, cloudflareSecurityHeaders, injectStaticSecurityMeta } from './src/config/siteSecurityHeaders.ts';

import { injectSearchMetadata, siteRobotsText, siteSitemapXml, searchResourceHeaders } from './src/config/siteSearchMetadata.ts';
import { assertSafeViteEnvironment } from './src/config/publicEnvironment.ts';
import { buildOfflineRelease } from './scripts/pwaBuild.ts';

function createViteConfig({ mode }: ConfigEnv): UserConfig {
  assertSafeViteEnvironment(loadEnv(mode, process.cwd(), ''));
  const native = mode === 'native', output = native ? 'dist-native' : 'dist';
  return {
    base: './',
    define: { __STUDY_TRACKER_VERSION__: JSON.stringify(JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version) },
    plugins: [{ name: 'security-headers', configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        for (const [name, value] of Object.entries(SITE_SECURITY_HEADERS)) response.setHeader(name, value);
        if (!native) {
          for (const [name, value] of Object.entries(searchResourceHeaders(new URL(request.url ?? '/', 'http://localhost').pathname))) response.setHeader(name, value);
        }
        next();
      });
    }, closeBundle() {
      writeFileSync(resolve(output, '_headers'), cloudflareSecurityHeaders());
      for (const name of readdirSync(resolve(output)).filter(name=>name.endsWith('.html'))) {
        const path=resolve(output,name); const html=injectStaticSecurityMeta(readFileSync(path,'utf8')); writeFileSync(path,native ? html : injectSearchMetadata(html,name));
      }
      if (!native) {
        writeFileSync(resolve(output, 'robots.txt'), siteRobotsText());
        writeFileSync(resolve(output, 'sitemap.xml'), siteSitemapXml());
        buildOfflineRelease(resolve(output), JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version, SITE_SECURITY_HEADERS);
      }
    } }, { name: 'shared-site-shell', configureServer(server) {
      server.middlewares.use((request, _response, next) => { if (request.url === '/site-shell.js') request.url = '/src/site-shell.ts'; next(); });
    } }],
    build: {
      outDir: output,
      target: native ? 'es2022' : undefined,
      rollupOptions: {
        input: {
          siteShell: './src/site-shell.ts',
          tracker: './index.html',
          todo: './todo.html',
          learningSummary: './summary.html',
          materialProgress: './material.progress.html',
          vocabularyReview: './vocabulary.review.html',
          materialCatalog: './material.catalog.html',
        },
        output: { entryFileNames(chunk) { return chunk.name === 'siteShell' ? 'site-shell.js' : 'assets/[name]-[hash].js'; } },
      },
    },
  };
}

export default defineConfig(createViteConfig);
