import { page } from 'vitest/browser';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const listMock = vi.fn();
const getAllBuiltInStylesMock = vi.fn();

// Register storage mocks before importing popup.ts.
vi.mock('../../src/storage/custom-formats-storage.js', () => ({
  default: {
    list: listMock,
  },
}));

vi.mock('../../src/lib/built-in-style-settings.js', () => ({
  default: {
    getAll: getAllBuiltInStylesMock,
  },
}));

async function loadPopupHtml(): Promise<void> {
  const response = await fetch('/src/static/popup.html');
  const html = await response.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  document.head.innerHTML = doc.head.innerHTML;
  document.body.innerHTML = doc.body.innerHTML;
}

function mockBrowser(tabs: browser.tabs.Tab[]) {
  const mockWindow: browser.windows.Window = {
    id: 42,
    tabs,
    focused: true,
    incognito: false,
    alwaysOnTop: false,
  };
  const sendMessageMock = vi.fn(async (message: any) => {
    if (message.topic === 'check-mock-clipboard') {
      return { ok: true, text: 'false' };
    }
    if (message.topic === 'consume-pending-popup-feedback') {
      return { ok: true, feedback: null };
    }
    if (message.topic === 'export-current-tab' || message.topic === 'export-tabs') {
      return { ok: true, text: 'copied text' };
    }
    if (message.topic === 'copy-to-clipboard') {
      return { ok: true };
    }
    if (message.topic === 'badge') {
      return { ok: true };
    }
    return { ok: true };
  });

  (globalThis as any).browser = {
    runtime: {
      sendMessage: sendMessageMock,
      openOptionsPage: vi.fn(),
      lastError: undefined,
    },
    windows: {
      getCurrent: vi.fn().mockResolvedValue(mockWindow),
      get: vi.fn().mockResolvedValue(mockWindow),
    },
  };

  const clipboardMock = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: clipboardMock },
    writable: true,
    configurable: true,
  });

  const closeMock = vi.fn();
  window.close = closeMock;

  return { sendMessageMock, clipboardMock, closeMock };
}

