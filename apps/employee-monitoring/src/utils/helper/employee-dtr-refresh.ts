import { mutate } from 'swr';
import { useDtrStore } from '../../store/dtr.store';

/** SWR key of the employee DTR page (one key for the whole page: date select, table, schedules, remarks) */
export const employeeDtrKey = (companyId: string | null | undefined, year: string, month: string) =>
  companyId && year && month && year !== '--' && month !== '--'
    ? `/daily-time-record/employees/${companyId}/${year}/${Number(month)}`
    : null;

/**
 * Reload the DTR of the selected month/year (after a time log edit, remarks or a schedule change) and put the result
 * in the store. Works every time: it does not depend on a response object changing.
 */
export const refreshEmployeeDtr = async (companyId: string) => {
  const { selectedYear, selectedMonth, getEmployeeDtrSuccess, getEmployeeDtrFail } = useDtrStore.getState();
  const key = employeeDtrKey(companyId, selectedYear, selectedMonth);
  if (!key) return;
  try {
    const result = (await mutate(key)) as { data?: unknown } | undefined;
    if (result?.data) getEmployeeDtrSuccess(result.data as never);
  } catch (error) {
    getEmployeeDtrFail((error as Error)?.message ?? 'Failed to reload the DTR');
  }
};
