import CustomFormatsStorage, { slotDefaults } from '../storage/custom-formats-storage.js';
import BuiltInStyleSettings from './built-in-style-settings.js';
import { Contexts, Slots } from './custom-format.js';
import { isBulletListMarker, isTabGroupIndentationStyle } from './markdown.js';
import { migrateMarkdownSettings } from './markdown-settings-migration.js';
import { MultipleLinksSettingDefaults, MultipleLinksSettingKeys } from './multiple-links-settings.js';
import {
  isCodeBlockStyle,
  isEmDelimiter,
  isFence,
  isHeadingStyle,
  isLinkReferenceStyle,
  isLinkStyle,
  isStrongDelimiter,
  SelectionSettingDefaults,
  SelectionSettingKeys,
} from './selection-settings.js';
import Settings from './settings.js';

const Format = 'copy-as-markdown';
const Version = 1;

type Values = Record<string, unknown>;
type Validator = (value: unknown) => boolean;

const validators: Record<string, Validator> = {
  [SelectionSettingKeys.bulletListMarker]: isBulletListMarker,
  [SelectionSettingKeys.codeBlockStyle]: isCodeBlockStyle,
  [SelectionSettingKeys.emDelimiter]: isEmDelimiter,
  [SelectionSettingKeys.strongDelimiter]: isStrongDelimiter,
  [SelectionSettingKeys.headingStyle]: isHeadingStyle,
  [SelectionSettingKeys.fence]: isFence,
  [SelectionSettingKeys.linkStyle]: isLinkStyle,
  [SelectionSettingKeys.linkReferenceStyle]: isLinkReferenceStyle,
  [MultipleLinksSettingKeys.bulletListMarker]: isBulletListMarker,
  [MultipleLinksSettingKeys.tabGroupIndentation]: isTabGroupIndentationStyle,
};

/** Include defaults so a clean installation can replace a previously customized one. */
function backupDefaults(): Values {
  const defaults = { ...Settings.defaultSettings };
  for (const key of BuiltInStyleSettings.keys) defaults[key] = true;
  for (const key of Object.keys(SelectionSettingKeys) as (keyof typeof SelectionSettingKeys)[]) {
    defaults[SelectionSettingKeys[key]] = SelectionSettingDefaults[key];
  }
  for (const key of Object.keys(MultipleLinksSettingKeys) as (keyof typeof MultipleLinksSettingKeys)[]) {
    defaults[MultipleLinksSettingKeys[key]] = MultipleLinksSettingDefaults[key];
  }
  for (const context of Contexts) {
    for (const slot of Slots) Object.assign(defaults, slotDefaults(context, slot));
  }
  return defaults;
}

function isRecord(value: unknown): value is Values {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validate(settings: unknown, defaults: Values): Values {
  if (!isRecord(settings) || Object.keys(settings).length === 0) throw new Error('Missing settings');
  for (const [key, value] of Object.entries(settings)) {
    if (!Object.prototype.hasOwnProperty.call(defaults, key)) throw new Error('Unknown setting');
    const accepts = validators[key];
    if (accepts ? !accepts(value) : typeof value !== typeof defaults[key]) throw new Error('Invalid value');
  }
  return settings;
}

export async function exportSettings(): Promise<string> {
  const migration = await migrateMarkdownSettings();
  if (migration.status === 'write-failed') throw migration.error;
  const defaults = backupDefaults();
  const settings = validate(await browser.storage.sync.get(defaults), defaults);
  return JSON.stringify({ format: Format, version: Version, settings }, null, 2);
}

/** Validate the entire backup before prompting. Never clear unrelated or newer preferences. */
export async function importSettings(
  text: string,
  confirm: (count: number) => boolean | Promise<boolean>,
): Promise<boolean> {
  const backup: unknown = JSON.parse(text);
  if (!isRecord(backup) || backup.format !== Format || backup.version !== Version) {
    throw new Error('Unsupported backup');
  }
  const settings = validate(backup.settings, backupDefaults());
  if (!await confirm(Object.keys(settings).length)) return false;
  await browser.storage.sync.set({ ...settings, [CustomFormatsStorage.KeyOfLastUpdate()]: Date.now() });
  return true;
}
