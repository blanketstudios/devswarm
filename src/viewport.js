const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">';

// Skip comments and raw-text elements before looking for real head and meta tags.
const TAG = /<!--[\s\S]*?(?:-->|$)|<(script|style|title|textarea)(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?(?:<\/\1\s*>|$)|<(\/?)([a-z][\w:-]*)(?=[\s/>])((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi;
const ATTR = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;

export function normalizeViewport(html) {
  let headEnd = null;
  let found = false;
  let templateDepth = 0;
  const normalized = html.replace(TAG, (tag, _raw, closing, name, attrs, offset) => {
    name = name?.toLowerCase();
    if (name === 'template') {
      templateDepth = Math.max(0, templateDepth + (closing ? -1 : 1));
    }
    if (templateDepth || closing) return tag;
    if (name === 'head') headEnd ??= offset + tag.length;
    if (name !== 'meta') return tag;

    const attributes = {};
    for (const [, key, double, single, bare] of attrs.matchAll(ATTR)) {
      const attribute = key.toLowerCase();
      if (attribute === 'name' || attribute === 'content') {
        attributes[attribute] ??= double ?? single ?? bare ?? '';
      }
    }
    if (attributes.name?.trim().toLowerCase() !== 'viewport') return tag;
    if (found) return '';
    found = true;

    const directives = (attributes.content ?? '').split(/[,;]/);
    const width = directives.find((part) => /^\s*width\s*=/i.test(part));
    const scale = directives.find((part) => /^\s*initial-scale\s*=/i.test(part));
    const fitsDevice = /^\s*width\s*=\s*device-width\s*$/i.test(width ?? '');
    const startsAtOne = scale === undefined || /^\s*initial-scale\s*=\s*1(?:\.0+)?\s*$/i.test(scale);
    return fitsDevice && startsAtOne ? tag : VIEWPORT;
  });

  if (found || headEnd === null) return normalized;
  return html.slice(0, headEnd) + '\n' + VIEWPORT + html.slice(headEnd);
}
