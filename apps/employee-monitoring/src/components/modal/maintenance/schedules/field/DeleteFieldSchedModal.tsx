/* eslint-disable react/no-unescaped-entities */
import { AlertNotification, LoadingSpinner, Modal } from '@gscwd-apps/oneui';
import { useScheduleStore } from 'apps/employee-monitoring/src/store/schedule.store';
import { deleteEmpMonitoring } from 'apps/employee-monitoring/src/utils/helper/employee-monitoring-axios-helper';
import { Schedule } from 'libs/utils/src/lib/types/schedule.type';
import { isEmpty } from 'lodash';
import { FunctionComponent } from 'react';
import { SubmitHandler, useForm } from 'react-hook-form';

type DeleteModalProps = {
  modalState: boolean;
  setModalState: React.Dispatch<React.SetStateAction<boolean>>;
  closeModalAction: () => void;
  rowData: Schedule;
};

const DeleteFieldSchedModal: FunctionComponent<DeleteModalProps> = ({
  modalState,
  setModalState,
  closeModalAction,
  rowData,
}) => {
  const { handleSubmit } = useForm<Schedule>();

  const { IsLoading, DeleteSchedule, DeleteScheduleFail, DeleteScheduleSuccess } = useScheduleStore((state) => ({
    IsLoading: state.loading.loadingSchedule,
    DeleteResponse: state.schedule.deleteResponse,
    DeleteSchedule: state.deleteSchedule,
    DeleteScheduleSuccess: state.deleteScheduleSuccess,
    DeleteScheduleFail: state.deleteScheduleFail,
  }));

  const onSubmit: SubmitHandler<Schedule> = () => {
    if (!isEmpty(rowData.id)) {
      // set to true
      DeleteSchedule();

      handleDeleteResult(rowData.id);
    }
  };

  const handleDeleteResult = async (id: string) => {
    const { error, result } = await deleteEmpMonitoring(`/schedules/${id}`);

    if (error) {
      // request is done so set loading to false
      DeleteScheduleFail(result);
    } else if (error === false) {
      // request is done so set loading to false
      DeleteScheduleSuccess(result);

      // close modal
      closeModalAction();
    } else {
      // request is done so set loading to false
      DeleteScheduleFail('Something went wrong. Please try again later.');
    }
  };

  return (
    <>
      <Modal open={modalState} setOpen={setModalState} steady size="xs">
        <Modal.Body>
          <form onSubmit={handleSubmit(onSubmit)} id="deletefieldschedmodal">
            <div className="w-full">
              <div className="flex flex-col w-full gap-5">
                <span className="px-2 mt-5 text-xl font-medium text-center text-gray-600">Delete schedule</span>
                <span className="px-2 text-lg text-center text-gray-400">"{rowData.name}"</span>
                <span className="px-2 mt-2 text-sm text-center text-gray-500">
                  It stays on past DTRs and scheduling sheets and is hidden from the schedule lists. You can restore it
                  with &quot;Show deleted&quot;.
                </span>
              </div>
            </div>
          </form>
          {IsLoading ? (
            <div className="flex justify-center w-full">
              <AlertNotification
                logo={<LoadingSpinner size="xs" />}
                alertType="info"
                notifMessage="Submitting request"
                dismissible={false}
              />
            </div>
          ) : null}
        </Modal.Body>
        <Modal.Footer>
          <div className="flex flex-row-reverse justify-between w-full gap-2">
            <button
              type="button"
              onClick={closeModalAction}
              className="w-full text-black bg-white border border-gray-200 rounded disabled:cursor-not-allowed active:bg-gray-200 hover:bg-gray-100"
              disabled={IsLoading ? true : false}
            >
              <span className="font-normal text-md">No</span>
            </button>
            <button
              type="submit"
              form="deletefieldschedmodal"
              className="w-full text-white h-[3rem] bg-red-500 rounded disabled:cursor-not-allowed hover:bg-red-400 active:bg-red-300"
              disabled={IsLoading ? true : false}
            >
              <span className="font-normal text-md">Yes</span>
            </button>
          </div>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default DeleteFieldSchedModal;
