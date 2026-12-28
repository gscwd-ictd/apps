import { LoadingSpinner, Modal } from '@gscwd-apps/oneui';
import { pdf, PDFViewer } from '@react-pdf/renderer';
import { Dispatch, FunctionComponent, SetStateAction, useContext, useMemo, useState } from 'react';
import Select from 'react-select';
import useSWR from 'swr';
import dayjs from 'dayjs';
import fetcherEMS from 'apps/employee-monitoring/src/utils/fetcher/FetcherEMS';
import MonthlyScheduleSheetPdf, {
  MonthlyScheduleSheet,
} from 'apps/employee-monitoring/src/components/pdf/MonthlyScheduleSheetPdf';
import { AuthmiddlewareContext } from 'apps/employee-monitoring/src/pages/_app';

type Props = {
  /** base of the page the modal is opened from; its schedules are listed first */
  scheduleBase?: 'Office' | 'Field' | 'Pumping Station';
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

type ScheduleOption = { id: string; name: string; scheduleBase?: string; timeIn?: string; timeOut?: string };
type GroupOption = { id: string; name: string };
type NatureOption = { label: string; value: string };

const NATURES: NatureOption[] = [
  { label: 'Permanent', value: 'permanent' },
  { label: 'Casual', value: 'casual' },
  { label: 'Job Order', value: 'job order' },
];
const BASES = ['Office', 'Field', 'Pumping Station'];
const time12 = (t?: string) => (t ? dayjs(`2000-01-01 ${t}`).format('h:mm A') : '');

/** printable single-month schedule (landscape): pick schedules (required), groups and nature of appointment (optional) */
const PrintScheduleSheetModal: FunctionComponent<Props> = ({
  scheduleBase,
  modalState,
  setModalState,
  closeModalAction,
}) => {
  const { userProfile } = useContext(AuthmiddlewareContext);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [natures, setNatures] = useState<NatureOption[]>([]);
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [period, setPeriod] = useState<'whole' | 'first' | 'second'>(dayjs().date() <= 15 ? 'first' : 'second');

  const { data: swrSchedules, isLoading: schedulesLoading } = useSWR(modalState ? '/schedules' : null, fetcherEMS, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const { data: swrGroups, isLoading: groupsLoading } = useSWR(modalState ? '/custom-groups' : null, fetcherEMS, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });

  // schedules grouped by base, the page's base first
  const scheduleOptions = useMemo(() => {
    const all = (swrSchedules?.data ?? []) as ScheduleOption[];
    const order = scheduleBase ? [scheduleBase, ...BASES.filter((b) => b !== scheduleBase)] : BASES;
    return order
      .map((base) => ({ label: base, options: all.filter((s) => s.scheduleBase === base) }))
      .concat([{ label: 'Other', options: all.filter((s) => !BASES.includes(s.scheduleBase ?? '')) }])
      .filter((g) => g.options.length > 0);
  }, [swrSchedules, scheduleBase]);

  const [year, monthNo] = month ? month.split('-').map(Number) : [0, 0];
  const draftQuery =
    schedules.length && year && monthNo
      ? `/custom-groups/monthly-schedule?year=${year}&month=${monthNo}&period=${period}` +
        `&schedule_ids=${schedules.map((s) => s.id).join(',')}` +
        (groups.length ? `&custom_group_ids=${groups.map((g) => g.id).join(',')}` : '') +
        (natures.length ? `&natures=${encodeURIComponent(natures.map((n) => n.value).join(','))}` : '')
      : null;
  // the report is built only on Generate (building the PDF on every filter change made the page lag)
  const [query, setQuery] = useState<string | null>(null);
  const [applied, setApplied] = useState<{ month: string; period: string } | null>(null);
  const isStale = !!query && draftQuery !== query;
  const generate = () => {
    setQuery(draftQuery);
    setApplied({ month, period });
  };
  const [downloading, setDownloading] = useState(false);
  const {
    data: swrSheet,
    isLoading: sheetLoading,
    error: sheetError,
  } = useSWR(modalState ? query : null, fetcherEMS, { shouldRetryOnError: false, revalidateOnFocus: false });
  const sheet = swrSheet?.data as MonthlyScheduleSheet | undefined;
  const preparedBy = userProfile?.isSuperUser ? '' : userProfile?.fullName;
  // same element while the data is unchanged: changing a filter does not rebuild the preview
  const pdfDocument = useMemo(
    () => (sheet ? <MonthlyScheduleSheetPdf sheet={sheet} preparedBy={preparedBy} /> : null),
    [sheet, preparedBy]
  );

  const selectProps = {
    menuPortalTarget: typeof document !== 'undefined' ? document.body : undefined,
    styles: { menuPortal: (base: object) => ({ ...base, zIndex: 9999 }) },
  };

  const onClose = () => {
    setSchedules([]);
    setGroups([]);
    setNatures([]);
    setQuery(null);
    setApplied(null);
    closeModalAction();
  };

  return (
    <Modal open={modalState} setOpen={setModalState} size="full" steady>
      <Modal.Header>
        <div className="flex items-start justify-between px-2">
          <div>
            <h1 className="text-xl font-medium">Print Monthly Schedule</h1>
            <p className="text-xs text-gray-500">
              Everyone (permanent, casual, job order) with the selected schedules in the month. Landscape, 8.5 x 13 in.
            </p>
          </div>
          <button type="button" className="text-2xl text-gray-500 hover:text-gray-800" onClick={onClose}>
            <i className="bx bx-x" />
          </button>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div className="flex flex-col gap-4 px-2">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:items-end">
            <label className="flex flex-col text-xs text-gray-600 lg:col-span-3">
              <span>
                Schedules <span className="text-red-500">*</span>
              </span>
              <div className="mt-1">
                <Select
                  inputId="printSchedules"
                  isMulti
                  closeMenuOnSelect={false}
                  isLoading={schedulesLoading}
                  options={scheduleOptions}
                  value={schedules}
                  getOptionValue={(o) => o.id}
                  getOptionLabel={(o) => `${o.name}${o.timeIn ? ` (${time12(o.timeIn)} - ${time12(o.timeOut)})` : ''}`}
                  onChange={(o) => setSchedules([...(o as ScheduleOption[])])}
                  placeholder="Select one or more schedules..."
                  {...selectProps}
                />
              </div>
            </label>
            <label className="flex flex-col text-xs text-gray-600 lg:col-span-2">
              Custom Groups (optional)
              <div className="mt-1">
                <Select
                  inputId="printGroups"
                  isMulti
                  closeMenuOnSelect={false}
                  isLoading={groupsLoading}
                  options={(swrGroups?.data ?? []) as GroupOption[]}
                  value={groups}
                  getOptionValue={(o) => o.id}
                  getOptionLabel={(o) => o.name}
                  onChange={(o) => setGroups([...(o as GroupOption[])])}
                  placeholder="All groups"
                  {...selectProps}
                />
              </div>
            </label>
            <label className="flex flex-col text-xs text-gray-600 lg:col-span-2">
              Nature of Appointment (optional)
              <div className="mt-1">
                <Select
                  inputId="printNatures"
                  isMulti
                  options={NATURES}
                  value={natures}
                  onChange={(o) => setNatures([...(o as NatureOption[])])}
                  placeholder="All"
                  {...selectProps}
                />
              </div>
            </label>
            <label className="flex flex-col text-xs text-gray-600 lg:col-span-2">
              Month
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="mt-1 px-2 py-1.5 text-sm border border-gray-300 rounded"
              />
            </label>
            <label className="flex flex-col text-xs text-gray-600 lg:col-span-2">
              Period
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as 'whole' | 'first' | 'second')}
                className="mt-1 px-2 py-1.5 text-sm border border-gray-300 rounded"
              >
                <option value="first">1st half (1-15)</option>
                <option value="second">2nd half (16-{month ? dayjs(month + '-01').daysInMonth() : 31})</option>
                <option value="whole">Whole month</option>
              </select>
            </label>
            <div className="flex gap-2 lg:col-span-1">
              <button
                type="button"
                disabled={!draftQuery || sheetLoading || (!!query && !isStale)}
                onClick={generate}
                className="w-full px-3 py-2 text-sm text-white bg-blue-500 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {sheetLoading ? 'Generating...' : 'Generate'}
              </button>
            </div>
          </div>

          {isStale ? (
            <p className="text-xs text-amber-600">Filters changed. Click Generate to update the report.</p>
          ) : null}

          {!query ? (
            <p className="py-10 text-sm text-center text-gray-400">
              Select at least one schedule, then click Generate.
            </p>
          ) : sheetLoading ? (
            <LoadingSpinner size="lg" />
          ) : sheetError ? (
            <p className="py-10 text-sm text-center text-red-500">
              {sheetError?.response?.data?.message ?? sheetError.message ?? 'Unable to load the schedule.'}
            </p>
          ) : sheet ? (
            sheet.employees.length === 0 ? (
              <p className="py-10 text-sm text-center text-gray-400">
                No employees have the selected schedules in{' '}
                {dayjs((applied?.month ?? month) + '-01').format('MMMM YYYY')} with these filters.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-gray-500">
                    {sheet.employees.length} employee(s). Use the print button in the preview toolbar to print.
                  </p>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={async () => {
                      // built only when clicked (a download link rebuilds the PDF on every render)
                      setDownloading(true);
                      try {
                        const blob = await pdf(pdfDocument).toBlob();
                        const url = URL.createObjectURL(blob);
                        const link = document.createElement('a');
                        link.href = url;
                        link.download = `Monthly Schedule - ${dayjs((applied?.month ?? month) + '-01').format(
                          'MMMM YYYY'
                        )}${
                          applied?.period === 'first' ? ' (1-15)' : applied?.period === 'second' ? ' (16-end)' : ''
                        }.pdf`;
                        link.click();
                        URL.revokeObjectURL(url);
                      } finally {
                        setDownloading(false);
                      }
                    }}
                    className="px-3 py-1.5 text-sm text-white bg-emerald-600 rounded hover:bg-emerald-700 disabled:bg-gray-300"
                  >
                    {downloading ? 'Preparing...' : 'Download PDF'}
                  </button>
                </div>
                <PDFViewer width="100%" height={720} showToolbar>
                  {pdfDocument}
                </PDFViewer>
              </>
            )
          ) : null}
        </div>
      </Modal.Body>
    </Modal>
  );
};

export default PrintScheduleSheetModal;
