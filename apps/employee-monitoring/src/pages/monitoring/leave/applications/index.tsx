/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from 'react';
import fetcherEMS from 'apps/employee-monitoring/src/utils/fetcher/FetcherEMS';
import { isEmpty } from 'lodash';
import useSWR from 'swr';

import { useLeaveApplicationStore } from 'apps/employee-monitoring/src/store/leave-application.store';
import { EmployeeLeaveDetails, MonitoringLeave } from 'libs/utils/src/lib/types/leave-application.type';

import { createColumnHelper } from '@tanstack/react-table';
import { DataTable, useDataTable, fuzzySort, LoadingSpinner, ToastNotification, Button } from '@gscwd-apps/oneui';
import { Card } from 'apps/employee-monitoring/src/components/cards/Card';
import { BreadCrumbs } from 'apps/employee-monitoring/src/components/navigations/BreadCrumbs';
import ViewLeaveApplicationModal from 'apps/employee-monitoring/src/components/modal/monitoring/leave-applications/ViewLeaveApplicationModal';
import dayjs from 'dayjs';
import UseRenderLeaveStatus from 'apps/employee-monitoring/src/utils/functions/RenderLeaveStatus';
import UseRenderLeaveType from 'apps/employee-monitoring/src/utils/functions/RenderLeaveType';
import { LeaveStatus } from 'libs/utils/src/lib/enums/leave.enum';
import ViewLeavePdfModal from 'apps/employee-monitoring/src/components/modal/monitoring/leave-applications/ViewLeavePdfModal';

