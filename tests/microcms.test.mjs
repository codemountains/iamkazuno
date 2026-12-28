import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { build } from 'astro';

// The test process uses its own credentials and intercepts all requests before they leave Node.
process.env.CLOUDFLARE_CUSTOM_DOMAIN = 'portfolio.example.com';
process.env.MICROCMS_SERVICE_DOMAIN = 'portfolio-test';
process.env.MICROCMS_API_KEY = 'test-only-placeholder';

async function render(t, { about, works }) {
  const outDir = await mkdtemp(join(tmpdir(), 'iamkazuno-test-'));
  t.after(() => rm(outDir, { recursive: true, force: true }));

  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    assert.equal(url.origin, 'https://portfolio-test.microcms.io');
    assert.equal(request.method, 'GET');
    assert.ok(request.headers.get('X-MICROCMS-API-KEY') === 'test-only-placeholder');
    if (url.pathname === '/api/v1/about') return about;
    assert.equal(url.pathname, '/api/v1/works');
    const limit = Number(url.searchParams.get('limit') ?? 10);
    const offset = Number(url.searchParams.get('offset') ?? 0);
    return Response.json({
      contents: works.slice(offset, offset + limit),
      totalCount: works.length,
      limit,
      offset,
    });
  });

  await build({ outDir, logLevel: 'silent' });
  const page = name => readFile(join(outDir, name, 'index.html'), 'utf8');
  return { page, file: name => readFile(join(outDir, name), 'utf8'), about: await page('about'), works: await page('works') };
}

test('renders published content and projects, sanitizes rich text, and validates links', async t => {
  const { about, works, file } = await render(t, {
    about: Response.json({ bio: '<p>Hello <strong>there</strong> &lt;script&gt;</p><script>unsafe()</script>' }),
    works: [
      { title: 'Snow', url: 'https://example.org/snow', icon: '🏔️',
        headline: '  Find your next powder day.  ',
        description: '<p><a href="https://example.org/docs">Docs</a></p>' },
      { title: 'Trail', url: 'javascript:unsafe()', description: null },
      { headline: '  ' },
      { headline: 'Every Climb Adds Color' },
    ],
  });
  assert.match(about, /Hello <strong>there<\/strong>/);
  assert.match(works, /src="data:image\/webp;base64,UklGR/);
  assert.match(works, /lucide-box/);
  assert.match(works, /href="https:\/\/example.org\/snow".*?>Snow<\/a>/);
  assert.match(works, /href="https:\/\/example.org\/docs"/);
  assert.match(works, /Trail/);
  assert.match(works, /Snow<\/a>.*?Find your next powder day\.<\/p>.*?Docs/s);
  assert.match(works, />Every Climb Adds Color<\/p>/);
  assert.equal(works.match(/class="headline"/g)?.length, 2);
  assert.doesNotMatch(works, /No projects to show yet|Works pagination/);
  assert.doesNotMatch(about + works, /test-only-placeholder|unsafe\(\)|javascript:/);
  const bio = await file('about/index.md');
  const projects = await file('works/index.md');
  assert.match(bio, /Hello \*\*there\*\* &lt;script>/);
  assert.ok(projects.includes('## [Snow](https://example.org/snow)'));
  assert.ok(projects.includes('[Docs](https://example.org/docs)'));
  assert.doesNotMatch(bio + projects, /test-only-placeholder|unsafe\(\)|javascript:|data:image|<script|<svg/);
});

test('renders both pages when About is unpublished and Works is empty', async t => {
  const { about, works, file } = await render(t, { about: Response.json({}, { status: 404 }), works: [] });
  assert.doesNotMatch(about, /class="rich-text"/);
  assert.match(works, /No projects to show yet\./);
  assert.match(await file('works/index.md'), /No projects to show yet\./);
});

test('fails the build on permission errors instead of falling back to preview data', async t => {
  await assert.rejects(render(t, { about: Response.json({}, { status: 403 }), works: [] }), /403/);
});

test('paginates visible projects in CMS order and links adjacent pages', async t => {
  const projects = Array.from({ length: 11 }, (_, i) => ({ title: `Project ${i + 1}` }));
  const { works, page, file } = await render(t, {
    about: Response.json({}),
    works: [{ title: ' ' }, ...projects],
  });
  const second = await page('works/2');
  const last = await page('works/3');
  const titles = html => html.split('<body')[1].match(/Project [0-9]+/g);
  const expected = projects.map(project => project.title);
  assert.deepEqual(titles(works), expected.slice(0, 5));
  assert.deepEqual(titles(second), expected.slice(5, 10));
  assert.deepEqual(titles(last), expected.slice(10));
  assert.doesNotMatch(works, /rel="prev"/);
  assert.ok(works.includes('rel="next" href="/works/2/"'));
  assert.ok(second.includes('rel="prev" href="/works/"'));
  assert.ok(second.includes('2 / 3'));
  assert.ok(second.includes('rel="next" href="/works/3/"'));
  assert.ok(last.includes('rel="prev" href="/works/2/"'));
  assert.doesNotMatch(last, /rel="next"/);

  assert.match(second, /name="description" content="[^"]*Project 6[^"]*Page 2 of 3/);
  const origin = 'https://portfolio.example.com';
  const markdown = await file('works/2/index.md');
  assert.deepEqual(markdown.match(/Project [0-9]+/g), expected.slice(5, 10));
  assert.ok(markdown.includes(`[Previous](${origin}/works/) 2 / 3 [Next](${origin}/works/3/)`));
  const paths = ['', 'about', 'works', 'works/2', 'works/3'];
  const urls = paths.map(path => origin + (path ? `/${path}/` : '/'));
  const sitemap = await file('sitemap.xml');
  const locations = Array.from(sitemap.matchAll(/<loc>(.*?)<\/loc>/g), match => match[1]);
  assert.deepEqual(locations.sort(), urls.toSorted());
  const robots = await file('robots.txt');
  assert.match(robots, /^User-agent: \*\nContent-Signal: ai-train=no, search=yes, ai-input=yes\nAllow: \/\n/);
  assert.ok(robots.includes(`Sitemap: ${origin}/sitemap.xml`));
  for (const [i, path] of paths.entries()) {
    const html = await page(path);
    assert.ok(html.includes(`rel="canonical" href="${urls[i]}"`), path || '/');
    assert.ok(html.includes(`property="og:url" content="${urls[i]}"`));
    assert.ok(html.includes('rel="ai-catalog" href="/.well-known/ai-catalog.json"'));
  }
  const missing = await file('404.html');
  assert.match(missing, /name="robots" content="noindex"/);
  assert.doesNotMatch(missing, /rel="canonical"|application\/ld\+json|ai-catalog|get_profile/);
});

test('links the website author to the About profile', async t => {
  const { page, about } = await render(t, { about: Response.json({}), works: [] });
  const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const home = schema(await page(''));
  const profile = schema(about);
  assert.equal(home['@type'], 'WebSite');
  assert.equal(profile['@type'], 'ProfilePage');
  assert.equal(profile.mainEntity['@type'], 'Person');
  assert.equal(profile.mainEntity['@id'], 'https://portfolio.example.com/about/#person');
  assert.deepEqual(home.author, profile.mainEntity);
  for (const url of home.author.sameAs) assert.ok(about.includes(`href="${url}"`));
});
