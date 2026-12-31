import { readFile, writeFile } from 'node:fs/promises';
import domino from '@mixmark-io/domino';
import TurndownService from 'turndown';
import { profile } from '../src/lib/profile.ts';

const converter = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' });
// Keep literal markup from CMS text escaped when converting it back from the DOM.
const escape = converter.escape.bind(converter);
converter.escape = text => escape(text).replaceAll('<', '&lt;');
converter.addRule('listing', {
  filter: node => node.matches('section.page-panel > ul > li'),
  replacement: content => `\n\n${content.trim()}\n\n`,
});
// microCMS puts the header row in tbody and wraps cell contents in paragraphs.
converter.addRule('table', {
  filter: 'table',
  replacement(content, table) {
    const rows = Array.from(table.querySelectorAll('tr'));
    if (!rows[0]?.querySelector('th')) return `\n\n${content.trim()}\n\n`;
    const lines = rows.map(row => {
      const cells = Array.from(row.children, cell =>
        converter.turndown(cell).replaceAll('|', '\\|').replace(/\n+/g, ' '));
      return `| ${cells.join(' | ')} |`;
    });
    lines.splice(1, 0, '|' + ' --- |'.repeat(rows[0].children.length));
    return `\n\n${lines.join('\n')}\n\n`;
  },
});

// Convert the final, sanitized page so links and pagination match the HTML exactly.
export async function writeMarkdown(dir, path, site) {
  const folder = new URL(`.${path}`, dir);
  const { body } = domino.createDocument(await readFile(new URL('index.html', folder), 'utf8'));
  for (const node of body.querySelectorAll('script, style, svg, button, .skip, [aria-hidden="true"]')) {
    node.remove();
  }
  for (const link of body.querySelectorAll('a[aria-label]')) {
    link.textContent = link.getAttribute('aria-label');
  }
  if (site) {
    const base = new URL(path, site);
    for (const node of body.querySelectorAll('a[href], img[src]')) {
      const attr = node.tagName === 'A' ? 'href' : 'src';
      const url = URL.parse(node.getAttribute(attr), base);
      if (url) node.setAttribute(attr, url.href);
    }
  }
  const main = body.querySelector('main');
  const handle = main.querySelector('h1 .handle');
  if (handle) handle.textContent = `${profile.name} (${profile.handle})`;
  const number = main.querySelector('nav [aria-current="page"]');
  if (number) number.textContent = ` ${number.textContent} `;
  const menu = Array.from(body.querySelectorAll('header a'), link => converter.turndown(link.outerHTML));
  const markdown = `${converter.turndown(main)}\n\n${menu.join(' · ')}\n`;
  await writeFile(new URL('index.md', folder), markdown);
}
