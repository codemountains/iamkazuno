import { writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';

const domain = process.env.CLOUDFLARE_CUSTOM_DOMAIN?.trim();

const site = domain ? `https://${domain}` : undefined;

export default defineConfig({
  site,
  integrations: [{
    name: 'search-index',
    hooks: {
      'astro:build:done': async ({ pages, dir }) => {
        if (!site) return;
        const urls = pages
          .map(({ pathname }) => pathname.replace(/^\/|\/$/g, ''))
          .filter(path => path !== '404' && path !== '404.html')
          .map(path => new URL(path ? `/${path}/` : '/', site).href.replaceAll('&', '&amp;'));
        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map(url => `  <url><loc>${url}</loc></url>`),
          '</urlset>',
        ].join('\n');
        await writeFile(new URL('sitemap.xml', dir), sitemap);
        await writeFile(new URL('robots.txt', dir),
          `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site)}\n`);
      },
    },
  }],
  devToolbar: { enabled: false },
});
