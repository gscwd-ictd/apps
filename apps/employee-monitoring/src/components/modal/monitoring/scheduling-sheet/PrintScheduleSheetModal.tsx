import { LoadingSpinner, Modal } from '@gscwd-apps/oneui';
import { PDFDownloadLink, PDFViewer } from '@react-pdf/renderer';
import { Dispatch, FunctionComponent, SetStateAction, useContext, useState } from 'react';
import Select from 'react-select';
import useSWR from 'swr';
import dayjs from 'dayjs';
import fetcherEMS from 'apps/employee-monitoring/src/utils/fetcher/FetcherEMS';
import MonthlyScheduleSheetPdf, {
  MonthlyScheduleSheet,
} from 'apps/employee-monitoring/src/components/pdf/MonthlyScheduleSheetPdf';
import { AuthmiddlewareContext } from 'apps/employee-monitoring/src/pages/_app';

type Props = {
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

type GroupOption = { id: string; name: string };

/** printable single-month schedule (landscape) of a custom group */
const PrintScheduleSheetModal: FunctionComponent<Props> = ({ modalState, setModalState, closeModalAction }) => {
  const { userProfile } = useContext(AuthmiddlewareContext);
  const [group, setGroup] = useState<GroupOption | null>(null);
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));

  const { data: swrGroups, isLoading: groupsLoading } = useSWR(modalState ? '/custom-groups' : null, fetcherEMS, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const [year, monthNo] = month ? month.split('-').map(Number) : [0, 0];
  const {
    data: swrSheet,
    isLoading: sheetLoading,
    error: sheetError,
  } = useSWR(
    modalState && group && year && monthNo
      ? `/custom-groups/${group.id}/monthly-schedule?year=${year}&month=${monthNo}`
      : null,
    fetcherEMS,
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const sheet = swrSheet?.data as MonthlyScheduleSheet | undefined;
  const preparedBy = userProfile?.isSuperUser ? '' : userProfile?.fullName;

  const onClose = () => {
    setGroup(null);
    closeModalAction();
  };

  return (
    <Modal open={modalState} setOpen={setModalState} size="full" steady>
      <Modal.Header>
        <div className="flex items-start justify-between px-2">
          <div>
            <h1 className="text-xl font-medium">Print Monthly Schedule</h1>
            <p className="text-xs text-gray-500">One month of a custom group, landscape (8.5 x 13 in).</p>
          </div>
          <button type="button" className="text-2xl text-gray-500 hover:text-gray-800" onClick={onClose}>
            <i className="bx bx-x" />
          </button>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div className="flex flex-col gap-4 px-2">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_200px_auto] md:items-end">
            <label className="flex flex-col text-xs text-gray-600">
              Custom Group
              <div className="mt-1">
                <Select
                  inputId="printGroup"
                  isLoading={groupsLoading}
                  options={(swrGroups?.data ?? []) as GroupOption[]}
                  value={group}
                  getOptionValue={(o) => o.id}
                  getOptionLabel={(o) => o.name}
                  onChange={(o) => setGroup(o as GroupOption)}
                  placeholder="Select a group..."
                  menuPortalTarget={typeof document !== 'undefined' ? document.body : undefined}
                  styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
                />
              </div>
            </label>
            <label className="flex flex-col text-xs text-gray-600">
              Month
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="mt-1 px-2 py-1.5 text-sm border border-gray-300 rounded"
              />
            </label>
            {sheet && group ? (
              <PDFDownloadLink
                document={<MonthlyScheduleSheetPdf sheet={sheet} preparedBy={preparedBy} />}
                fileName={`${group.name} - ${dayjs(month + '-01').format('MMMM YYYY')} Schedule.pdf`}
                className="px-4 py-2 text-sm text-center text-white bg-blue-500 rounded hover:bg-blue-600"
              >
                Download PDF
              </PDFDownloadLink>
            ) : null}
          </div>

          {!group ? (
            <p className="py-10 text-sm text-center text-gray-400">Select a group and month to preview.</p>
          ) : sheetLoading ? (
            <LoadingSpinner size="lg" />
          ) : sheetError ? (
            <p className="py-10 text-sm text-center text-red-500">
              {sheetError?.response?.data?.message ?? sheetError.message ?? 'Unable to load the schedule.'}
            </p>
          ) : sheet ? (
            <>
              <p className="text-xs text-gray-500">
                {sheet.employees.length} employee(s). Use the print button in the preview toolbar to print.
              </p>
              <PDFViewer width="100%" height={720} showToolbar>
                <MonthlyScheduleSheetPdf sheet={sheet} preparedBy={preparedBy} />
              </PDFViewer>
            </>
          ) : null}
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default PrintScheduleSheetModal;