const Index = () => {
  // Current row data in the table that has been clicked
  const [currentRowData, setCurrentRowData] = useState<MonitoringLeave>({} as MonitoringLeave);

  // Zustand initialization
  const {
    LeaveApplication,
    LeaveApplications,
    IsLoading,
    ErrorLeaveApplications,
    ErrorPatchLeaveApplication,
    ErrorLeaveApplicationDetails,
    EmptyResponseAndErrors,
    setLeaveConfirmAction,
    GetLeaveApplications,
    GetLeaveApplicationsSuccess,
    GetLeaveApplicationsFail,
    setLeaveApplicationDetails,
  } = useLeaveApplicationStore((state) => ({
    LeaveApplication: state.leaveApplication.patchResponse,
    LeaveApplications: state.leaveApplications,
    IsLoading: state.loading.loadingLeaveApplications,
    ErrorLeaveApplications: state.error.errorLeaveApplications,
    ErrorLeaveApplicationDetails: state.error.errorLeaveApplicationDetails,
    ErrorPatchLeaveApplication: state.error.errorPatchLeaveApplication,
    setLeaveApplicationDetails: state.setLeaveApplicationDetails,
    GetLeaveApplications: state.getLeaveApplications,
    GetLeaveApplicationsSuccess: state.getLeaveApplicationsSuccess,
    GetLeaveApplicationsFail: state.getLeaveApplicationsFail,
    EmptyResponseAndErrors: state.emptyResponseAndErrors,
    setLeaveConfirmAction: state.setLeaveConfirmAction,
  }));

  // date of filing range; empty = last 60 days + leaves still waiting for an action
  const today = dayjs().format('YYYY-MM-DD');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedRange, setAppliedRange] = useState<{ from: string; to: string } | null>(null);
  const rangeError =
    dateFrom && dateTo && dateFrom > dateTo
      ? 'Date from must be on or before date to.'
      : dateFrom && dateTo && dayjs(dateTo).diff(dayjs(dateFrom), 'day') > 366
      ? 'Please select at most one year.'
      : '';

  // fetch data for list of leave applications
  const {
    data: swrLeaveApplication,
    error: swrError,
    isLoading: swrIsLoading,
    mutate: mutateLeaveApplications,
  } = useSWR(
    appliedRange ? `/leave/hrmo/range?date_from=${appliedRange.from}&date_to=${appliedRange.to}` : `/leave/hrmo/recent`,
    fetcherEMS,
    {
      shouldRetryOnError: true,
      revalidateOnFocus: false,
    }
  );

  // View modal function
  const [viewModalIsOpen, setViewModalIsOpen] = useState<boolean>(false);
  const openViewActionModal = (rowData: MonitoringLeave) => {
    setViewModalIsOpen(true);
    setCurrentRowData(rowData);
  };
  const closeViewActionModal = () => {
    setViewModalIsOpen(false);
    setCurrentRowData({} as MonitoringLeave);
  };

  // View PDF modal function
  const [viewPdfModalIsOpen, setViewPdfModalIsOpen] = useState<boolean>(false);
  const openViewPdfActionModal = (rowData: MonitoringLeave) => {
    setViewPdfModalIsOpen(true);
    setCurrentRowData(rowData);
  };
  const closeViewPdfActionModal = () => {
    setViewPdfModalIsOpen(false);
    setCurrentRowData({} as MonitoringLeave);
  };

  // Rendering of leave dates in row
  const renderRowLeaveDates = (leaveDates: Array<string>) => {
    if (leaveDates) {
      if (leaveDates.length > 4) {
        return (
          <span className="inline-flex items-center">
            <span className="inline-flex items-center bg-indigo-200 text-indigo-700 text-xs font-mono px-1 py-0.5 mx-1 rounded text-center">
              {leaveDates[0]}
            </span>
            to
            <span className="inline-flex items-center bg-indigo-200 text-indigo-700 text-xs font-mono px-1 py-0.5 ml-1 mt-1 rounded text-center">
              {leaveDates.slice(-1)}
            </span>
          </span>
        );
      } else {
        return leaveDates.map((leaveDate: string, index: number) => (
          <span
            className="inline-flex items-center bg-indigo-200 text-indigo-700 text-xs font-mono px-1 py-0.5 ml-1 mt-1 rounded text-center"
            key={index}
          >
            {leaveDate}
          </span>
        ));
      }
    }
  };

  // Render row actions in the table component
  const renderRowActions = (rowData: MonitoringLeave) => {
    return (
      <div className="flex justify-start text-center">
        <button
          type="button"
          className="text-white bg-blue-400 hover:bg-blue-500 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm p-2.5 text-center inline-flex items-center mr-2 "
          onClick={() => openViewActionModal(rowData)}
        >
          <i className="bx bx-show"></i>
        </button>

        {rowData.status === LeaveStatus.APPROVED ? (
          <button
            type="button"
            className="text-white bg-blue-400 hover:bg-blue-500 focus:outline-none focus:ring-blue-300 font-medium rounded-lg text-sm p-2.5 text-center inline-flex items-center mr-2 "
            onClick={() => openViewPdfActionModal(rowData)}
          >
            <i className="bx bx-printer"></i>
          </button>
        ) : null}
      </div>
    );
  };

  // Define table columns
  const columnHelper = createColumnHelper<MonitoringLeave>();
  const columns = [
    // leaveId
    columnHelper.accessor('id', {
      header: 'ID',
      enableColumnFilter: false,
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('referenceNo', {
      header: 'Ref No.',
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('dateOfFiling', {
      header: 'Date of Filing',
      filterFn: 'fuzzy',
      cell: (info) => dayjs(info.getValue()).format('MMMM DD, YYYY'),
    }),
    columnHelper.accessor('employee.employeeName', {
      header: 'Employee Name',
      filterFn: 'fuzzy',
      sortingFn: fuzzySort,
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('leaveName', {
      header: 'Leave Benefit',
      cell: (info) => UseRenderLeaveType(info.getValue()),
    }),
    columnHelper.accessor('leaveDates', {
      header: 'Leave Dates',
      filterFn: 'arrIncludes',
      enableSorting: false,
      enableGlobalFilter: false,
      cell: (info) => renderRowLeaveDates(info.getValue()),
    }),
    columnHelper.accessor('status', {
      header: 'Status',
      cell: (info) => UseRenderLeaveStatus(info.getValue()),
      filterFn: 'equals',
    }),
    columnHelper.accessor('isLateFiling', {
      header: 'Is Late Filling',
      filterFn: 'fuzzy',
      cell: (info) => info.getValue(),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Actions',
      enableColumnFilter: false,
      cell: (props) => (
        <div className="flex justify-start place-items-start">{renderRowActions(props.row.original)}</div>
      ),
    }),
  ];

  // React Table initialization
  const { table } = useDataTable({
    columns: columns,
    data: LeaveApplications,
    columnVisibility: { id: false, employeeId: false, isLateFiling: false },
  });

  // Initial zustand state update
  useEffect(() => {
    if (swrIsLoading) {
      GetLeaveApplications();
    }
  }, [swrIsLoading]);

  // Upon success/fail of swr request, zustand state will be updated
  useEffect(() => {
    if (!isEmpty(swrLeaveApplication)) {
      GetLeaveApplicationsSuccess(swrLeaveApplication.data);
    }

    if (!isEmpty(swrError)) {
      GetLeaveApplicationsFail(swrError.message);
    }
  }, [swrLeaveApplication, swrError]);

  // clear
  useEffect(() => {
    if (!isEmpty(LeaveApplication)) {
      setLeaveApplicationDetails({} as EmployeeLeaveDetails);
      setCurrentRowData({} as MonitoringLeave);
      setLeaveConfirmAction(null);
      closeViewActionModal();
      mutateLeaveApplications();
      setTimeout(() => {
        EmptyResponseAndErrors();
      }, 1500);
    }

    if (!isEmpty(ErrorPatchLeaveApplication)) {
      setLeaveConfirmAction(null);

      setTimeout(() => {
        EmptyResponseAndErrors();
      }, 1500);
    }
  }, [LeaveApplication]);

  return (
    <div>
      <BreadCrumbs title="Leave Applications" />

      {/* Notifications */}
      {!isEmpty(ErrorLeaveApplications) ? (
        <ToastNotification toastType="error" notifMessage={'Network Error: Failed to retrieve Leave Applications'} />
      ) : null}

      {!isEmpty(LeaveApplication) ? (
        <ToastNotification toastType="success" notifMessage="Updated Leave Application successfully" />
      ) : null}

      {!isEmpty(ErrorLeaveApplicationDetails) ? (
        <ToastNotification
          toastType="error"
          notifMessage="Cannot retrieve Leave Application details, please try again later!"
        />
      ) : null}

      {!isEmpty(ErrorPatchLeaveApplication) ? (
        <ToastNotification
          toastType="error"
          notifMessage="A problem has been encountered, please try in a few seconds!"
        />
      ) : null}

      <div className="sm:px-2 md:px-2 lg:px-5">
        <Card>
          {IsLoading ? (
            <LoadingSpinner size="lg" />
          ) : (
            <div className="flex flex-row flex-wrap justify-between">
              <form
                className="flex flex-col items-start order-2 w-full gap-1 mb-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (dateFrom && dateTo && !rangeError) setAppliedRange({ from: dateFrom, to: dateTo });
                }}
              >
                <span className="text-sm text-gray-700">Date of Filing:</span>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">
                    From
                    <input
                      type="date"
                      max={dateTo || today}
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="px-4 py-2 text-xs font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus-visible:outline-none w-44"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-medium text-gray-500">
                    To
                    <input
                      type="date"
                      min={dateFrom || undefined}
                      max={today}
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="px-4 py-2 text-xs font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus-visible:outline-none w-44"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!dateFrom || !dateTo || !!rangeError}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-500 rounded-md hover:bg-blue-600 disabled:bg-gray-300"
                  >
                    Search
                  </button>
                  {appliedRange ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDateFrom('');
                        setDateTo('');
                        setAppliedRange(null);
                      }}
                      className="px-4 py-2 text-xs font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                {rangeError ? <p className="text-xs text-red-500">{rangeError}</p> : null}
                <p className="text-xs text-gray-500">
                  {appliedRange
                    ? `Showing leaves filed from ${dayjs(appliedRange.from).format('MMM DD, YYYY')} to ${dayjs(
                        appliedRange.to
                      ).format('MMM DD, YYYY')}.`
                    : 'Showing leaves filed in the last 60 days and all still waiting for an action. Pick a date range for others.'}
                </p>
              </form>

              <DataTable model={table} showGlobalFilter={false} showColumnFilter={true} paginate={true} />
            </div>
          )}
        </Card>
      </div>

      {/* View modal */}
      <ViewLeaveApplicationModal
        modalState={viewModalIsOpen}
        setModalState={setViewModalIsOpen}
        closeModalAction={closeViewActionModal}
        rowData={currentRowData}
      />

      {/* View PDF modal */}
      <ViewLeavePdfModal
        modalState={viewPdfModalIsOpen}
        setModalState={setViewPdfModalIsOpen}
        closeModalAction={closeViewPdfActionModal}
        rowData={currentRowData}
      />
    </div>
  );
};

export default Index;
