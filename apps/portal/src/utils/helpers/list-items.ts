/**
 * Text pasted from Word / PDF often holds a bullet list: Symbol-font bullets (shown as boxes), "•", "-", numbers and
 * blank lines. splitListItems gives clean items, one per line (same as the Job Portal).
 */
const BULLET = /^[\s\u2022\u2023\u2043\u2219\u25AA\u25AB\u25CF\u25E6\u25A0\u25A1\u27A2\u2192\u00B7*\-–—•§]+/;
const INVISIBLE = /[\uE000-\uF8FF\u200B-\u200D\uFEFF]/g;

export const cleanListItem = (line: string) =>
  line
    .replace(INVISIBLE, '')
    .replace(BULLET, '')
    .replace(/^o\s+/, '')
    .replace(/^\(?\d{1,2}[.)]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();

export const splitListItems = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split(/\r?\n|\u2028|\u2029/)
    .map(cleanListItem)
    .filter(Boolean);
