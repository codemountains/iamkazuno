import { bindings, defineConfig } from 'cf/config';

const domain = process.env.CLOUDFLARE_CUSTOM_DOMAIN?.trim();
if (domain && !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain)) {
  throw new Error('CLOUDFLARE_CUSTOM_DOMAIN must be a single hostname without a scheme or path.');
}

export default defineConfig({
  worker: {
    name: 'iamkazuno',
    entrypoint: './src/worker.mjs',
    compatibilityDate: '2026-12-01',
    workersDev: false,
    env: { ASSETS: bindings.assets() },
    assets: {
      notFoundHandling: '404-page',
      runWorkerFirst: ['/', '/about/', '/works/*', '/blog/*'],
    },
    ...(domain ? { domains: [domain] } : {}),
  },
});
