/**
 * Employee Portal: every date / date-time is shown in Philippine time (Asia/Manila, +08:00), whatever the timezone of
 * the computer (managers and employees abroad). next.config.js points `import dayjs from 'dayjs'` here, so every
 * dayjs(...) in the portal (and the shared libs it uses) is in Philippine time.
 * - dayjs(): now, in Philippine time
 * - dayjs('2026-12-21') / dayjs('2026-12-21 15:59'): text without a timezone is read as Philippine time
 * - dayjs('2026-12-21T07:59:00Z') / dayjs(new Date()) / dayjs(timestamp): the instant, shown in Philippine time
 */
import original from 'dayjs/dayjs.min.js';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import customParseFormat from 'dayjs/plugin/customParseFormat';

original.extend(utc);
original.extend(timezone);
original.extend(customParseFormat);

export const PH_TIMEZONE = 'Asia/Manila';

const WITHOUT_TIMEZONE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?)?$/;

function dayjsPH(input, format, ...rest) {
  if (input === null) return original(null);
  if (input === undefined) return original().tz(PH_TIMEZONE);
  if (original.isDayjs(input)) return input.isValid() ? input.tz(PH_TIMEZONE) : input;
  if (typeof format === 'string' || Array.isArray(format)) {
    // custom parse format: the text is a Philippine wall clock
    const parsed = original(input, format, ...rest);
    return parsed.isValid() ? original.tz(parsed.format('YYYY-MM-DDTHH:mm:ss.SSS'), PH_TIMEZONE) : parsed;
  }
  if (typeof input === 'string' && WITHOUT_TIMEZONE.test(input.trim())) return original.tz(input.trim(), PH_TIMEZONE);
  const value = original(input);
  return value.isValid() ? value.tz(PH_TIMEZONE) : value;
}

// statics (extend, isDayjs, unix, duration ...) behave as dayjs'
const copyStatics = () => {
  Object.keys(original).forEach((key) => {
    if (key !== 'extend') dayjsPH[key] = original[key];
  });
};
copyStatics();
dayjsPH.prototype = original.prototype;
dayjsPH.extend = (plugin, option) => {
  original.extend(plugin, option);
  copyStatics();
  return dayjsPH;
};
dayjsPH.unix = (seconds) => original.unix(seconds).tz(PH_TIMEZONE);

export default dayjsPH;
