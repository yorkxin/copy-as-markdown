import { describe, expect, it } from 'vitest';
import CustomFormat from '../src/lib/custom-format.js';

function format(template: string): CustomFormat {
  return new CustomFormat({ slot: '1', context: 'single-link', name: '', template, showInMenus: false });
}

const issue = {
  title: 'A question',
  url: 'https://github.com/owner/some-repo/issues/17?view=all#comment',
  number: 1,
};
const rule = '{{! @url https://github.com/:owner/:repo-name/issues/:issue_num }}\n';
const label = '{{#match}}{{owner}}/{{repo-name}}#{{issue_num}}{{/match}}{{^match}}{{title}}{{/match}}';

describe('custom format fields', () => {
  it('captures named path components without losing the original link', () => {
    const template = format(`${rule}"{{title}}" [${label}]({{url}})`);
    expect(template.render(issue)).toBe(`"A question" [owner/some-repo#17](${issue.url})`);
    expect(issue).not.toHaveProperty('match');
  });

  it.each([
    'https://github.com.example/owner/repo/issues/1',
    'https://github.com/owner/repo/pull/1',
    'https://github.com/owner/repo/issues/1/files',
    'https://github.com/owner//issues/1',
    'not a URL',
  ])('keeps the fallback for a different link (%s)', (url) => {
    expect(format(rule + label).render({ ...issue, url })).toBe(issue.title);
  });

  it('matches required query parameters independently of order, with a title pattern', () => {
    const template = format([
      '{{! @url https://www.youtube.com/watch?v=:video_id }}',
      '{{! @title (:count) :subject - YouTube }}',
      '{{#match}}{{subject}} ({{video_id}}){{/match}}{{^match}}{{title}}{{/match}}',
    ].join('\n'));
    const video = {
      title: '(9) Testing - examples - YouTube',
      url: 'https://www.youtube.com/watch?list=123&v=a_b-2&t=45',
      number: 1,
    };
    expect(template.render(video)).toBe('Testing - examples (a_b-2)');
    expect(template.render({ ...video, url: 'https://www.youtube.com/watch?list=1' })).toBe(video.title);
    expect(template.render({ ...video, title: 'Other' })).toBe('Other');
  });

  it('can scope suffix removal to a site without changing titles from other sites', () => {
    const template = format([
      '{{! @url https://stackoverflow.com/* }}',
      '{{! @title :subject - Stack Overflow }}',
      '{{#match}}{{subject}}{{/match}}{{^match}}{{title}}{{/match}}',
    ].join('\n'));
    const question = { ...issue, title: 'A - B - Stack Overflow', url: 'https://stackoverflow.com/questions/1/example' };
    expect(template.render(question)).toBe('A - B');
    expect(template.render({ ...question, url: issue.url })).toBe(question.title);
  });

  it('extracts title fields with literal delimiters and no URL rule', () => {
    const template = format('{{! @title :subject by :user · Pull Request #:id · :project }}\n'
      + '{{#match}}#{{id}} {{subject}} by @{{user}} ({{project}}){{/match}}');
    expect(template.render({ ...issue, title: 'Update docs by me · Pull Request #123 · me/project' }))
      .toBe('#123 Update docs by @me (me/project)');
  });

  it('matches each link separately in flat and grouped lists and skips group headers', () => {
    const other = { ...issue, title: 'Other', url: 'https://example.com/', number: 2 };
    const links = [issue, other];
    const input = {
      links,
      grouped: [{
        title: 'Group',
        url: null,
        number: 1,
        isGroup: true,
        links: links.map(link => ({ ...link, isGroup: false, links: [] })),
      }],
    };
    const template = format(`${rule}{{#links}}${label}|{{/links}}{{#grouped}}${label}:{{#links}}${label}|{{/links}}{{/grouped}}`);
    expect(template.render(input)).toBe('owner/some-repo#17|Other|Group:owner/some-repo#17|Other|');
    expect(input.grouped[0]?.links[0]).not.toHaveProperty('match');
  });

  it.each([
    '{{! @url not-a-url }}',
    '{{! @url https://example.com/:x/:x }}',
    '{{! @title :x:y }}',
    '{{! @title :x }}{{! @title :y }}',
    '{{! @url https://example.com/:x }}{{! @title :x }}',
  ])('rejects an invalid or ambiguous pattern in preview (%s)', (template) => {
    expect(() => format(template).render(issue)).toThrow();
  });

  it('leaves ordinary comments and template output untouched', () => {
    expect(format('{{! note }}{{title}}: {{url}}').render(issue)).toBe(`${issue.title}: ${issue.url}`);
  });
});
