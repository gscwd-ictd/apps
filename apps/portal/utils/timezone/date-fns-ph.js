/**
 * Employee Portal: date-fns format() in Philippine time (Asia/Manila), whatever the computer's timezone.
 * next.config.js points `import { format } from 'date-fns'` here; everything else is date-fns itself.
 */
import formatOriginal from 'date-fns/format';
import dayjsPH from './dayjs-ph';

export * from 'date-fns/index.js';

export function format(date, formatString, options) {
  const value = dayjsPH(typeof date === 'number' ? new Date(date) : date);
  if (!value.isValid()) return formatOriginal(date, formatString, options);
  // a Date whose local fields are the Philippine wall clock
  const wallClock = new Date(
    value.year(),
    value.month(),
    value.date(),
    value.hour(),
    value.minute(),
    value.second(),
    value.millisecond()
  );
  return formatOriginal(wallClock, formatString, options);
}
