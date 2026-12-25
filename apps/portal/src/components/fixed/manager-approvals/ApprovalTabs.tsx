import { useEffect, useMemo, useState } from 'react';

export type ApprovalTab = 'action' | 'all';

/**
 * Manager approvals: "To act on (n)" / "All" above the list. Opens on "To act on" when there is something to act on.
 */
export const useApprovalTabs = <T,>(rows: Array<T>, needsAction: (row: T) => boolean) => {
  const actionRows = useMemo(() => rows.filter(needsAction), [rows]);
  const [tab, setTab] = useState<ApprovalTab | null>(null);

  // first load: start on "To act on" when there is something to act on
  useEffect(() => {
    if (tab === null && rows.length > 0) setTab(actionRows.length > 0 ? 'action' : 'all');
  }, [rows, actionRows, tab]);

  const current: ApprovalTab = tab ?? 'action';
  const visibleRows = current === 'action' ? actionRows : rows;

  const tabs = (
    <div className="flex w-full gap-2 pb-3 sm:w-auto" role="tablist">
      {(
        [
          ['action', `To act on (${actionRows.length})`],
          ['all', `All (${rows.length})`],
        ] as Array<[ApprovalTab, string]>
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={current === value}
          onClick={() => setTab(value)}
          className={`flex-1 sm:flex-none px-4 py-2 text-sm font-medium rounded-md border ${
            current === value
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return { tab: current, rows: visibleRows, tabs };
};

export default useApprovalTabs;
