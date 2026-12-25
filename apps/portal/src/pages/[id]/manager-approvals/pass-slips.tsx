import Head from 'next/head';
import { isHrPassSlipApprover } from 'apps/portal/src/utils/hooks/useHrPassSlipApprover';
import { useEffect, useMemo } from 'react';
import SideNav from '../../../components/fixed/nav/SideNav';
import { ContentBody } from '../../../components/modular/custom/containers/ContentBody';
import { ContentHeader } from '../../../components/modular/custom/containers/ContentHeader';
import { MainContainer } from '../../../components/modular/custom/containers/MainContainer';
import { EmployeeProvider } from '../../../context/EmployeeContext';
import { employee } from '../../../utils/constants/data';
import { GetServerSideProps, GetServerSidePropsContext, InferGetServerSidePropsType } from 'next/types';
import { getUserDetails, withCookieSession } from '../../../utils/helpers/session';
import { useEmployeeStore } from '../../../store/employee.store';
import { LoadingSpinner, ToastNotification, fuzzySort } from '@gscwd-apps/oneui';
import React from 'react';
import { useApprovalStore } from '../../../store/approvals.store';
import useSWR from 'swr';
import { fetchWithToken } from '../../../utils/hoc/fetcher';
import { isEmpty } from 'lodash';
import { UserRole } from 'apps/portal/src/utils/enums/userRoles';
import dayjs from 'dayjs';
import { prioritizeApprovals } from '../../../utils/helpers/approvals-order';
import { useApprovalTabs } from '../../../components/fixed/manager-approvals/ApprovalTabs';
import { createColumnHelper } from '@tanstack/react-table';
import { DataTablePortal, useDataTable } from 'libs/oneui/src/components/Tables/DataTablePortal';
import { PassSlip } from 'libs/utils/src/lib/types/pass-slip.type';
import { PassSlipStatus } from 'libs/utils/src/lib/enums/pass-slip.enum';
import ApprovalsPendingPassSlipModal from 'apps/portal/src/components/fixed/manager-approvals/ApprovalsPendingPassSlipModal';
import ApprovalsCompletedPassSlipModal from 'apps/portal/src/components/fixed/manager-approvals/ApprovalsCompletedPassSlipModal';
import { useRouter } from 'next/router';
import UseRenderPassSlipStatus from 'apps/portal/src/utils/functions/RenderPassSlipStatus';
import { TextSize } from 'libs/utils/src/lib/enums/text-size.enum';
import { SalaryGradeConverter } from 'libs/utils/src/lib/functions/SalaryGradeConverter';
import { ApprovalType } from 'libs/utils/src/lib/enums/approval-type.enum';
import UseRenderPassSlipIsMedical from 'apps/portal/src/utils/functions/RenderPassSlipIsMedical';

