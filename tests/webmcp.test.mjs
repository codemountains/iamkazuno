import assert from 'node:assert/strict';
import test from 'node:test';
import { registerPortfolioTools } from '../src/lib/webmcp.ts';

const origin = 'https://portfolio.example.com';

function mockBrowser(t) {
  const browser = Object.assign(new EventTarget(), {
    location: { origin },
    document: {},
    fetch: t.mock.fn(async () => new Response('# Portfolio', {
      headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
    })),
  });
  const tools = {};
  const registry = {
    async registerTool(tool, { signal }) {
      tools[tool.name] = tool;
      signal.addEventListener('abort', () => delete tools[tool.name]);
    },
  };
  return { browser, registry, tools };
}

test('prefers toolManager, fetches Markdown on demand and retains registrations in the back/forward cache', async t => {
  const { browser, registry, tools } = mockBrowser(t);
  browser.toolManager = registry;
  browser.document.modelContext = { registerTool: t.mock.fn() };
  await registerPortfolioTools(browser);
  assert.equal(browser.document.modelContext.registerTool.mock.callCount(), 0);
  assert.equal(browser.fetch.mock.callCount(), 0);
  assert.deepEqual(Object.keys(tools), ['get_profile', 'list_projects']);
  for (const { naturalLanguageProperties: info } of Object.values(tools)) {
    assert.equal(info.annotations.effectHint, 'none');
    assert.equal(info.inputSchema.type, 'object');
    assert.deepEqual(info.outputSchema.required, ['url', 'markdown']);
  }
  const signal = new AbortController().signal;
  for (const [tool, input, path] of [
    [tools.get_profile, {}, '/about/'],
    [tools.list_projects, {}, '/works/'],
    [tools.list_projects, { page: 2 }, '/works/2/'],
  ]) {
    assert.deepEqual(await tool.execute(input, { signal }), { url: origin + path, markdown: '# Portfolio' });
    const [url, options] = browser.fetch.mock.calls.at(-1).arguments;
    assert.equal(url.href, origin + path + 'index.md');
    assert.equal(options.signal, signal);
    assert.equal(options.redirect, 'error');
  }
  browser.dispatchEvent(Object.assign(new Event('pagehide'), { persisted: true }));
  assert.equal(Object.keys(tools).length, 2);
  browser.dispatchEvent(new Event('pagehide'));
  assert.deepEqual(tools, {});
});

test('uses flat Chrome tools, rejects invalid pages and reports unavailable Markdown', async t => {
  const { browser, registry, tools } = mockBrowser(t);
  await registerPortfolioTools(browser);
  assert.deepEqual(tools, {});
  browser.document.modelContext = registry;
  await registerPortfolioTools(browser);
  assert.equal(tools.get_profile.annotations.readOnlyHint, true);
  assert.equal(tools.list_projects.inputSchema.properties.page.minimum, 1);
  for (const page of [0, -1, 1.5, '2', '../about', Infinity, null]) {
    await assert.rejects(tools.list_projects.execute({ page }), RangeError);
  }
  assert.equal(browser.fetch.mock.callCount(), 0);
  browser.fetch = async () => new Response('', { status: 404 });
  await assert.rejects(tools.list_projects.execute({ page: 9 }), /404/);
  browser.fetch = async () => new Response('HTML', { headers: { 'Content-Type': 'text/html' } });
  await assert.rejects(tools.get_profile.execute({}), /Markdown/);
});
