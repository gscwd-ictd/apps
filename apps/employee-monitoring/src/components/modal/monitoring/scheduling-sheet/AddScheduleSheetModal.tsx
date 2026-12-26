import { AlertNotification, LoadingSpinner, Modal } from '@gscwd-apps/oneui';
import { Dispatch, FunctionComponent, SetStateAction, useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import useSWR from 'swr';
import dayjs from 'dayjs';
import fetcherEMS from 'apps/employee-monitoring/src/utils/fetcher/FetcherEMS';
import { actualYearMaxDate } from 'apps/employee-monitoring/src/utils/functions/ActualYearRange';
import {
  deleteEmpMonitoring,
  postEmpMonitoring,
} from 'apps/employee-monitoring/src/utils/helper/employee-monitoring-axios-helper';
import { useScheduleSheetStore } from 'apps/employee-monitoring/src/store/schedule-sheet.store';

export type ScheduleSheetBase = 'Office' | 'Field' | 'Pumping Station';

type AddScheduleSheetModalProps = {
  scheduleBase: ScheduleSheetBase;
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

type ScheduleOption = { id: string; name: string; timeIn: string; timeOut: string; shift?: string };
type GroupOption = { id: string; name: string; description?: string };
type EmployeeOption = {
  label: string;
  value: { employeeId: string; companyId: string; positionTitle: string; assignment: string };
};
type SheetEmployee = {
  employeeId: string;
  companyId: string;
  fullName: string;
  positionTitle: string;
  assignment?: string;
  restDays: number[];
  /** permanent / casual member of the custom group (job order / COS are added to this sheet only) */
  isGroupMember: boolean;
};

// Sunday = 0 ... Saturday = 6 (same numbers as the rest days saved by the API)
const WEEK = [
  { value: 0, short: 'Sun' },
  { value: 1, short: 'Mon' },
  { value: 2, short: 'Tue' },
  { value: 3, short: 'Wed' },
  { value: 4, short: 'Thu' },
  { value: 5, short: 'Fri' },
  { value: 6, short: 'Sat' },
];
const DEFAULT_REST_DAYS = [0, 6];

const formatTime = (time?: string) => (time ? dayjs('2000-01-01 ' + time).format('hh:mm A') : '--:--');

const StepTitle = ({ no, title, done }: { no: number; title: string; done: boolean }) => (
  <div className="flex items-center gap-2 mb-3">
    <span
      className={`flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full ${
        done ? 'bg-green-500 text-white' : 'bg-slate-700 text-white'
      }`}
    >
      {done ? <i className="bx bx-check" /> : no}
    </span>
    <span className="text-sm font-semibold text-gray-700">{title}</span>
  </div>
);

const RestDayChips = ({
  value,
  onChange,
  size = 'sm',
}: {
  value: number[];
  onChange: (days: number[]) => void;
  size?: 'sm' | 'xs';
}) => (
  <div className="flex flex-wrap gap-1">
    {WEEK.map((d) => {
      const active = value.includes(d.value);
      return (
        <button
          key={d.value}
          type="button"
          title={active ? `${d.short}: rest day` : `${d.short}: work day`}
          onClick={() =>
            onChange(active ? value.filter((v) => v !== d.value) : [...value, d.value].sort((a, b) => a - b))
          }
          className={`rounded border font-medium ${size === 'xs' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs'} ${
            active
              ? 'bg-blue-500 border-blue-500 text-white hover:bg-blue-600'
              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-100'
          }`}
        >
          {d.short}
        </button>
      );
    })}
  </div>
);

const AddScheduleSheetModal: FunctionComponent<AddScheduleSheetModalProps> = ({
  scheduleBase,
  modalState,
  setModalState,
  closeModalAction,
}) => {
  const { postScheduleSheet, postScheduleSheetSuccess, postScheduleSheetFail } = useScheduleSheetStore((state) => ({
    postScheduleSheet: state.postScheduleSheet,
    postScheduleSheetSuccess: state.postScheduleSheetSuccess,
    postScheduleSheetFail: state.postScheduleSheetFail,
  }));

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [schedule, setSchedule] = useState<ScheduleOption | null>(null);
  const [group, setGroup] = useState<GroupOption | null>(null);
  const [employees, setEmployees] = useState<SheetEmployee[]>([]);
  const [bulkRestDays, setBulkRestDays] = useState<number[]>(DEFAULT_REST_DAYS);
  const [toAddMembers, setToAddMembers] = useState<EmployeeOption[]>([]);
  const [toAddJobOrders, setToAddJobOrders] = useState<EmployeeOption[]>([]);
  const [confirmRemoveId, setConfirmRemoveId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [search, setSearch] = useState('');

  const minDate = dayjs().subtract(60, 'day').format('YYYY-MM-DD');

  // lists
  const { data: swrSchedules, isLoading: schedulesLoading } = useSWR(
    modalState ? `/schedules?base=${encodeURIComponent(scheduleBase)}` : null,
    fetcherEMS,
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const { data: swrGroups, isLoading: groupsLoading } = useSWR(modalState ? '/custom-groups' : null, fetcherEMS, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const {
    data: swrGroupDetails,
    isLoading: groupDetailsLoading,
    mutate: mutateGroupDetails,
  } = useSWR(modalState && group ? `/custom-groups/${group.id}` : null, fetcherEMS, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
  });
  const { data: swrRankFile, mutate: mutateRankFile } = useSWR(
    modalState && group ? `/custom-groups/${group.id}/unassigned/dropdown/rank-file` : null,
    fetcherEMS,
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );
  const { data: swrJobOrders } = useSWR(
    modalState && group ? `/custom-groups/${group.id}/unassigned/dropdown/job-order-cos` : null,
    fetcherEMS,
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const schedules: ScheduleOption[] = swrSchedules?.data ?? [];
  const groups: GroupOption[] = swrGroups?.data ?? [];
  const rankFileOptions: EmployeeOption[] = swrRankFile?.data ?? [];
  const jobOrderOptions: EmployeeOption[] = (swrJobOrders?.data ?? []).filter(
    (o: EmployeeOption) => !employees.some((e) => e.employeeId === o.value.employeeId)
  );

  // members of the selected group (separated employees are left out by the API)
  useEffect(() => {
    if (!swrGroupDetails?.data) return;
    const members = (swrGroupDetails.data.members ?? []) as Array<Omit<SheetEmployee, 'restDays' | 'isGroupMember'>>;
    setEmployees((current) => {
      const previous = new Map(current.map((e) => [e.employeeId, e]));
      const groupRows = members.map((m) => ({
        employeeId: m.employeeId,
        companyId: m.companyId,
        fullName: m.fullName,
        positionTitle: m.positionTitle,
        assignment: m.assignment,
        restDays: previous.get(m.employeeId)?.restDays ?? [...bulkRestDays],
        isGroupMember: true,
      }));
      // keep job order / COS added to this sheet
      const sheetOnly = current.filter((e) => !e.isGroupMember && !members.some((m) => m.employeeId === e.employeeId));
      return [...groupRows, ...sheetOnly];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swrGroupDetails]);

  const resetAll = () => {
    setDateFrom('');
    setDateTo('');
    setSchedule(null);
    setGroup(null);
    setEmployees([]);
    setBulkRestDays(DEFAULT_REST_DAYS);
    setToAddMembers([]);
    setToAddJobOrders([]);
    setConfirmRemoveId('');
    setMessage(null);
    setSearch('');
  };

  const onClose = () => {
    resetAll();
    closeModalAction();
  };

  // validation
  const dateError = useMemo(() => {
    if (!dateFrom || !dateTo) return '';
    if (dateFrom < minDate) return `Start date cannot be earlier than ${dayjs(minDate).format('MMM DD, YYYY')}.`;
    if (dateTo < dateFrom) return 'End date must be on or after the start date.';
    if (dateTo > actualYearMaxDate()) return 'End date is out of range.';
    return '';
  }, [dateFrom, dateTo, minDate]);
  const datesDone = !!dateFrom && !!dateTo && !dateError;
  const missingRestDays = employees.filter((e) => e.restDays.length === 0);
  const blockers = [
    !datesDone ? 'effectivity dates' : '',
    !schedule ? 'a schedule' : '',
    !group ? 'a group' : '',
    group && employees.length === 0 ? 'at least one employee' : '',
    missingRestDays.length > 0 ? `rest days for ${missingRestDays.length} employee(s)` : '',
  ].filter(Boolean);

  // actions
  const setRowRestDays = (employeeId: string, restDays: number[]) =>
    setEmployees((rows) => rows.map((r) => (r.employeeId === employeeId ? { ...r, restDays } : r)));

  const applyRestDaysToAll = () => setEmployees((rows) => rows.map((r) => ({ ...r, restDays: [...bulkRestDays] })));

  const addMembersToGroup = async () => {
    if (!group || toAddMembers.length === 0) return;
    setBusy(true);
    setMessage(null);
    const { error, result } = await postEmpMonitoring('/custom-groups/members', {
      customGroupId: group.id,
      employeeIds: toAddMembers.map((o) => o.value.employeeId),
    });
    setBusy(false);
    if (error) return setMessage({ type: 'error', text: String(result) });
    setEmployees((rows) => [
      ...rows,
      ...toAddMembers
        .filter((o) => !rows.some((r) => r.employeeId === o.value.employeeId))
        .map((o) => ({
          employeeId: o.value.employeeId,
          companyId: o.value.companyId,
          fullName: o.label,
          positionTitle: o.value.positionTitle,
          assignment: o.value.assignment,
          restDays: [...bulkRestDays],
          isGroupMember: true,
        })),
    ]);
    setMessage({ type: 'success', text: `${toAddMembers.length} employee(s) added to ${group.name}.` });
    setToAddMembers([]);
    mutateRankFile();
    mutateGroupDetails();
  };

  const addJobOrdersToSheet = () => {
    setEmployees((rows) => [
      ...rows,
      ...toAddJobOrders.map((o) => ({
        employeeId: o.value.employeeId,
        companyId: o.value.companyId,
        fullName: o.label,
        positionTitle: o.value.positionTitle,
        assignment: o.value.assignment,
        restDays: [...bulkRestDays],
        isGroupMember: false,
      })),
    ]);
    setToAddJobOrders([]);
  };

  const removeRow = async (row: SheetEmployee) => {
    if (!row.isGroupMember) {
      setEmployees((rows) => rows.filter((r) => r.employeeId !== row.employeeId));
      return;
    }
    if (confirmRemoveId !== row.employeeId) {
      setConfirmRemoveId(row.employeeId);
      return;
    }
    setBusy(true);
    setMessage(null);
    const { error, result } = await deleteEmpMonitoring('/custom-groups/members', {
      data: { customGroupId: group?.id, employeeIds: [row.employeeId] },
    });
    setBusy(false);
    setConfirmRemoveId('');
    if (error) return setMessage({ type: 'error', text: String(result) });
    setEmployees((rows) => rows.filter((r) => r.employeeId !== row.employeeId));
    setMessage({ type: 'success', text: `${row.fullName} was removed from ${group?.name}.` });
    mutateRankFile();
    mutateGroupDetails();
  };

  const onSubmit = async () => {
    if (blockers.length > 0 || !group || !schedule) return;
    setBusy(true);
    setMessage(null);
    postScheduleSheet();
    const { error, result } = await postEmpMonitoring('/employee-schedule/group', {
      scheduleId: schedule.id,
      customGroupId: group.id,
      dtrDates: { dateFrom, dateTo },
      employees: employees.map((e) => ({ employeeId: e.employeeId, restDays: e.restDays })),
    });
    setBusy(false);
    if (error) {
      postScheduleSheetFail(String(result));
      setMessage({ type: 'error', text: String(result) });
      return;
    }
    postScheduleSheetSuccess(result);
    onClose();
  };

  const visibleRows = employees.filter(
    (e) =>
      !search ||
      e.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (e.positionTitle ?? '').toLowerCase().includes(search.toLowerCase())
  );

  const selectStyles = { menuPortal: (base: object) => ({ ...base, zIndex: 9999 }) };
  const menuPortalTarget = typeof document !== 'undefined' ? document.body : undefined;

  return (
    <Modal open={modalState} setOpen={setModalState} size="xl" steady>
      <Modal.Header>
        <div className="px-2">
          <h1 className="text-xl font-medium">Add {scheduleBase} Scheduling Sheet</h1>
          <p className="text-xs text-gray-500">
            Pick the dates and a {scheduleBase.toLowerCase()} schedule, choose a group, then check each employee&apos;s
            rest days.
          </p>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div className="flex flex-col gap-4 px-2">
          {message ? (
            <AlertNotification
              alertType={message.type === 'error' ? 'error' : 'success'}
              notifMessage={message.text}
              dismissible
            />
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* 1. dates */}
            <section className="p-4 border rounded-lg">
              <StepTitle no={1} title="Effectivity Dates" done={datesDone} />
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col text-xs text-gray-600">
                  Start Date
                  <input
                    type="date"
                    className="mt-1 px-2 py-1.5 text-sm border border-gray-300 rounded"
                    min={minDate}
                    max={actualYearMaxDate()}
                    value={dateFrom}
                    onChange={(e) => {
                      setDateFrom(e.target.value);
                      if (!dateTo && e.target.value)
                        setDateTo(dayjs(e.target.value).endOf('month').format('YYYY-MM-DD'));
                    }}
                  />
                </label>
                <label className="flex flex-col text-xs text-gray-600">
                  End Date
                  <input
                    type="date"
                    className="mt-1 px-2 py-1.5 text-sm border border-gray-300 rounded"
                    min={dateFrom || minDate}
                    max={actualYearMaxDate()}
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </label>
              </div>
              {dateError ? <p className="mt-2 text-xs text-red-500">{dateError}</p> : null}
              {datesDone ? (
                <p className="mt-2 text-xs text-gray-500">{dayjs(dateTo).diff(dayjs(dateFrom), 'day') + 1} day(s)</p>
              ) : null}
            </section>

            {/* 2. schedule */}
            <section className="p-4 border rounded-lg">
              <StepTitle no={2} title={`${scheduleBase} Schedule`} done={!!schedule} />
              <Select
                inputId="ssSchedule"
                isLoading={schedulesLoading}
                options={schedules}
                value={schedule}
                getOptionValue={(o) => o.id}
                getOptionLabel={(o) => `${o.name} (${formatTime(o.timeIn)} - ${formatTime(o.timeOut)})`}
                onChange={(o) => setSchedule(o as ScheduleOption)}
                placeholder="Select a schedule..."
                menuPortalTarget={menuPortalTarget}
                styles={selectStyles}
              />
              {schedule ? (
                <div className="flex gap-4 mt-3 text-xs text-gray-600">
                  <span>
                    Time in: <b>{formatTime(schedule.timeIn)}</b>
                  </span>
                  <span>
                    Time out: <b>{formatTime(schedule.timeOut)}</b>
                  </span>
                  {schedule.shift ? <span className="capitalize">{schedule.shift} shift</span> : null}
                </div>
              ) : (
                <p className="mt-2 text-xs text-gray-400">Only {scheduleBase} schedules are listed.</p>
              )}
            </section>

            {/* 3. group */}
            <section className="p-4 border rounded-lg">
              <StepTitle no={3} title="Group" done={!!group && employees.length > 0} />
              <Select
                inputId="ssGroup"
                isLoading={groupsLoading}
                options={groups}
                value={group}
                getOptionValue={(o) => o.id}
                getOptionLabel={(o) => o.name}
                onChange={(o) => {
                  setEmployees([]);
                  setConfirmRemoveId('');
                  setGroup(o as GroupOption);
                }}
                placeholder="Select a group..."
                menuPortalTarget={menuPortalTarget}
                styles={selectStyles}
              />
              {group?.description ? <p className="mt-2 text-xs text-gray-500">{group.description}</p> : null}
            </section>
          </div>

          {/* 4. employees */}
          <section className="p-4 border rounded-lg">
            <StepTitle
              no={4}
              title="Employees and Rest Days"
              done={employees.length > 0 && missingRestDays.length === 0}
            />

            {!group ? (
              <p className="py-6 text-sm text-center text-gray-400">Select a group to list its employees.</p>
            ) : groupDetailsLoading ? (
              <LoadingSpinner size="lg" />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-600">Add permanent / casual employees to {group.name}</span>
                    <div className="flex gap-2">
                      <div className="flex-1 min-w-0">
                        <Select
                          inputId="ssAddMembers"
                          isMulti
                          options={rankFileOptions}
                          value={toAddMembers}
                          onChange={(o) => setToAddMembers([...(o as EmployeeOption[])])}
                          getOptionValue={(o) => o.value.employeeId}
                          placeholder="Search employee..."
                          menuPortalTarget={menuPortalTarget}
                          styles={selectStyles}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={busy || toAddMembers.length === 0}
                        onClick={addMembersToGroup}
                        className="px-3 text-xs text-white bg-blue-500 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                      >
                        Add to group
                      </button>
                    </div>
                    <span className="text-[11px] text-gray-400">Saved to the group right away.</span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-600">Add job order / contract of service (this sheet only)</span>
                    <div className="flex gap-2">
                      <div className="flex-1 min-w-0">
                        <Select
                          inputId="ssAddJo"
                          isMulti
                          options={jobOrderOptions}
                          value={toAddJobOrders}
                          onChange={(o) => setToAddJobOrders([...(o as EmployeeOption[])])}
                          getOptionValue={(o) => o.value.employeeId}
                          placeholder="Search employee..."
                          menuPortalTarget={menuPortalTarget}
                          styles={selectStyles}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={toAddJobOrders.length === 0}
                        onClick={addJobOrdersToSheet}
                        className="px-3 text-xs text-white bg-blue-500 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-600">Rest days for everyone</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <RestDayChips value={bulkRestDays} onChange={setBulkRestDays} />
                      <button
                        type="button"
                        disabled={employees.length === 0 || bulkRestDays.length === 0}
                        onClick={applyRestDaysToAll}
                        className="px-3 py-1 text-xs text-white rounded bg-slate-700 hover:bg-slate-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                      >
                        Apply to all
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-gray-600">
                    {employees.length} employee(s)
                    {missingRestDays.length > 0 ? (
                      <span className="ml-2 text-red-500">{missingRestDays.length} without rest days</span>
                    ) : null}
                  </span>
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name or position..."
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded sm:w-64"
                  />
                </div>

                <div className="overflow-x-auto border rounded max-h-[45vh] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-gray-50">
                      <tr className="text-xs text-left text-gray-600">
                        <th className="px-3 py-2">Employee</th>
                        <th className="hidden px-3 py-2 md:table-cell">Position</th>
                        <th className="px-3 py-2">Rest Days</th>
                        <th className="px-3 py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-6 text-center text-gray-400">
                            {employees.length === 0 ? 'This group has no active employees yet.' : 'No match.'}
                          </td>
                        </tr>
                      ) : (
                        visibleRows.map((row) => (
                          <tr
                            key={row.employeeId}
                            className={`border-t ${row.restDays.length === 0 ? 'bg-red-50' : 'hover:bg-gray-50'}`}
                          >
                            <td className="px-3 py-2">
                              <div className="font-medium text-gray-800">{row.fullName}</div>
                              <div className="text-[11px] text-gray-500 md:hidden">{row.positionTitle}</div>
                              {!row.isGroupMember ? (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">
                                  this sheet only
                                </span>
                              ) : null}
                            </td>
                            <td className="hidden px-3 py-2 text-gray-600 md:table-cell">{row.positionTitle}</td>
                            <td className="px-3 py-2">
                              <RestDayChips
                                size="xs"
                                value={row.restDays}
                                onChange={(days) => setRowRestDays(row.employeeId, days)}
                              />
                            </td>
                            <td className="px-3 py-2 text-right whitespace-nowrap">
                              {confirmRemoveId === row.employeeId ? (
                                <span className="inline-flex gap-1">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => removeRow(row)}
                                    className="px-2 py-1 text-xs text-white bg-red-500 rounded hover:bg-red-600"
                                  >
                                    Remove from group
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId('')}
                                    className="px-2 py-1 text-xs text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
                                  >
                                    Keep
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  title={row.isGroupMember ? `Remove from ${group.name}` : 'Remove from this sheet'}
                                  onClick={() => removeRow(row)}
                                  className="p-1.5 text-white bg-red-400 rounded hover:bg-red-500"
                                >
                                  <i className="bx bx-trash-alt" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      </Modal.Body>

      <Modal.Footer>
        <div className="flex flex-col items-end w-full gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-gray-500">
            {blockers.length > 0 ? `Still needed: ${blockers.join(', ')}.` : 'Ready to submit.'}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              className="px-3 py-2 text-sm text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="button"
              className="px-3 py-2 text-sm text-white bg-blue-500 rounded hover:bg-blue-400 disabled:bg-gray-400 disabled:cursor-not-allowed"
              disabled={busy || blockers.length > 0}
              onClick={onSubmit}
            >
              {busy ? 'Saving...' : 'Submit'}
            </button>
          </div>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default AddScheduleSheetModal;
