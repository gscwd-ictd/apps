/**
 * Text pasted from Word / PDF into a duty or accomplishment often holds a whole bullet list:
 * Symbol-font bullets (private-use characters such as U+F0B7, shown as a box), "•", "-", "*", numbers, and blank lines.
 * splitListItems turns it into clean items, one per line.
 */
const BULLET = /^[\s\u2022\u2023\u2043\u2219\u25AA\u25AB\u25CF\u25E6\u25A0\u25A1\u27A2\u2192\u00B7*\-–—•§]+/;
// private-use (Symbol / Wingdings bullets) and zero-width characters
const INVISIBLE = /[\uE000-\uF8FF\u200B-\u200D\uFEFF]/g;

export const cleanListItem = (line: string) =>
  line
    .replace(INVISIBLE, '')
    .replace(BULLET, '')
    .replace(/^o\s+/, '') // Word's "o" sub-bullet
    .replace(/^\(?\d{1,2}[.)]\s+/, '') // "1." / "2)" numbering
    .replace(/\s+/g, ' ')
    .trim();

export const splitListItems = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split(/\r?\n|\u2028|\u2029/)
    .map(cleanListItem)
    .filter(Boolean);
