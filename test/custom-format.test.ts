import { describe, expect, it } from 'vitest';
import { Tab, TabList } from '../src/lib/tabs';
import CustomFormat from '../src/lib/custom-format';
import CustomFormatsStorage from '../src/storage/custom-formats-storage';
import { createFakeSyncStorage } from './support/fake-sync-storage';

describe('custom-format.js', () => {
  const example = {
    context: 'single-link' as const,
    slot: '1',
    name: 'Readable',
    template: '[{{title}}]({{url}})',
    showInMenus: false,
  };

  it('decodes Unicode only for the selected format and only in URL values', () => {
    const url = 'https://example.org/%E7%8C%AB%20%28%C3%A9%29?q=%2F%26%23#%F0%9F%8C%8D';
    const input = { title: '%C3%A9', url, number: 1 };
    expect(new CustomFormat({ ...example, decodeUrls: true }).render(input))
      .toBe('[%C3%A9](https://example.org/猫%20%28é%29?q=%2F%26%23#🌍)');
    expect(new CustomFormat(example).render(input)).toBe(`[%C3%A9](${url})`);
    expect(input.url).toBe(url);
  });

  it('keeps malformed encodings, encoded spaces and control characters intact', () => {
    const url = 'https://example.org/%ZZ/%E4%B8/%C2%A0/%E2%80%AE/%0A/%25/%E7%8C%AB';
    const format = new CustomFormat({ ...example, decodeUrls: true, template: '{{url}}' });
    expect(format.render({ title: '', url, number: 1 }))
      .toBe('https://example.org/%ZZ/%E4%B8/%C2%A0/%E2%80%AE/%0A/%25/猫');
  });

  it('decodes both flat links and grouped children without adding a group URL', () => {
    const input = CustomFormat.makeRenderInputForTabLists([
      new TabList('Group', 1, [new Tab('First', 'https://x/%E7%8C%AB', 1)]),
      new TabList('', -1, [new Tab('Second', 'https://x/%C3%A9', -1)]),
    ]);
    const format = new CustomFormat({
      ...example,
      context: 'multiple-links',
      template: '{{#links}}{{url}};{{/links}}|{{#grouped}}{{url}}:{{#links}}{{url}}{{/links}};{{/grouped}}',
      decodeUrls: true,
    });
    expect(format.render(input)).toBe('https://x/猫;https://x/é;|:https://x/猫;https://x/é:;');
    expect(input.grouped[0]?.url).toBeNull();
    expect(input.links[0]?.url).toBe('https://x/%E7%8C%AB');
  });

  it('persists the preference independently for each format', async () => {
    const storage = createFakeSyncStorage({ 'custom_formats.single-link.1.decode_urls': 'true' });
    storage.install();
    try {
      expect((await CustomFormatsStorage.get('single-link', '1')).decodeUrls).toBe(false);
      const format = new CustomFormat({ ...example, decodeUrls: true });
      await CustomFormatsStorage.save('single-link', '1', format);
      expect((await CustomFormatsStorage.get('single-link', '1')).decodeUrls).toBe(true);
      expect((await CustomFormatsStorage.get('multiple-links', '1')).decodeUrls).toBe(false);
      expect((await CustomFormatsStorage.get('single-link', '2')).decodeUrls).toBe(false);
    } finally {
      storage.uninstall();
    }
  });

  describe('makeRenderInput', () => {
    it('ungrouped', () => {
      const lists: TabList[] = [
        new TabList('', -1, [
          new Tab('Example 1', 'https://example.com/1', -1),
          new Tab('Example 2', 'https://example.com/2', -1),
          new Tab('Example 3', 'https://example.com/3', -1),
        ]),
      ];

      const actual = CustomFormat.makeRenderInputForTabLists(lists);
      expect(actual).toEqual({
        links: [
          { title: 'Example 1', url: 'https://example.com/1', number: 1 },
          { title: 'Example 2', url: 'https://example.com/2', number: 2 },
          { title: 'Example 3', url: 'https://example.com/3', number: 3 },
        ],
        grouped: [
          {
            title: 'Example 1',
            url: 'https://example.com/1',
            number: 1,
            isGroup: false,
            links: [],
          },
          {
            title: 'Example 2',
            url: 'https://example.com/2',
            number: 2,
            isGroup: false,
            links: [],
          },
          {
            title: 'Example 3',
            url: 'https://example.com/3',
            number: 3,
            isGroup: false,
            links: [],
          },
        ],
      });
    });

    it('a group in the middle', () => {
      const lists: TabList[] = [
        new TabList('', -1, [
          new Tab('Example 1', 'https://example.com/1', -1),
          new Tab('Example 2', 'https://example.com/2', -1),
        ]),
        new TabList('My Group', 42, [
          new Tab('Example 3', 'https://example.com/3', 42),
          new Tab('Example 4', 'https://example.com/4', 42),
        ]),
        new TabList('', -1, [
          new Tab('Example 5', 'https://example.com/5', -1),
          new Tab('Example 6', 'https://example.com/6', -1),
        ]),
      ];

      const actual = CustomFormat.makeRenderInputForTabLists(lists);
      expect(actual).toEqual({
        links: [
          { title: 'Example 1', url: 'https://example.com/1', number: 1 },
          { title: 'Example 2', url: 'https://example.com/2', number: 2 },
          { title: 'Example 3', url: 'https://example.com/3', number: 3 },
          { title: 'Example 4', url: 'https://example.com/4', number: 4 },
          { title: 'Example 5', url: 'https://example.com/5', number: 5 },
          { title: 'Example 6', url: 'https://example.com/6', number: 6 },
        ],
        grouped: [
          {
            title: 'Example 1',
            url: 'https://example.com/1',
            number: 1,
            isGroup: false,
            links: [],
          },
          {
            title: 'Example 2',
            url: 'https://example.com/2',
            number: 2,
            isGroup: false,
            links: [],
          },
          {
            isGroup: true,
            title: 'My Group',
            url: null,
            number: 3,
            links: [
              {
                title: 'Example 3',
                url: 'https://example.com/3',
                number: 1,
                isGroup: false,
                links: [],
              },
              {
                title: 'Example 4',
                url: 'https://example.com/4',
                number: 2,
                isGroup: false,
                links: [],
              },
            ],
          },
          {
            title: 'Example 5',
            url: 'https://example.com/5',
            number: 4,
            isGroup: false,
            links: [],
          },
          {
            title: 'Example 6',
            url: 'https://example.com/6',
            number: 5,
            isGroup: false,
            links: [],
          },
        ],
      });
    });

    it('a group at the end', () => {
      const lists: TabList[] = [
        new TabList('', -1, [
          new Tab('Example 1', 'https://example.com/1', -1),
          new Tab('Example 2', 'https://example.com/2', -1),
        ]),
        new TabList('My Group', 42, [
          new Tab('Example 3', 'https://example.com/3', 42),
          new Tab('Example 4', 'https://example.com/4', 42),
        ]),
      ];

      const actual = CustomFormat.makeRenderInputForTabLists(lists);
      expect(actual).toEqual({
        links: [
          { title: 'Example 1', url: 'https://example.com/1', number: 1 },
          { title: 'Example 2', url: 'https://example.com/2', number: 2 },
          { title: 'Example 3', url: 'https://example.com/3', number: 3 },
          { title: 'Example 4', url: 'https://example.com/4', number: 4 },
        ],
        grouped: [
          {
            title: 'Example 1',
            url: 'https://example.com/1',
            number: 1,
            isGroup: false,
            links: [],
          },
          {
            title: 'Example 2',
            url: 'https://example.com/2',
            number: 2,
            isGroup: false,
            links: [],
          },
          {
            isGroup: true,
            title: 'My Group',
            url: null,
            number: 3,
            links: [
              {
                title: 'Example 3',
                url: 'https://example.com/3',
                number: 1,
                isGroup: false,
                links: [],
              },
              {
                title: 'Example 4',
                url: 'https://example.com/4',
                number: 2,
                isGroup: false,
                links: [],
              },
            ],
          },
        ],
      });
    });
  });
});
