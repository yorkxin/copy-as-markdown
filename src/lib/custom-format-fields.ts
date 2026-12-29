import Mustache from 'mustache';
import type { RenderInput, RenderInputEntry, RenderInputLink } from './custom-format.js';

type Fields = Record<string, string>;
type Matcher = (value: string, fields: Fields) => boolean;

function register(name: string, names: Set<string>): string {
  if (names.has(name) || name in Object.prototype) throw new Error('Invalid or repeated field name');
  names.add(name);
  return name;
}

/** A field captures a whole path segment or query value. All other parts are literal. */
function component(pattern: string, names: Set<string>): Matcher {
  const token = /^:([A-Z][\w-]*)$/i.exec(pattern);
  if (!token) return value => value === pattern;
  const key = register(token[1]!, names);
  return (value, fields) => {
    if (!value) return false;
    fields[key] = value;
    return true;
  };
}

function urlMatcher(pattern: string, names: Set<string>): Matcher {
  const rule = new URL(pattern);
  if (!['https:', 'http:'].includes(rule.protocol) || rule.username || rule.password || rule.hash) {
    throw new Error('Use an HTTP(S) URL pattern without credentials or a fragment');
  }
  const segments = rule.pathname.split('/');
  const rest = segments[segments.length - 1] === '*';
  if (rest) segments.pop();
  const path = segments.map(segment => component(segment, names));
  const query = new Map<string, Matcher>();
  rule.searchParams.forEach((value, key) => {
    if (query.has(key)) throw new Error('Repeated query parameter');
    query.set(key, component(value, names));
  });

  return (value, fields) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return false;
    }
    if (url.origin !== rule.origin) return false;
    const parts = url.pathname.split('/');
    if (!rest && parts.length !== path.length) return false;
    if (!path.every((matches, index) => index < parts.length && matches(parts[index]!, fields))) return false;
    for (const [key, matches] of query) {
      const parameter = url.searchParams.get(key);
      if (parameter === null || !matches(parameter, fields)) return false;
    }
    return true;
  };
}

/** Match a title left to right with literal separators. Never evaluate a user-supplied regex. */
function titleMatcher(pattern: string, names: Set<string>): Matcher {
  const parts = pattern.split(/:([A-Z][\w-]*)/i);
  const prefix = parts[0]!;
  for (let i = 1; i < parts.length; i += 2) {
    register(parts[i]!, names);
    if (!parts[i + 1] && i + 2 < parts.length) throw new Error('Separate adjacent title fields');
  }
  return (value, fields) => {
    if (!value.startsWith(prefix)) return false;
    let offset = prefix.length;
    for (let i = 1; i < parts.length; i += 2) {
      const delimiter = parts[i + 1]!;
      const last = i + 2 === parts.length;
      const end = last ? value.length - delimiter.length : value.indexOf(delimiter, offset);
      if (end <= offset || (last && !value.endsWith(delimiter))) return false;
      fields[parts[i]!] = value.slice(offset, end);
      offset = end + delimiter.length;
    }
    return offset === value.length;
  };
}

/** Top-level Mustache comments keep the rules with the template, including across export/import. */
export function withFormatFields(template: string, input: RenderInput | RenderInputLink) {
  if (!template.includes('@url') && !template.includes('@title')) return input;
  const names = new Set<string>();
  let url: Matcher | undefined;
  let title: Matcher | undefined;
  for (const [type, text] of Mustache.parse(template)) {
    if (type !== '!') continue;
    if (text.startsWith('@url ')) {
      if (url) throw new Error('Repeated URL pattern');
      url = urlMatcher(text.slice(5).trim(), names);
    } else if (text.startsWith('@title ')) {
      if (title) throw new Error('Repeated title pattern');
      title = titleMatcher(text.slice(7).trim(), names);
    }
  }
  if (!url && !title) return input;

  function match(link: RenderInputLink | RenderInputEntry): Fields | null {
    if (link.url === null) return null;
    const fields: Fields = Object.create(null);
    if (url && !url(link.url, fields)) return null;
    if (title && !title(link.title, fields)) return null;
    return fields;
  }
  function entry(item: RenderInputEntry): RenderInputEntry & { match: Fields | null } {
    return { ...item, match: match(item), links: item.links.map(entry) };
  }
  if ('url' in input) return { ...input, match: match(input) };
  return {
    links: input.links.map(link => ({ ...link, match: match(link) })),
    grouped: input.grouped.map(entry),
  };
}
