import { sentryVitePlugin } from '@sentry/vite-plugin';
import cloudflare from '@sveltejs/adapter-cloudflare';
import node from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { site } from './src/lib/meta.ts';

const plausible = process.env.PUBLIC_PLAUSIBLE_SCRIPT ?? '';
const pulse = plausible ? [new URL(plausible).origin as `${string}.${string}`] : [];
const sentry = process.env.PUBLIC_SENTRY_DSN ?? '';
const oops = sentry ? [new URL(sentry).origin as `${string}.${string}`] : [];
const cloudflareBuild = process.env.ADAPTER === 'cloudflare';
const workersStandIn = fileURLToPath(new URL('src/lib/server/workers.ts', import.meta.url));
const uploadMaps = Boolean(process.env.SENTRY_AUTH_TOKEN && process.env.SENTRY_URL);
const relay = process.env.RELAY;
const turnstile = 'https://challenges.cloudflare.com' as `${string}.${string}`;
const turnstileSitekey = process.env.PUBLIC_TURNSTILE_SITEKEY ?? '';
// 'self' should cover the relay's wss://, but older Safari doesn't read it that way
const feed = `wss://${new URL(site).host}` as `${string}.${string}`;

export default defineConfig({
  define: {
    'import.meta.env.PUBLIC_PLAUSIBLE_SCRIPT': JSON.stringify(plausible),
    'import.meta.env.PUBLIC_SENTRY_DSN': JSON.stringify(sentry),
    'import.meta.env.PUBLIC_TURNSTILE_SITEKEY': JSON.stringify(turnstileSitekey),
    'import.meta.env.SENTRY_RELEASE': JSON.stringify(process.env.GITHUB_SHA ?? '')
  },
  resolve: {
    alias: cloudflareBuild ? {} : { 'cloudflare:workers': workersStandIn }
  },
  build: {
    // fontsource subsets are small enough to inline, which the CSP would then block
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
    sourcemap: uploadMaps && 'hidden'
  },
  server: relay ? { proxy: { '/feed': { target: relay, ws: true } } } : undefined,
  worker: { format: 'es' },
  plugins: [
    sveltekit({
      compilerOptions: {
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true
      },
      adapter: cloudflareBuild ? cloudflare() : node(),
      csp: {
        mode: 'auto',
        directives: {
          'default-src': ['self'],
          'script-src': ['self', turnstile, ...pulse],
          'worker-src': ['self'],
          'frame-src': [turnstile],
          'connect-src': [
            'self',
            feed,
            'wss://ris-live.ripe.net',
            'https://stat.ripe.net',
            turnstile,
            ...pulse,
            ...oops
          ],
          'img-src': ['self', 'data:', 'https://portfolio.peng.ly'],
          'style-src': ['self', 'unsafe-inline'],
          'font-src': ['self'],
          'base-uri': ['none'],
          'form-action': ['self'],
          'frame-ancestors': ['none']
        }
      }
    }),
    uploadMaps &&
      sentryVitePlugin({
        telemetry: false,
        release: { create: false, finalize: false, setCommits: false, deploy: false },
        bundleSizeOptimizations: { excludeDebugStatements: true, excludeTracing: true },
        sourcemaps: {
          assets: '.svelte-kit/output/client/**',
          filesToDeleteAfterUpload: '.svelte-kit/output/**/*.map'
        }
      })
  ],
  test: { include: ['tests/**/*.test.ts'] }
});
