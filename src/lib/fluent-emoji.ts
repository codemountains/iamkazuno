import { readdirSync, readFileSync } from 'node:fs';

const assets = new URL('./assets/', import.meta.resolve('@lobehub/fluent-emoji-3d/package.json'));
const icons = new Map<string, string>();

// Use the same image with or without the emoji variation selector (VS16).
function key(emoji: string) {
  return emoji.replaceAll('\uFE0F', '');
}

// Index package filenames so CMS input is never used as a file path.
for (const file of readdirSync(assets)) {
  if (!file.endsWith('.webp')) continue;
  const codes = file.slice(0, -5).split(/[-_]/).map(hex => parseInt(hex, 16));
  // Regional flag filenames separate tag characters with underscores and omit the final CANCEL TAG.
  if (file.includes('_')) codes.push(0xE007F);
  icons.set(key(String.fromCodePoint(...codes)), file);
}

export function fluentEmojiSrc(value?: string | null): string | undefined {
  if (typeof value !== 'string') return;
  const file = icons.get(key(value.trim()));
  if (!file) return;

  const image = readFileSync(new URL(file, assets), 'base64');
  return `data:image/webp;base64,${image}`;
}
