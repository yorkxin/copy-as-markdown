import { describe, expect, it, vi } from 'vitest';
import { createContextMenuService } from '../../src/services/context-menu-service.js';
import type {
  ContextMenusAPI,
} from '../../src/services/shared-types.js';
import type {
  CustomFormatsListProvider,
} from '../../src/services/context-menu-service.js';
import type { BuiltInStyleSettings } from '../../src/lib/built-in-style-settings.js';

interface MockCustomFormat {
  slot: string;
  displayName: string;
  showInMenus: boolean;
}

function createMockCustomFormat(
  slot: string,
  name: string,
  showInMenus: boolean = true,
): MockCustomFormat {
  return {
    slot,
    displayName: name || `Custom Format ${slot}`,
    showInMenus,
  };
}

describe('contextMenuService', () => {
  function makeBuiltInProvider(overrides: Partial<BuiltInStyleSettings> = {}) {
    const defaults: BuiltInStyleSettings = {
      singleLink: true,
      allTabs: true,
      selectedTabs: true,
      tabLinkList: true,
      tabTaskList: true,
      tabTitleList: false,
      tabUrlList: false,
    };
    return {
      getAll: vi.fn(async () => ({ ...defaults, ...overrides })),
    };
  }

  describe('createAll', () => {
    it('should remove all existing menus first', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(removeAllMock).toHaveBeenCalledTimes(1);
    });

    it('should create basic menus (current-tab and link)', async () => {
      const createMock = vi.fn(({ id }) => {
        if (id === 'tmp-tab' || id === 'tmp-bookmark') {
          throw TypeError;
        }
      });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'current-tab',
          title: 'Copy Page Link as Markdown',
          contexts: ['page'],
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'link',
          title: 'Copy Link as Markdown',
          contexts: ['link'],
        }),
      );
    });

    it('should create image and selection menus', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'image',
          title: 'Copy Image as Markdown',
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'selection-as-markdown',
          title: 'Copy Selection as Markdown',
        }),
      );
    });

    it('should create custom format menus for single links', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const customFormat = createMockCustomFormat('1', 'My Custom Format');

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async (context: 'single-link' | 'multiple-links') => {
          if (context === 'single-link') {
            return [customFormat];
          }
          return [];
        }),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'current-tab-custom-format-1',
          title: 'Copy Page Link (My Custom Format)',
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'link-custom-format-1',
          title: 'Copy Link (My Custom Format)',
        }),
      );
    });

    it('should not create menus for custom formats with showInMenus=false', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const hiddenFormat = createMockCustomFormat('1', 'Hidden Format', false);

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async (context) => {
          if (context === 'single-link') {
            return [hiddenFormat];
          }
          return [];
        }),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).not.toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'current-tab-custom-format-1',
        }),
      );
    });

    it('should attempt to create Firefox-specific menus', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => {});
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'current-tab',
          contexts: ['page', 'tab'],
        }),
      );
    });

    it('should create all tabs menus when Firefox features are supported', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'all-tabs-link-as-list',
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'all-tabs-link-as-task-list',
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'highlighted-tabs-link-as-list',
        }),
      );
    });

    it('should create all built-in tab menus when enabled', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const builtIns = makeBuiltInProvider({
        tabLinkList: true,
        tabTaskList: true,
        tabTitleList: true,
        tabUrlList: true,
      });
      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, builtIns);

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'all-tabs-link-as-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'all-tabs-link-as-task-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'all-tabs-title-as-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'all-tabs-url-as-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'highlighted-tabs-link-as-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'highlighted-tabs-link-as-task-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'highlighted-tabs-title-as-list' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'highlighted-tabs-url-as-list' }));
    });

    it.each([
      [true, false],
      [false, true],
      [false, false],
    ])('respects tab scopes for built-in and custom commands (all %s, selected %s)', async (allTabs, selectedTabs) => {
      const calls: browser.menus._CreateCreateProperties[] = [];
      const menus: ContextMenusAPI = {
        create: (properties) => { calls.push(properties); },
        remove: vi.fn(async () => {}),
        removeAll: vi.fn(async () => {}),
      };
      const formats: CustomFormatsListProvider = {
        list: vi.fn(async context => context === 'multiple-links' ? [createMockCustomFormat('1', 'Example') as any] : []),
      };
      await createContextMenuService(menus, formats, makeBuiltInProvider({ allTabs, selectedTabs })).createAll();

      const ids = calls.map(menu => menu.id);
      expect(ids.includes('all-tabs-link-as-list')).toBe(allTabs);
      expect(ids.includes('all-tabs-custom-format-1')).toBe(allTabs);
      expect(ids.includes('highlighted-tabs-link-as-list')).toBe(selectedTabs);
      expect(ids.includes('highlighted-tabs-custom-format-1')).toBe(selectedTabs);
      expect(ids.filter(id => id?.startsWith('separator-tab-'))).toHaveLength(allTabs || selectedTabs ? 1 : 0);
    });

    it('should create no built-in tab menus when all are disabled', async () => {
      const createMock = vi.fn(() => { });
      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: vi.fn(async () => { }),
        removeAll: vi.fn(async () => { }),
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const builtIns = makeBuiltInProvider({
        singleLink: false,
        tabLinkList: false,
        tabTaskList: false,
        tabTitleList: false,
        tabUrlList: false,
      });
      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, builtIns);

      await service.createAll();

      const createdIds = createMock.mock.calls.map(
        ([args]: [browser.menus._CreateCreateProperties]) => args.id,
      );
      expect(createdIds).not.toContain('all-tabs-link-as-list');
      expect(createdIds).not.toContain('all-tabs-link-as-task-list');
      expect(createdIds).not.toContain('all-tabs-title-as-list');
      expect(createdIds).not.toContain('all-tabs-url-as-list');
      expect(createdIds).not.toContain('highlighted-tabs-link-as-list');
      expect(createdIds).not.toContain('highlighted-tabs-link-as-task-list');
      expect(createdIds).not.toContain('highlighted-tabs-title-as-list');
      expect(createdIds).not.toContain('highlighted-tabs-url-as-list');
    });

    it('should not include a separator as the first item in "tab" context', async () => {
      const calls: browser.menus._CreateCreateProperties[] = [];
      const createMock = vi.fn((args: browser.menus._CreateCreateProperties) => {
        calls.push(args);
      });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const builtIns = makeBuiltInProvider({
        singleLink: false,
        tabLinkList: true,
        tabTaskList: false,
        tabTitleList: false,
        tabUrlList: false,
      });
      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, builtIns);

      await service.createAll();

      expect(createMock).not.toHaveBeenCalledWith(expect.objectContaining({ id: 'separator-tab-1' }));
      expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ id: 'separator-tab-2' }));

      expect(calls.filter(call => call.contexts?.includes('tab'))).toEqual([
        expect.objectContaining({ id: 'tmp-tab', contexts: ['tab'] }),
        expect.objectContaining({ id: 'all-tabs-link-as-list', type: 'normal', contexts: ['tab'] }),
        expect.objectContaining({ id: 'separator-tab-2', type: 'separator', contexts: ['tab'] }),
        expect.objectContaining({ id: 'highlighted-tabs-link-as-list', type: 'normal', contexts: ['tab'] }),
      ]);
    });
  });

  describe('refresh', () => {
    it('should be an alias for createAll', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async () => []),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.refresh();

      expect(removeAllMock).toHaveBeenCalledTimes(1);
      expect(createMock.mock.calls.length).toBeGreaterThan(0);
    });
  });

  describe('integration: with custom formats', () => {
    it('should create menus for both single and multiple link formats', async () => {
      const createMock = vi.fn(() => { });
      const removeMock = vi.fn(async () => { });
      const removeAllMock = vi.fn(async () => { });

      const mockMenusAPI: ContextMenusAPI = {
        create: createMock,
        remove: removeMock,
        removeAll: removeAllMock,
      };

      const singleFormat = createMockCustomFormat('1', 'Single Format');
      const multipleFormat = createMockCustomFormat('2', 'Multiple Format');

      const mockFormatsProvider: CustomFormatsListProvider = {
        list: vi.fn(async (context) => {
          if (context === 'single-link') {
            return [singleFormat];
          }
          if (context === 'multiple-links') {
            return [multipleFormat];
          }
          return [];
        }),
      };

      const service = createContextMenuService(mockMenusAPI, mockFormatsProvider, makeBuiltInProvider());

      await service.createAll();

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'current-tab-custom-format-1',
        }),
      );

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'all-tabs-custom-format-2',
        }),
      );
    });
  });
});
