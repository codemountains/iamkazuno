import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { readBuildOutput } from '@cloudflare/build-output-utils';
import { Miniflare } from 'miniflare';

// Exercise the packaged Worker, including static routing and the generated _headers.
const { config, bundleDir, assetsDir } = (await readBuildOutput(process.cwd())).workers.default;
const { mainModule } = config.manifest;
const contents = await readFile(join(bundleDir, mainModule), 'utf8');
const origin = new URL(`https://${config.domains?.[0] ?? 'localhost'}`).origin;
const worker = new Miniflare({
  cf: false,
  workers: [{ config: {
    ...config,
    manifest: { mainModule, modules: { [mainModule]: { type: 'esm', contents } } },
    assets: { ...config.assets, directory: assetsDir, hasUserWorker: true },
  } }],
});
test.after(() => worker.dispose());
const request = (path, headers = {}, method = 'GET') =>
  worker.dispatchFetch(new URL(path, origin), { headers, method, redirect: 'manual' });

test('negotiates only pages, preserves security headers and separates validators', async () => {
  const paths = ['/', '/about/', '/works/', '/blog/'];
  const blogDir = join(assetsDir, 'blog');
  const blog = await readdir(blogDir, { withFileTypes: true });
  const post = blog.find(entry => entry.isDirectory() && existsSync(join(blogDir, entry.name, 'index.html')));
  if (post) paths.push(`/blog/${post.name}/`);
  if (existsSync(join(blogDir, 'page/2/index.html'))) paths.push('/blog/page/2/');
  for (const path of paths) {
    const html = await request(path);
    const md = await request(path, { Accept: 'text/markdown' });
    for (const response of [html, md]) {
      assert.equal(response.status, 200);
      assert.match(response.headers.get('Vary'), /\bAccept\b/i);
      assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
      if (path === '/' && config.domains) {
        assert.match(response.headers.get('Link'), /<\/\.well-known\/ai-catalog\.json>; rel="ai-catalog"/);
      }
    }
    assert.match(html.headers.get('Content-Type'), /^text\/html/);
    assert.equal(md.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
    const markdown = await md.text();
    assert.match(markdown, /^# /m);
    const direct = await request(`${path}index.md`);
    assert.match(direct.headers.get('Content-Type'), /^text\/markdown\b/);
    assert.equal(await direct.text(), markdown);
    assert.match(await html.text(), /<main/);
    assert.notEqual(md.headers.get('ETag'), html.headers.get('ETag'));
    const cached = await request(path, { Accept: 'text/markdown', 'If-None-Match': md.headers.get('ETag') });
    assert.equal(cached.status, 304);
    assert.match(cached.headers.get('Vary'), /\bAccept\b/i);
  }
  for (const Accept of ['*/*', 'text/markdown;q=0', 'text/html, text/markdown;q=0.1']) {
    assert.match((await request('/', { Accept }, 'HEAD')).headers.get('Content-Type'), /^text\/html/);
  }
  const headers = { Accept: 'TEXT/MARKDOWN, text/html;q=0.5' };
  const head = await request('/about/?view=profile', headers, 'HEAD');
  assert.equal(head.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
  assert.equal(await head.text(), '');
  assert.equal((await request('/works/999999/', headers)).status, 404);
  assert.equal((await request('/favicon.png', headers, 'HEAD')).headers.get('Content-Type'), 'image/png');
});

test('links the catalog and skills index to the same verifiable guide', { skip: !config.domains }, async () => {
  const catalog = await request('/.well-known/ai-catalog.json');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.headers.get('Content-Type'), 'application/ai-catalog+json');
  assert.equal(catalog.headers.get('Access-Control-Allow-Origin'), '*');
  const { specVersion, entries: [entry] } = await catalog.json();
  assert.equal(specVersion, '0.9');
  const index = await request('/.well-known/agent-skills/index.json');
  assert.match(index.headers.get('Content-Type'), /^application\/json/);
  const { $schema, skills: [skill] } = await index.json();
  assert.equal($schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  assert.equal(skill.type, 'skill-md');
  assert.equal(skill.url, `${origin}/.well-known/agent-skills/${skill.name}/SKILL.md`);
  assert.equal(entry.url, skill.url);
  assert.equal(entry.identifier, `urn:air:${new URL(origin).hostname}:${skill.name}:skill`);
  const guide = await request(skill.url);
  assert.equal(guide.status, 200);
  assert.ok(guide.headers.get('Content-Type').startsWith(entry.type));
  const bytes = Buffer.from(await guide.arrayBuffer());
  assert.equal(skill.digest, `sha256:${createHash('sha256').update(bytes).digest('hex')}`);
  assert.ok(bytes.toString().startsWith(`---\nname: ${skill.name}\n`));
  assert.equal((await request('/.well-known/agent-skills/missing/SKILL.md')).status, 404);
});
