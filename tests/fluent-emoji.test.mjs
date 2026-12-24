import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { fluentEmojiSrc } from '../src/lib/fluent-emoji.ts';

test('maps an emoji to the corresponding Fluent Emoji 3D WebP image', async () => {
  for (const [emoji, file] of [
    ['🏔️', '1f3d4-fe0f'],
    [' 🏔 ', '1f3d4-fe0f'],
    ['🎿', '1f3bf'],
    ['👩🏽‍💻', '1f469-1f3fd-200d-1f4bb'],
    ['🇯🇵', '1f1ef-1f1f5'],
  ]) {
    const url = import.meta.resolve(`@lobehub/fluent-emoji-3d/assets/${file}.webp`);
    const image = await readFile(new URL(url), 'base64');
    assert.ok(fluentEmojiSrc(emoji) === `data:image/webp;base64,${image}`, emoji);
  }
});

test('falls back to the default icon for blank input, multiple emoji, plain text, or legacy images', () => {
  for (const value of [null, undefined, ' ', '🏔️🎿', 'Snow', '../package.json', { url: 'https://example.org/icon.png' }]) {
    assert.equal(fluentEmojiSrc(value), undefined);
  }
});
