import { writeFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import { writeAgentDiscovery } from './scripts/agent-discovery.mjs';
import { writeMarkdown } from './scripts/markdown.mjs';

const domain = process.env.CLOUDFLARE_CUSTOM_DOMAIN?.trim();

const site = domain ? `https://${domain}` : undefined;

export default defineConfig({
  site,
  integrations: [{
    name: 'portfolio-discovery',
    hooks: {
      'astro:build:done': async ({ pages, dir }) => {
        const paths = pages
          .map(({ pathname }) => pathname.replace(/^\/|\/$/g, ''))
          .filter(path => path !== '404' && path !== '404.html')
          .map(path => path ? `/${path}/` : '/');
        for (const path of paths) await writeMarkdown(dir, path, site);

        const robots = [
          'User-agent: *',
          'Content-Signal: ai-train=no, search=yes, ai-input=yes',
          'Allow: /',
        ];
        if (site) robots.push('', `Sitemap: ${new URL('/sitemap.xml', site)}`);
        await writeFile(new URL('robots.txt', dir), robots.join('\n') + '\n');

        if (!site) return;
        await writeAgentDiscovery(dir, site);
        const urls = paths.map(path => new URL(path, site).href.replaceAll('&', '&amp;'));
        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map(url => `  <url><loc>${url}</loc></url>`),
          '</urlset>',
        ].join('\n');
        await writeFile(new URL('sitemap.xml', dir), sitemap);
      },
    },
  }],
  devToolbar: { enabled: false },
});