export default function PassSlipApprovals({ employeeDetails }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const {
    pendingPassSlipModalIsOpen,
    approvedPassSlipModalIsOpen,
    disapprovedPassSlipModalIsOpen,
    cancelledPassSlipModalIsOpen,
    disputedPassSlipModalIsOpen,
    patchResponsePassSlip,
    errorPassSlip,
    errorPassSlipResponse,
    passSlipApplications,

    setPendingPassSlipModalIsOpen,
    setApprovedPassSlipModalIsOpen,
    setDisapprovedPassSlipModalIsOpen,
    setCancelledPassSlipModalIsOpen,
    setDisputedPassSlipModalIsOpen,

    getPassSlipApplicationsList,
    getPassSlipApplicationsListSuccess,
    getPassSlipApplicationsListFail,

    setPassSlipIndividualDetail,

    emptyResponseAndError,
  } = useApprovalStore((state) => ({
    tab: state.tab,
    pendingPassSlipModalIsOpen: state.pendingPassSlipModalIsOpen,
    approvedPassSlipModalIsOpen: state.approvedPassSlipModalIsOpen,
    disapprovedPassSlipModalIsOpen: state.disapprovedPassSlipModalIsOpen,
    cancelledPassSlipModalIsOpen: state.cancelledPassSlipModalIsOpen,
    disputedPassSlipModalIsOpen: state.disputedPassSlipModalIsOpen,
    patchResponsePassSlip: state.response.patchResponsePassSlip,
    errorPassSlip: state.error.errorPassSlips,
    errorPassSlipResponse: state.error.errorPassSlipResponse,
    passSlipApplications: state.passSlipApplications,

    setPendingPassSlipModalIsOpen: state.setPendingPassSlipModalIsOpen,
    setApprovedPassSlipModalIsOpen: state.setApprovedPassSlipModalIsOpen,
    setDisapprovedPassSlipModalIsOpen: state.setDisapprovedPassSlipModalIsOpen,
    setCancelledPassSlipModalIsOpen: state.setCancelledPassSlipModalIsOpen,
    setDisputedPassSlipModalIsOpen: state.setDisputedPassSlipModalIsOpen,
    getPassSlipApplicationsList: state.getPassSlipApplicationsList,
    getPassSlipApplicationsListSuccess: state.getPassSlipApplicationsListSuccess,
    getPassSlipApplicationsListFail: state.getPassSlipApplicationsListFail,
    emptyResponseAndError: state.emptyResponseAndError,

    setPassSlipIndividualDetail: state.setPassSlipIndividualDetail,
  }));

  const router = useRouter();

  // set state for employee store
  const setEmployeeDetails = useEmployeeStore((state) => state.setEmployeeDetails);

  // set the employee details on page load
  useEffect(() => {
    setEmployeeDetails(employeeDetails);
  }, [employeeDetails, setEmployeeDetails]);

  // cancel action for Pending Pass Slip Application Modal
  const closePendingPassSlipModal = async () => {
    setPendingPassSlipModalIsOpen(false);
  };

  // cancel action for Approved Pass Slip Application Modal
  const closeApprovedPassSlipModal = async () => {
    setApprovedPassSlipModalIsOpen(false);
  };

  // cancel action for Dispproved Pass Slip Application Modal
  const closeDisapprovedPassSlipModal = async () => {
    setDisapprovedPassSlipModalIsOpen(false);
  };

  // cancel action for Cancelled Pass Slip Application Modal
  const closeCancelledPassSlipModal = async () => {
    setCancelledPassSlipModalIsOpen(false);
  };

  // cancel action for Dispute Pass Slip Application Modal
  const closeDisputedPassSlipModal = async () => {
    setDisputedPassSlipModalIsOpen(false);
  };

  const passSlipUrl = `${process.env.NEXT_PUBLIC_EMPLOYEE_MONITORING_URL}/v1/pass-slip/supervisor/${employeeDetails.employmentDetails.userId}`;
  // use useSWR, provide the URL and fetchWithSession function as a parameter

  const {
    data: swrPassSlips,
    isLoading: swrPassSlipIsLoading,
    error: swrPassSlipError,
    mutate: mutatePassSlips,
  } = useSWR(employeeDetails.employmentDetails.userId ? passSlipUrl : null, fetchWithToken, {});

  // Initial zustand state update
  useEffect(() => {
    if (swrPassSlipIsLoading) {
      getPassSlipApplicationsList(swrPassSlipIsLoading);
    }
  }, [swrPassSlipIsLoading]);

  // Upon success/fail of swr request, zustand state will be updated
  useEffect(() => {
    if (!isEmpty(swrPassSlips)) {
      getPassSlipApplicationsListSuccess(swrPassSlipIsLoading, swrPassSlips);
    }

    if (!isEmpty(swrPassSlipError)) {
      getPassSlipApplicationsListFail(swrPassSlipIsLoading, swrPassSlipError.message);
    }
  }, [swrPassSlips, swrPassSlipError]);

  useEffect(() => {
    if (!isEmpty(patchResponsePassSlip)) {
      mutatePassSlips();
      setTimeout(() => {
        emptyResponseAndError();
      }, 5000);
    }
  }, [patchResponsePassSlip]);

  // Render row actions in the table component
  const renderRowActions = (rowData: PassSlip) => {
    setPassSlipIndividualDetail(rowData);
    if (rowData.status == PassSlipStatus.APPROVED) {
      if (!approvedPassSlipModalIsOpen) {
        setApprovedPassSlipModalIsOpen(true);
      }
    } else if (rowData.status == PassSlipStatus.FOR_SUPERVISOR_APPROVAL) {
      // PENDING APPROVAL
      if (!pendingPassSlipModalIsOpen) {
        setPendingPassSlipModalIsOpen(true);
      }
    } else if (rowData.status == PassSlipStatus.DISAPPROVED) {
      // DISAPPROVED
      if (!disapprovedPassSlipModalIsOpen) {
        setDisapprovedPassSlipModalIsOpen(true);
      }
    } else if (rowData.status == PassSlipStatus.CANCELLED) {
      // CANCELLED
      if (!cancelledPassSlipModalIsOpen) {
        setCancelledPassSlipModalIsOpen(true);
      }
    } else if (rowData.status == PassSlipStatus.FOR_DISPUTE) {
      // DISPUTE
      if (!disputedPassSlipModalIsOpen) {
        setDisputedPassSlipModalIsOpen(true);
      }
    } else if (rowData.status == PassSlipStatus.AWAITING_MEDICAL_CERTIFICATE) {
      // AWAITING MEDICAL CERT - CONSIDERED APPROVED
      if (!approvedPassSlipModalIsOpen) {
        setApprovedPassSlipModalIsOpen(true);
      }
    } else {
      if (!approvedPassSlipModalIsOpen) {
        setApprovedPassSlipModalIsOpen(true);
      }
    }
  };

  // Define table columns
  const columnHelper = createColumnHelper<PassSlip>();
  const columns = [
    columnHelper.accessor('id', {
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('dateOfApplication', {
      header: 'Date of Filing',
      // filterFn: 'equalsString',
      cell: (info) => dayjs(info.getValue()).format('MMMM DD, YYYY'),
    }),
    columnHelper.accessor('employeeName', {
      header: 'Employee Name',
      filterFn: 'fuzzy',
      sortingFn: fuzzySort,
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('natureOfBusiness', {
      header: 'Nature of Business',
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('estimateHours', {
      header: 'Hours',
      enableColumnFilter: false,
      cell: (info) => info.getValue(),
    }),
    columnHelper.accessor('isMedical', {
      header: 'Is Medical',
      enableColumnFilter: false,
      cell: (info) => UseRenderPassSlipIsMedical(info.getValue(), TextSize.TEXT_SM),
    }),
    columnHelper.accessor('status', {
      header: 'Status',
      cell: (info) => UseRenderPassSlipStatus(info.getValue(), TextSize.TEXT_SM),
    }),
  ];

  // for supervisor approval / for dispute first (the manager has to act), then the rest; newest filing first; last 120 days
  const needsAction = (p: PassSlip) =>
    p.status === PassSlipStatus.FOR_SUPERVISOR_APPROVAL || p.status === PassSlipStatus.FOR_DISPUTE;
  const passSlipRows = useMemo(
    () => prioritizeApprovals(passSlipApplications as Array<PassSlip>, (p) => p.dateOfApplication, needsAction),
    [passSlipApplications]
  );
  // "To act on (n)" / "All"
  const { rows: tabRows, tabs: approvalTabs } = useApprovalTabs(passSlipRows, needsAction);

  // React Table initialization
  const { table } = useDataTable(
    {
      columns: columns,
      data: tabRows,
      columnVisibility: { id: false, employeeId: false },
    },
    ApprovalType.PASSSLIP
  );

  return (
    <>
      {/* Pass Slip Approval Patch Success */}
      {!isEmpty(patchResponsePassSlip) ? (
        <ToastNotification toastType="success" notifMessage={`Pass Slip Application action submitted.`} />
      ) : null}
      {/* Pass Slip Patch Failed Error */}
      {!isEmpty(errorPassSlipResponse) ? (
        <ToastNotification toastType="error" notifMessage={`Pass Slip Application action failed.`} />
      ) : null}
      {/* Pass Slip List Load Failed Error */}
      {!isEmpty(errorPassSlip) ? (
        <ToastNotification toastType="error" notifMessage={`${errorPassSlip}: Failed to load Pass Slips.`} />
      ) : null}

      <EmployeeProvider employeeData={employee}>
        <Head>
          <title>Pass Slip Approvals</title>
        </Head>

        <SideNav employeeDetails={employeeDetails} />

        {/* Pending Pass Slip For Approval Modal */}
        <ApprovalsPendingPassSlipModal
          modalState={pendingPassSlipModalIsOpen}
          setModalState={setPendingPassSlipModalIsOpen}
          closeModalAction={closePendingPassSlipModal}
        />

        {/* Pass Slip Approved/Disapproved/Cancelled Modal */}
        <ApprovalsCompletedPassSlipModal
          modalState={approvedPassSlipModalIsOpen}
          setModalState={setApprovedPassSlipModalIsOpen}
          closeModalAction={closeApprovedPassSlipModal}
        />

        {/* Disapproved Pass Slips */}
        <ApprovalsCompletedPassSlipModal
          modalState={disapprovedPassSlipModalIsOpen}
          setModalState={setDisapprovedPassSlipModalIsOpen}
          closeModalAction={closeDisapprovedPassSlipModal}
        />

        {/* Cancelled Pass Slips */}
        <ApprovalsCompletedPassSlipModal
          modalState={cancelledPassSlipModalIsOpen}
          setModalState={setCancelledPassSlipModalIsOpen}
          closeModalAction={closeCancelledPassSlipModal}
        />

        {/* Disputed Pass Slip For Approval Modal */}
        <ApprovalsPendingPassSlipModal
          modalState={disputedPassSlipModalIsOpen}
          setModalState={setDisputedPassSlipModalIsOpen}
          closeModalAction={closeDisputedPassSlipModal}
        />

        <MainContainer>
          <div className="w-full h-full pl-4 pr-4 lg:pl-32 lg:pr-32">
            <ContentHeader
              title="Employee Pass Slip Approvals"
              subtitle="Approve or Disapprove Employee Pass Slips"
              backUrl={`/${router.query.id}/manager-approvals`}
            ></ContentHeader>

            {swrPassSlipIsLoading ? (
              <div className="w-full h-96 static flex flex-col justify-center items-center place-items-center">
                <LoadingSpinner size={'lg'} />
              </div>
            ) : (
              <ContentBody>
                <div>
                  {approvalTabs}
                  <DataTablePortal
                    mobileCards
                    onRowClick={(row) => renderRowActions(row.original as PassSlip)}
                    textSize={'text-lg'}
                    model={table}
                    showGlobalFilter={true}
                    showColumnFilter={true}
                    paginate={true}
                  />
                </div>
              </ContentBody>
            )}
          </div>
        </MainContainer>
      </EmployeeProvider>
    </>
  );
}

export const getServerSideProps: GetServerSideProps = withCookieSession(async (context: GetServerSidePropsContext) => {
  const employeeDetails = getUserDetails();

  // HR Pass Slip Approver (EMS Settings > HR Pass Slip Approvers)
  const hrPassSlipApprover = await isHrPassSlipApprover(employeeDetails.employmentDetails.userId);

  //convert salary grade to number
  const finalSalaryGrade = SalaryGradeConverter(employeeDetails.employmentDetails.salaryGrade);

  // check if user role is rank_and_file or job order, or not Officer of the Day or not SG16 and up = kick out
  if (
    (employeeDetails.employmentDetails.userRole === UserRole.RANK_AND_FILE ||
      employeeDetails.employmentDetails.userRole === UserRole.JOB_ORDER ||
      employeeDetails.employmentDetails.userRole === UserRole.COS ||
      employeeDetails.employmentDetails.userRole === UserRole.COS_JO) &&
    employeeDetails.employmentDetails.officerOfTheDay.length <= 0 &&
    finalSalaryGrade < 16 &&
    !hrPassSlipApprover // HR Pass Slip Approver (EMS Settings)
  ) {
    // if true, the employee is not allowed to access this page
    return {
      redirect: {
        permanent: false,
        destination: `/${employeeDetails.user._id}`,
      },
    };
  } else {
    return { props: { employeeDetails } };
  }
});
