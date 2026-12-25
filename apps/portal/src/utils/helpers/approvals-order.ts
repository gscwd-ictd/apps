import dayjs from 'dayjs';

/** manager approval tables only show the last 120 days */
export const APPROVALS_DAYS = 120;

/**
 * Manager approval tables: rows the manager has to act on first (newest first), then the rest (newest first);
 * only rows within the last 120 days by the given date.
 */
export const prioritizeApprovals = <T>(
  rows: Array<T> | null | undefined,
  dateOf: (row: T) => string | Date | null | undefined,
  needsAction: (row: T) => boolean,
  days = APPROVALS_DAYS
): Array<T> => {
  const since = dayjs().startOf('day').subtract(days, 'day');
  const time = (row: T) => {
    const value = dateOf(row);
    return value ? dayjs(value).valueOf() : 0;
  };
  return (rows ?? [])
    .filter((row) => {
      const value = dateOf(row);
      return !value || !dayjs(value).isBefore(since);
    })
    .map((row) => ({ row, action: needsAction(row), time: time(row) }))
    .sort((a, b) => (a.action === b.action ? b.time - a.time : a.action ? -1 : 1))
    .map(({ row }) => row);
};
