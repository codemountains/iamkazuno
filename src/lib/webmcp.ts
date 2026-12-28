interface ToolRegistry {
  registerTool(tool: object, options: { signal: AbortSignal }): Promise<void>;
}

type Browser = Window & {
  toolManager?: ToolRegistry;
  document: Document & { modelContext?: ToolRegistry };
};

const outputSchema = {
  type: 'object',
  properties: { url: { type: 'string', format: 'uri' }, markdown: { type: 'string' } },
  required: ['url', 'markdown'],
};

export async function registerPortfolioTools(browser: Browser = window) {
  const manager = browser.toolManager?.registerTool ? browser.toolManager : undefined;
  const registry = manager ?? browser.document.modelContext;
  if (!registry?.registerTool) return;

  const controller = new AbortController();
  browser.addEventListener('pagehide', event => {
    // The same document and its tools are restored from the back/forward cache.
    if (!event.persisted) controller.abort();
  });

  async function readPage(path: string, signal?: AbortSignal) {
    const url = new URL(path, browser.location.origin);
    const response = await browser.fetch(new URL('index.md', url), { signal, redirect: 'error' });
    if (!response.ok || !response.headers.get('content-type')?.startsWith('text/markdown')) {
      throw new Error(`Could not read ${path} as Markdown (HTTP ${response.status}).`);
    }
    return { url: url.href, markdown: await response.text() };
  }

  const tools = [
    {
      name: 'get_profile',
      title: 'Read profile',
      description: 'Read the portfolio owner’s biography, role and social links.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      execute: async (_input: object, { signal }: { signal?: AbortSignal } = {}) => readPage('/about/', signal),
    },
    {
      name: 'list_projects',
      title: 'List projects',
      description: 'Read one page of software projects and links. Follow Next for more projects.',
      inputSchema: {
        type: 'object', additionalProperties: false,
        properties: { page: { type: 'integer', minimum: 1, default: 1 } },
      },
      execute: async ({ page = 1 } = {}, { signal }: { signal?: AbortSignal } = {}) => {
        if (!Number.isSafeInteger(page) || page < 1) throw new RangeError('Use a positive page number.');
        return readPage(page === 1 ? '/works/' : `/works/${page}/`, signal);
      },
    },
  ];

  await Promise.allSettled(tools.map(async ({ name, execute, ...properties }) => {
    const tool = manager
      ? { name, execute, naturalLanguageProperties: { ...properties, outputSchema, annotations: { effectHint: 'none' } } }
      : { name, execute, ...properties, annotations: { readOnlyHint: true } };
    await registry.registerTool(tool, { signal: controller.signal });
  }));
}
