import '../ensure-browser-global.js'; // Installs `browser` before dependent modules evaluate.
import Settings from '../lib/settings.js';
import { exportSettings, importSettings } from '../lib/settings-backup.js';
import { hideFlash, showFlash } from './flash.js';

const EscapeBracketsFormId = 'form-link-text-always-escape-brackets';

function escapeBracketsForm(): HTMLFormElement | null {
  return document.forms.namedItem(EscapeBracketsFormId);
}

function escapeBracketsCheckbox(): HTMLInputElement | null {
  const form = escapeBracketsForm();
  if (!form) return null;
  return form.elements.namedItem('enabled') as HTMLInputElement | null;
}

async function loadSettings(): Promise<void> {
  const { alwaysEscapeLinkBrackets } = await Settings.getAll();
  const checkbox = escapeBracketsCheckbox();
  if (checkbox) checkbox.checked = alwaysEscapeLinkBrackets;
}

/** After a failed write, storage is re-read to include concurrent changes from other pages. */
async function refresh(): Promise<void> {
  try {
    await loadSettings();
  } catch (error) {
    console.error('failed to reload advanced settings after a failed write', error);
  }
}

function wireCheckbox(): void {
  const form = escapeBracketsForm();
  if (!form) return;

  form.addEventListener('change', async (event) => {
    const checkbox = event.target;
    if (!(checkbox instanceof HTMLInputElement)) return;

    try {
      await Settings.setLinkTextAlwaysEscapeBrackets(checkbox.checked);
      hideFlash();
    } catch (error) {
      console.error('failed to save settings:', error);
      await refresh();
      showFlash('Failed to save setting. Please try again.');
    }
  });
}

function wireReset(): void {
  const resetButton = document.querySelector('#reset');
  if (!resetButton) return;

  resetButton.addEventListener('click', async () => {
    try {
      await Settings.reset();
      await loadSettings();
      hideFlash();
    } catch (error) {
      console.error('failed to reset settings:', error);
      await refresh();
      showFlash('Failed to reset settings. Please try again.');
    }
  });
}

function wireBackup(): void {
  const download = document.querySelector<HTMLButtonElement>('#export-settings');
  const upload = document.querySelector<HTMLInputElement>('#import-settings');
  const status = document.querySelector<HTMLElement>('#backup-status');
  const dialog = document.querySelector<HTMLDialogElement>('#confirm-import');
  const message = document.querySelector<HTMLElement>('#confirm-import-message');
  if (!download || !upload || !status || !dialog || !message) return;

  download.addEventListener('click', async () => {
    download.disabled = true;
    try {
      const blob = new Blob([await exportSettings()], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'copy-as-markdown-settings.json';
      // Give the browser time to start the download before releasing the Blob.
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      link.click();
      status.textContent = 'Settings download requested.';
    } catch {
      status.textContent = 'Failed to export settings. Please try again.';
    } finally {
      download.disabled = false;
    }
  });

  upload.addEventListener('change', async () => {
    const file = upload.files?.[0];
    upload.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      status.textContent = 'The backup is too large. Choose a JSON file up to 1 MB.';
      return;
    }
    upload.disabled = true;
    let confirmed = false;
    try {
      const imported = await importSettings(await file.text(), async (count) => {
        message.textContent = `Replace ${count} settings from “${file.name}”? This may affect synced devices.`;
        dialog.returnValue = '';
        await new Promise<void>((resolve) => {
          dialog.addEventListener('close', () => resolve(), { once: true });
          dialog.showModal();
        });
        confirmed = dialog.returnValue === 'import';
        return confirmed;
      });
      if (!imported) {
        status.textContent = 'Import cancelled.';
        return;
      }
      await refresh();
      hideFlash();
      status.textContent = 'Settings imported. Reopen any other options pages to see the changes.';
    } catch {
      status.textContent = confirmed
        ? 'Failed to save settings. Check available browser sync storage and try again.'
        : 'Invalid or unreadable backup. Select a compatible Copy as Markdown JSON file.';
    } finally {
      upload.disabled = false;
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  wireCheckbox();
  wireReset();
  wireBackup();

  try {
    await loadSettings();
    hideFlash();
  } catch (error) {
    console.error('error getting settings', error);
    showFlash('Failed to load settings. Please try again.');
  }
});
