import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BuiltInStyleSettings from '../src/lib/built-in-style-settings.js';
import { LegacyMarkdownSettingKeys } from '../src/lib/legacy-markdown-settings.js';
import MultipleLinksSettings from '../src/lib/multiple-links-settings.js';
import SelectionSettings from '../src/lib/selection-settings.js';
import { exportSettings, importSettings } from '../src/lib/settings-backup.js';
import { createFakeSyncStorage } from './support/fake-sync-storage.js';

function backup(settings: unknown, version = 1): string {
  return JSON.stringify({ format: 'copy-as-markdown', version, settings });
}

describe('settings backup', () => {
  const initial = {
    'linkTextAlwaysEscapeBrackets': true,
    'selection.markdown.linkStyle': 'referenced',
    'multipleLinks.markdown.bulletListMarker': '*',
    'builtin.style.tabTaskList': false,
    'custom_formats.single-link.1.name': '書籤',
    'custom_formats.multiple-links.5.template': '{{#links}}{{title}}\n{{/links}}',
    'custom_formats.multiple-links.5.show_in_menus': true,
  };
  let storage: ReturnType<typeof createFakeSyncStorage>;

  beforeEach(() => {
    storage = createFakeSyncStorage({ ...initial, 'custom_formats.updated_at': 5, 'other': 'private' });
    storage.install();
  });
  afterEach(() => storage.uninstall());

  it('moves current and default preferences without copying unrelated data or a stale timestamp', async () => {
    const text = await exportSettings();
    const { settings } = JSON.parse(text);
    expect(settings).toMatchObject(initial);
    for (const key of [...SelectionSettings.keys, ...MultipleLinksSettings.keys, ...BuiltInStyleSettings.keys]) {
      expect(Object.hasOwn(settings, key)).toBe(true);
    }
    expect(settings['custom_formats.single-link.5.template']).toBe('');
    expect(settings['builtin.style.singleLink']).toBe(true);
    expect(settings['custom_formats.updated_at']).toBeUndefined();
    expect(settings.other).toBeUndefined();
    storage = createFakeSyncStorage({ 'other': 'local', 'custom_formats.single-link.5.template': 'previous' });
    storage.install();
    const write = vi.spyOn(browser.storage.sync, 'set');
    expect(await importSettings(text, () => true)).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
    expect(storage.data).toMatchObject({ ...settings, other: 'local' });
    expect(storage.data['custom_formats.updated_at']).toBeGreaterThan(5);
    expect(await exportSettings()).toBe(text);
  });

  it('exports migrated settings when the options page is opened before first use', async () => {
    storage.data[LegacyMarkdownSettingKeys.codeBlock] = 'indented';
    const { settings } = JSON.parse(await exportSettings());
    expect(settings['selection.markdown.codeBlockStyle']).toBe('indented');
    expect(settings[LegacyMarkdownSettingKeys.codeBlock]).toBeUndefined();
  });

  it('retains absent settings on partial import and allows cancellation', async () => {
    const text = backup({ linkTextAlwaysEscapeBrackets: false });
    expect(await importSettings(text, () => false)).toBe(false);
    expect(storage.data.linkTextAlwaysEscapeBrackets).toBe(true);
    expect(await importSettings(text, count => count === 1)).toBe(true);
    expect(storage.data).toMatchObject({ ...initial, linkTextAlwaysEscapeBrackets: false });
  });

  it.each([
    'not JSON',
    'null',
    '{}',
    backup([]),
    backup({}),
    backup(initial, 2),
    backup({ ...initial, 'custom_formats.updated_at': 9 }),
    backup({ 'builtin.style.tabTaskList': 'true' }),
    backup({ 'selection.markdown.fence': 'invalid' }),
    backup({ 'multipleLinks.markdown.tabGroupIndentation': 'invalid' }),
    backup({ 'custom_formats.single-link.1.name': {} }),
    backup({ 'custom_formats.multiple-links.6.template': 'no such slot' }),
    backup({ ...initial, unknown: true }),
    backup({ ['__proto__']: {} }),
  ])('rejects invalid input before confirmation or any writes (%#)', async (text) => {
    const confirm = vi.fn(() => true);
    const write = vi.spyOn(browser.storage.sync, 'set');
    await expect(importSettings(text, confirm)).rejects.toThrow();
    expect(confirm).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it('reports storage failures without clearing preferences first', async () => {
    storage.failNextSet = new Error('quota');
    await expect(importSettings(backup({ linkTextAlwaysEscapeBrackets: false }), () => true)).rejects.toThrow('quota');
    expect(storage.data).toMatchObject(initial);
  });
});
