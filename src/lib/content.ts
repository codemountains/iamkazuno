import sanitizeHtml from 'sanitize-html';

export function webUrl(value?: string | null): string | undefined {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
}

export function richText(value?: string | null) {
  if (!value) return;
  const html = sanitizeHtml(value, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'del'],
    allowedAttributes: {
      a: ['href', 'title', 'rel', { name: 'target', values: ['_blank'] }],
      img: ['src', 'alt', 'width', 'height', 'loading'],
      code: ['class'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
      '*': ['style'],
    },
    allowedStyles: {
      '*': { 'text-align': [/^(left|right|center|justify)$/] },
      span: {
        color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d.,% ]+\)$/],
        'font-size': [/^[\d.]+(px|em|rem|%)$/],
      },
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
      img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }),
    },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
  }).trim();
  // An empty editor can still contain paragraphs and line breaks.
  if (html.includes('<img ') || html.replace(/<[^>]*>/g, '').trim()) return { html };
}
