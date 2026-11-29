const VOID = new Set(["br", "hr", "img", "input", "meta", "link", "source", "wbr", "area", "col", "embed", "track", "param", "base"]);

/**
 * Close unclosed tags and drop stray closing ones. Machine translation sometimes returns "<em><em>text</em>" and the
 * browser then carries the open <em> into the next elements of the page, which breaks React hydration.
 */
export function balanceHtml(html: string) {
  const stack: string[] = [];
  const out = html.replace(/<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g, (tag, close: string, rawName: string, self: string) => {
    const name = rawName.toLowerCase();
    if (VOID.has(name) || self) return tag;
    if (!close) { stack.push(name); return tag; }
    const i = stack.lastIndexOf(name);
    if (i < 0) return ""; // stray closing tag
    const closing = stack.splice(i).reverse().map((n) => `</${n}>`).join("");
    return closing;
  });
  return out + stack.reverse().map((n) => `</${n}>`).join("");
}
