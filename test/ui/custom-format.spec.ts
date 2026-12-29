import { page } from 'vitest/browser';
import { beforeAll, describe, expect, it } from 'vitest';
import { UI } from '../../src/ui/custom-format.js';
import CustomFormat from '../../src/lib/custom-format.js';

async function loadCustomFormatHtml(): Promise<void> {
  const response = await fetch('/src/static/custom-format.html');
  const html = await response.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  document.head.innerHTML = doc.head.innerHTML;
  document.body.innerHTML = doc.body.innerHTML;
}

describe('custom format UI', () => {
  beforeAll(async () => {
    await loadCustomFormatHtml();

    const ui = new UI(document, '1', 'multiple-links');
    const customFormat = new CustomFormat({
      slot: '1',
      context: 'multiple-links',
      name: 'My Format',
      template: 'tmpl',
      showInMenus: true,
    });
    ui.load(customFormat);
  });

  it('loads and renders custom format', async () => {
    const nameInput = page.getByLabelText('Display Name on Menu');
    const templateInput = page.getByLabelText('Template');
    const showCheckbox = page.getByLabelText('Show in Popup Menu');
    const preview = document.getElementById('preview') as HTMLTextAreaElement;

    await expect.element(nameInput).toHaveValue('My Format');
    await expect.element(templateInput).toHaveValue('tmpl');
    await expect.element(showCheckbox).toBeChecked();
    expect(preview.value).toContain('tmpl');
  });

  it('shows template error and disables save on render failure', async () => {
    const templateInput = page.getByLabelText('Template');
    await templateInput.fill('{{');
    const save = page.getByRole('button', { name: 'Save' });
    await expect.element(save).not.toBeEnabled();

    const errorMessage = page.getByTestId('error-template');
    await expect.element(errorMessage).not.toHaveClass('is-hdden');
  });
});

it('previews Unicode URLs and loads the saved choice', async () => {
  await loadCustomFormatHtml();
  const ui = new UI(document, '1', 'single-link');
  ui.sampleInput = { title: 'Sample', url: 'https://x/%E7%8C%AB', number: 1 };
  ui.load(new CustomFormat({
    context: 'single-link',
    slot: '1',
    name: '',
    template: '{{url}}',
    showInMenus: false,
    decodeUrls: true,
  }));
  const checkbox = page.getByLabelText('Show Unicode characters in URLs');
  await expect.element(checkbox).toBeChecked();
  expect(ui.elPreview.value).toBe('https://x/猫');
  await checkbox.click();
  expect(ui.current().decodeUrls).toBe(false);
  expect(ui.elPreview.value).toBe('https://x/%E7%8C%AB');
});
