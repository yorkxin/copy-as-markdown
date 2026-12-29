export type BuiltInStyleKey
  = | 'singleLink'
    | 'allTabs'
    | 'selectedTabs'
    | 'tabLinkList'
    | 'tabTaskList'
    | 'tabTitleList'
    | 'tabUrlList';

export interface BuiltInStyleSettings {
  singleLink: boolean;
  allTabs: boolean;
  selectedTabs: boolean;
  tabLinkList: boolean;
  tabTaskList: boolean;
  tabTitleList: boolean;
  tabUrlList: boolean;
}

const StorageKeys: Record<BuiltInStyleKey, string> = {
  singleLink: 'builtin.style.singleLink',
  allTabs: 'builtin.style.allTabs',
  selectedTabs: 'builtin.style.selectedTabs',
  tabLinkList: 'builtin.style.tabLinkList',
  tabTaskList: 'builtin.style.tabTaskList',
  tabTitleList: 'builtin.style.tabTitleList',
  tabUrlList: 'builtin.style.tabUrlList',
};

const defaultSettings: BuiltInStyleSettings = {
  singleLink: true,
  allTabs: true,
  selectedTabs: true,
  tabLinkList: true,
  tabTaskList: true,
  tabTitleList: true,
  tabUrlList: true,
};

function toStorage(settings: BuiltInStyleSettings): Record<string, boolean> {
  return {
    [StorageKeys.singleLink]: settings.singleLink,
    [StorageKeys.allTabs]: settings.allTabs,
    [StorageKeys.selectedTabs]: settings.selectedTabs,
    [StorageKeys.tabLinkList]: settings.tabLinkList,
    [StorageKeys.tabTaskList]: settings.tabTaskList,
    [StorageKeys.tabTitleList]: settings.tabTitleList,
    [StorageKeys.tabUrlList]: settings.tabUrlList,
  };
}

export default {
  keys: Object.values(StorageKeys),
  defaultSettings,

  async getAll(): Promise<BuiltInStyleSettings> {
    const stored = await browser.storage.sync.get(toStorage(defaultSettings));

    return {
      singleLink: Boolean(stored[StorageKeys.singleLink]),
      allTabs: stored[StorageKeys.allTabs] !== false,
      selectedTabs: stored[StorageKeys.selectedTabs] !== false,
      tabLinkList: Boolean(stored[StorageKeys.tabLinkList]),
      tabTaskList: Boolean(stored[StorageKeys.tabTaskList]),
      tabTitleList: Boolean(stored[StorageKeys.tabTitleList]),
      tabUrlList: Boolean(stored[StorageKeys.tabUrlList]),
    };
  },

  async set(key: BuiltInStyleKey, value: boolean): Promise<void> {
    await browser.storage.sync.set({ [StorageKeys[key]]: value });
  },

  /** Removes overrides so every built-in command is visible by default. */
  async reset(): Promise<void> {
    await browser.storage.sync.remove(Object.values(StorageKeys));
  },
};
