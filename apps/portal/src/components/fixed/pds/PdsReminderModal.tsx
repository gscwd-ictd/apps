import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { HiDocumentText } from 'react-icons/hi';
import { fetchWithToken } from '../../../utils/hoc/fetcher';

type Props = {
  userId: string;
  userRole?: string | null;
};

const SEEN_KEY = 'pds-reminder-seen';

/**
 * Employee Portal home: reminds an employee who has not filled in a Personal Data Sheet yet (mostly newly hired
 * casual / permanent employees). Shown once per browser session; the button opens the PDS (NEXT_PUBLIC_PDS).
 */
export const PdsReminderModal = ({ userId, userRole }: Props) => {
  // permanent / casual employees (the portal login has the user role, not the nature of appointment)
  const needsPds = !!userRole && !['job_order', 'cos', 'cos_jo', 'board_member'].includes(userRole);
  // online server (.61): the proxy adds /api; local servers (.45 / .60): the route needs /api
  const apiPrefix = process.env.NEXT_PUBLIC_ONLINE_SERVER === 'true' ? '' : '/api';
  const { data } = useSWR(
    needsPds && userId ? `${process.env.NEXT_PUBLIC_PORTAL_URL}${apiPrefix}/pds/${userId}/status` : null,
    fetchWithToken,
    { revalidateOnFocus: false, shouldRetryOnError: false }
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === userId;
    } catch {
      seen = false;
    }
    if (data && data.hasPds === false && !seen) setOpen(true);
  }, [data, userId]);

  const close = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, userId);
    } catch {
      // storage unavailable: the reminder shows again next time
    }
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md p-6 bg-white shadow-xl rounded-xl">
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-12 h-12 rounded-full bg-indigo-50">
            <HiDocumentText className="w-7 h-7 text-indigo-600" />
          </span>
          <h3 className="text-lg font-semibold text-gray-800">Fill in your Personal Data Sheet</h3>
        </div>
        <p className="mt-4 text-sm leading-6 text-gray-600">
          You have no Personal Data Sheet (PDS) yet. Please fill it in: HR uses it for your service record, trainings
          and applications. You can save and come back to it anytime.
        </p>
        <div className="flex flex-col-reverse gap-2 mt-6 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            className="px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
          >
            Later
          </button>
          <a
            href={`${process.env.NEXT_PUBLIC_PDS}/pds/${userId}`}
            onClick={close}
            className="px-4 py-2 text-sm font-medium text-center text-white bg-indigo-600 rounded-md hover:bg-indigo-700"
          >
            Open Personal Data Sheet
          </a>
        </div>
      </div>
    </div>
  );
};

export default PdsReminderModal;