describe('popup UI', () => {
  beforeAll(async () => {
    // Install DOM and browser mocks before import, then dispatch DOMContentLoaded to initialize.
    await loadPopupHtml();

    mockBrowser([
      { id: 1, active: true, highlighted: true } as browser.tabs.Tab,
      { id: 2, active: false, highlighted: false } as browser.tabs.Tab,
      { id: 3, active: false, highlighted: true } as browser.tabs.Tab,
    ]);

    listMock.mockImplementation(async (context: string) => {
      if (context === 'multiple-links') {
        return [
          { slot: '1', displayName: 'Alpha', showInMenus: true },
          { slot: '2', displayName: 'Hidden', showInMenus: false },
        ];
      }
      return [
        { slot: '1', displayName: 'Gamma', showInMenus: true },
      ];
    });

    getAllBuiltInStylesMock.mockImplementation(async () => {
      return {
        singleLink: true,
        allTabs: true,
        selectedTabs: true,
        tabLinkList: false,
        tabTaskList: false,
        tabTitleList: false,
        tabUrlList: false,
      };
    });

    await import('../../src/ui/popup.js');

    document.dispatchEvent(new Event('DOMContentLoaded'));
    await (window as any).__popupReady;
  });

  it('renders tab counts from the current window', async () => {
    await expect.element(page.getByTestId('display-count-all-tabs')).toHaveTextContent('3');
    await expect.element(page.getByTestId('display-count-highlighted-tabs')).toHaveTextContent('2');
  });

  it('shows custom formats that are flagged to appear in menus', async () => {
    await expect.element(page.getByText('All Tabs (Alpha)')).toBeVisible();
    await expect.element(page.getByText('Selected Tabs (Alpha)')).toBeVisible();
    await expect.element(page.getByText('Current Tab (Gamma)')).toBeVisible();
    await expect.element(page.getByText('All Tabs (Beta)')).not.toBeInTheDocument();
  });

  it('hides the entire all-tabs section including custom formats and the extra divider', async () => {
    getAllBuiltInStylesMock.mockResolvedValueOnce({
      singleLink: true,
      allTabs: false,
      selectedTabs: true,
      tabLinkList: true,
    });
    listMock.mockResolvedValueOnce([{ slot: '1', displayName: 'Alpha', showInMenus: true }]);
    listMock.mockResolvedValueOnce([]);
    document.dispatchEvent(new Event('DOMContentLoaded'));
    await (window as any).__popupReady;

    expect(document.querySelector('#actions-export-all')?.classList.contains('is-hidden')).toBe(true);
    expect(document.querySelector('#actions-export-highlighted')?.classList.contains('is-hidden')).toBe(false);
    expect(document.querySelector('#divider-between-tab-groups')?.classList.contains('is-hidden')).toBe(true);
    expect(document.querySelector('#all-tabs-custom-format-1')).not.toBeNull();
    expect(document.querySelector('#highlighted-tabs-custom-format-1')).not.toBeNull();
  });

  it('has working button click handlers', async () => {
    const sendMessageMock = (globalThis as any).browser.runtime.sendMessage;
    const clipboardMock = navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
    const closeMock = window.close as ReturnType<typeof vi.fn>;

    sendMessageMock.mockClear();
    clipboardMock.mockClear();
    closeMock.mockClear();

    const button = page.getByRole('button', { name: 'Current tab link' });
    await expect.element(button).toBeInTheDocument();
    await expect.element(button).toBeEnabled();
    await button.click();

    expect(sendMessageMock).toHaveBeenCalledWith(expect.objectContaining({
      topic: 'export-current-tab',
    }));
    expect(clipboardMock).toHaveBeenCalledWith('copied text');
    expect(closeMock).toHaveBeenCalled();
  });

  it('does not show success or close the popup when export returns empty text', async () => {
    const sendMessageMock = (globalThis as any).browser.runtime.sendMessage;
    const clipboardMock = navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
    const closeMock = window.close as ReturnType<typeof vi.fn>;
    const flash = document.getElementById('flash-message');

    sendMessageMock.mockClear();
    clipboardMock.mockClear();
    closeMock.mockClear();
    sendMessageMock.mockImplementation(async (message: any) => {
      if (message.topic === 'check-mock-clipboard') {
        return { ok: true, text: 'false' };
      }
      if (message.topic === 'export-current-tab' || message.topic === 'export-tabs') {
        return { ok: true, text: '' };
      }
      if (message.topic === 'copy-to-clipboard') {
        return { ok: true, copied: false };
      }
      if (message.topic === 'badge') {
        return { ok: true };
      }
      return { ok: true };
    });

    const button = page.getByRole('button', { name: 'Current tab link' });
    await button.click();

    expect(clipboardMock).not.toHaveBeenCalled();
    expect(sendMessageMock).toHaveBeenCalledTimes(1);
    expect(sendMessageMock).toHaveBeenCalledWith(expect.objectContaining({
      topic: 'export-current-tab',
    }));
    expect(closeMock).not.toHaveBeenCalled();
    await expect.element(page.getByText('Nothing to copy. This format rendered empty text.')).toBeVisible();
    expect(flash?.classList.contains('is-warning')).toBe(true);
    expect(flash?.classList.contains('is-danger')).toBe(false);
  });

  it('shows error styling when export fails', async () => {
    const sendMessageMock = (globalThis as any).browser.runtime.sendMessage;
    const closeMock = window.close as ReturnType<typeof vi.fn>;
    const flash = document.getElementById('flash-message');

    sendMessageMock.mockClear();
    closeMock.mockClear();
    sendMessageMock.mockImplementation(async (message: any) => {
      if (message.topic === 'check-mock-clipboard') {
        return { ok: true, text: 'false' };
      }
      if (message.topic === 'export-current-tab' || message.topic === 'export-tabs') {
        return { ok: false, error: 'boom' };
      }
      if (message.topic === 'badge') {
        return { ok: true };
      }
      return { ok: true };
    });

    const button = page.getByRole('button', { name: 'Current tab link' });
    await button.click();

    await expect.element(page.getByText('Failed to copy to clipboard. Please try again.')).toBeVisible();
    expect(flash?.classList.contains('is-danger')).toBe(true);
    expect(flash?.classList.contains('is-warning')).toBe(false);
    expect(closeMock).not.toHaveBeenCalled();
  });

  it('shows deferred feedback once when the popup opens', async () => {
    const sendMessageMock = (globalThis as any).browser.runtime.sendMessage;
    const flash = document.getElementById('flash-message');

    sendMessageMock.mockImplementation(async (message: any) => {
      if (message.topic === 'check-mock-clipboard') {
        return { ok: true, text: 'false' };
      }
      if (message.topic === 'consume-pending-popup-feedback') {
        return {
          ok: true,
          feedback: 'empty-result',
        };
      }
      if (message.topic === 'badge') {
        return { ok: true };
      }
      return { ok: true, text: 'copied text' };
    });

    document.dispatchEvent(new Event('DOMContentLoaded'));
    await (window as any).__popupReady;

    await expect.element(page.getByText('Nothing to copy. The last command produced empty text.')).toBeVisible();
    expect(flash?.classList.contains('is-warning')).toBe(true);
    expect(sendMessageMock).toHaveBeenCalledWith({
      topic: 'consume-pending-popup-feedback',
      params: {},
    });
  });
});
