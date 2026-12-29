// Turndown touches the DOM at module load. Chrome reaches this module statically only
// from offscreen.ts; Firefox reaches it through markdown-converter's dynamic import.
// The build assertion keeps it out of Chrome's service-worker entry.
import type { Rule, Options as TurndownOptions } from 'turndown';
import { tables } from '@truto/turndown-plugin-gfm';
import TurndownService from 'turndown';

// Turndown wraps <p> with blank lines, and inside <li> that becomes an indented
// blank line between bullet items (e.g. "- item\n    \n- item"), which breaks
// tight-list formatting for common selections like <li><p>...</p></li>.
// A single paragraph can also introduce a sublist. Turndown already prefixes a
// trailing sublist with a newline, so the paragraph needs no extra break.
const singleParagraphInListItemRule: Rule = {
  filter(node) {
    const parent = node.parentElement;
    if (node.nodeName !== 'P' || parent?.nodeName !== 'LI')
      return false;
    if (parent.childElementCount === 1)
      return true;

    return (
      parent.childElementCount === 2
      && node.nextElementSibling?.matches('ul, ol') === true
      && !Array.from(parent.childNodes).some(child => child.nodeType === Node.TEXT_NODE && child.textContent?.trim())
    );
  },
  replacement(content) {
    return content;
  },
};

/**
 * Converts HTML with Turndown in a DOM-bearing context: Chrome's offscreen
 * document or Firefox's Event Page, never Chrome's service worker.
 */
export function htmlToMarkdown(html: string, options: TurndownOptions): string {
  const turndownService = new TurndownService(options)
    .remove('script')
    .remove('style');
  turndownService.use(tables);
  turndownService.addRule('singleParagraphInListItem', singleParagraphInListItemRule);
  return turndownService.turndown(html).replace(/\n+$/, '');
}
