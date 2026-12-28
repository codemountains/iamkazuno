// Only an explicit text/markdown preference can opt a client into Markdown.
function prefersMarkdown(accept) {
  if (!accept) return false;
  const weights = new Map();
  for (const range of accept.toLowerCase().split(',')) {
    const [type, ...params] = range.split(';').map(part => part.trim());
    const q = params.find(param => param.startsWith('q='))?.slice(2) ?? '1';
    if (/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(q)) {
      weights.set(type, Math.max(weights.get(type) ?? 0, Number(q)));
    }
  }
  const markdown = weights.get('text/markdown') ?? 0;
  const html = weights.get('text/html') ?? weights.get('text/*') ?? weights.get('*/*') ?? 0;
  return markdown > 0 && markdown >= html;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.endsWith('/') || !['GET', 'HEAD'].includes(request.method)) {
      return env.ASSETS.fetch(request);
    }
    const markdown = prefersMarkdown(request.headers.get('Accept'));
    if (markdown) url.pathname += 'index.md';
    const asset = await env.ASSETS.fetch(markdown ? new Request(url, request) : request);
    const response = new Response(asset.body, asset);
    response.headers.append('Vary', 'Accept');
    if (markdown && asset.ok) response.headers.set('Content-Type', 'text/markdown; charset=utf-8');
    return response;
  },
};
