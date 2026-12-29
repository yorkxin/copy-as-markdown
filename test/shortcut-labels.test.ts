import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('keyboard shortcut labels', () => {
  it.each(['chrome', 'firefox-mv3'])('identifies the window scope of every all-tabs shortcut in %s', (target) => {
    const manifest = JSON.parse(readFileSync(new URL(`../${target}/manifest.json`, import.meta.url), 'utf8'));
    const ids = Object.keys(manifest.commands).filter(id => id.startsWith('all-tabs-'));
    expect(ids).toContain('all-tabs-link-as-list');
    expect(ids).toContain('all-tabs-custom-format-1');
    for (const id of ids) {
      expect(manifest.commands[id].description).toMatch(/all tabs in this window/i);
    }
  });
});
