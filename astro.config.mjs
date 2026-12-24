import { defineConfig } from 'astro/config';

const domain = process.env.CLOUDFLARE_CUSTOM_DOMAIN?.trim();

export default defineConfig({
  site: domain ? `https://${domain}` : undefined,
  devToolbar: { enabled: false },
});
