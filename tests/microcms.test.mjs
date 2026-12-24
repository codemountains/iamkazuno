import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { build } from 'astro';

// The test process uses its own credentials and intercepts all requests before they leave Node.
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
  return { about: await page('about'), works: await page('works') };
}

test('renders published content and projects, sanitizes rich text, and validates links', async t => {
  const { about, works } = await render(t, {
    about: Response.json({ bio: '<p>Hello <strong>there</strong></p><script>unsafe()</script>' }),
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
  assert.doesNotMatch(works, /No projects to show yet/);
  assert.doesNotMatch(about + works, /test-only-placeholder|unsafe\(\)|javascript:/);
});

test('renders both pages when About is unpublished and Works is empty', async t => {
  const { about, works } = await render(t, { about: Response.json({}, { status: 404 }), works: [] });
  assert.doesNotMatch(about, /class="rich-text"/);
  assert.match(works, /No projects to show yet\./);
});

test('fails the build on permission errors instead of falling back to preview data', async t => {
  await assert.rejects(render(t, { about: Response.json({}, { status: 403 }), works: [] }), /403/);
});
