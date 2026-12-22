/**
 * Employee Portal: Date#toLocaleString / toLocaleDateString / toLocaleTimeString default to Philippine time
 * (Asia/Manila) when no timeZone is given. Loaded once in _app.
 */
const PH_TIMEZONE = 'Asia/Manila';

if (typeof window !== 'undefined' && !Date.prototype.__phTimezone) {
  ['toLocaleString', 'toLocaleDateString', 'toLocaleTimeString'].forEach((name) => {
    const original = Date.prototype[name];
    Date.prototype[name] = function (locales, options) {
      return original.call(this, locales, {
        ...(options || {}),
        timeZone: (options && options.timeZone) || PH_TIMEZONE,
      });
    };
  });
  Object.defineProperty(Date.prototype, '__phTimezone', { value: true });
}

export {};
