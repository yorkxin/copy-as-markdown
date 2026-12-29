import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../../src/lib/html-to-markdown.js';

const OPTS = { headingStyle: 'atx' as const, bulletListMarker: '-' as const };

describe('htmlToMarkdown', () => {
  it('converts headings and paragraphs', () => {
    expect(htmlToMarkdown('<h1>Hello</h1><p>World</p>', OPTS)).toBe('# Hello\n\nWorld');
  });

  it('trims trailing newlines', () => {
    expect(htmlToMarkdown('<p>x</p>', OPTS)).toBe('x');
  });

  it('flattens single-paragraph list items (tight list)', () => {
    expect(htmlToMarkdown('<ul><li><p>a</p></li><li><p>b</p></li></ul>', OPTS))
      .toBe('-   a\n-   b');
  });

  it('keeps a paragraph followed by a nested list tight', () => {
    const html = '<ol><li><p>First <strong>category</strong></p>\n'
      + '<ul><li><p>A</p></li><li><p>B</p></li></ul></li>'
      + '<li><p>Second</p><ul><li>C</li></ul></li></ol>';
    expect(htmlToMarkdown(html, OPTS))
      .toBe('1.  First **category**\n    -   A\n    -   B\n2.  Second\n    -   C');
  });

  it('keeps a nested ordered list tight at each level', () => {
    const html = '<ul><li><p>Outer</p><ol><li><p>Middle</p>'
      + '<ol><li>Inner</li></ol></li></ol></li></ul>';
    expect(htmlToMarkdown(html, OPTS)).toBe('-   Outer\n    1.  Middle\n        1.  Inner');
  });

  it('preserves paragraph breaks before a sublist in a loose item', () => {
    const html = '<ul><li><p>First</p><p>Second</p><ul><li>Third</li></ul></li></ul>';
    expect(htmlToMarkdown(html, OPTS))
      .toBe('-   First\n    \n    Second\n    \n    -   Third');
  });

  it('preserves breaks around text outside the introductory paragraph', () => {
    const html = '<ul><li><p>First</p>Second<ul><li>Third</li></ul></li></ul>';
    expect(htmlToMarkdown(html, OPTS)).toBe('-   First\n    \n    Second\n    -   Third');
  });

  it('keeps loose formatting for multi-paragraph list items', () => {
    expect(htmlToMarkdown('<ul><li><p>a</p><p>b</p></li></ul>', OPTS))
      .toBe('-   a\n    \n    b');
  });

  it('removes script and style elements', () => {
    expect(htmlToMarkdown('<p>keep</p><script>bad()</script><style>.x{}</style>', OPTS))
      .toBe('keep');
  });

  it('renders GFM tables', () => {
    const html = '<table><thead><tr><th>A</th><th>B</th></tr></thead>'
      + '<tbody><tr><td>1</td><td>2</td></tr></tbody></table>';
    expect(htmlToMarkdown(html, OPTS)).toBe('| A   | B   |\n| --- | --- |\n| 1   | 2   |');
  });
});
