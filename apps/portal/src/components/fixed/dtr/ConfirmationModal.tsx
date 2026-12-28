/* eslint-disable @nx/enforce-module-boundaries */
import { AlertNotification, Button, Modal } from '@gscwd-apps/oneui';
import UseWindowDimensions from 'libs/utils/src/lib/functions/WindowDimensions';
import { postPortal, putPortal } from 'apps/portal/src/utils/helpers/portal-axios-helper';
import { DtrCorrectionForm } from 'libs/utils/src/lib/types/dtr.type';
import { useDtrStore } from 'apps/portal/src/store/dtr.store';
import dayjs from 'dayjs';
import { checkTimeLogCorrection, formatWorked, TlcSchedule } from 'apps/portal/src/utils/helpers/time-log-correction';

type ConfirmationUpdateTimeLogModalProps = {
  modalState: boolean;
  setModalState: React.Dispatch<React.SetStateAction<boolean>>;
  closeModalAction: () => void;
  dataToSubmit: DtrCorrectionForm;
  /** set when the employee edits a correction that is still for approval */
  correctionId?: string;
  schedule?: TlcSchedule;
  title: string;
};

const time12 = (t?: string | null) => (t ? dayjs(`2000-01-01 ${t}`).format('hh:mm A') : '-');

export const ConfirmationUpdateTimeLogModal = ({
  modalState,
  setModalState,
  closeModalAction,
  dataToSubmit,
  correctionId,
  schedule,
  title,
}: ConfirmationUpdateTimeLogModalProps) => {
  const { updateEmployeeDtr, updateEmployeeDtrFail, updateEmployeeDtrSuccess, setDtrModalIsOpen } = useDtrStore(
    (state) => ({
      updateEmployeeDtr: state.updateEmployeeDtr,
      updateEmployeeDtrSuccess: state.updateEmployeeDtrSuccess,
      updateEmployeeDtrFail: state.updateEmployeeDtrFail,
      setDtrModalIsOpen: state.setDtrModalIsOpen,
    })
  );

  const check = checkTimeLogCorrection(dataToSubmit, schedule);

  const handleSubmit = () => {
    if (check.error) return;
    updateEmployeeDtr();
    handlePatchResult(dataToSubmit);
  };

  const handlePatchResult = async (data: DtrCorrectionForm) => {
    const { error, result } = correctionId
      ? await putPortal(`/v1/dtr-correction/${correctionId}`, data)
      : await postPortal('/v1/dtr-correction/', data);
    if (error) {
      updateEmployeeDtrFail(result);
    } else {
      updateEmployeeDtrSuccess(result);
      closeModalAction();
      setTimeout(() => {
        setDtrModalIsOpen(false);
      }, 200);
    }
  };

  const { windowWidth } = UseWindowDimensions();

  // logs after midnight (night shift) are on the next day
  const timeInMin = dataToSubmit.timeIn
    ? Number(dataToSubmit.timeIn.slice(0, 2)) * 60 + Number(dataToSubmit.timeIn.slice(3, 5))
    : null;
  const nextDay = (t?: string | null) =>
    !!t &&
    check.crossesMidnight &&
    timeInMin !== null &&
    Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) < timeInMin;
  const rows: [string, string | null][] = [
    ['Time In', dataToSubmit.timeIn],
    ['Lunch Out', dataToSubmit.lunchOut],
    ['Lunch In', dataToSubmit.lunchIn],
    ['Time Out', dataToSubmit.timeOut],
  ];

  return (
    <Modal size={`${windowWidth > 768 ? 'sm' : 'xl'}`} open={modalState} setOpen={setModalState}>
      <Modal.Header>
        <h3 className="font-semibold text-xl text-gray-700">
          <div className="px-5 flex justify-between">
            <span>{title}</span>
          </div>
        </h3>
      </Modal.Header>
      <Modal.Body>
        <div className="flex flex-col gap-3 px-4">
          <p className="text-sm text-gray-600">
            {dayjs(dataToSubmit.dtrDate).format('dddd, MMMM DD, YYYY')}
            {schedule?.timeIn && schedule?.timeOut
              ? ` | Schedule ${time12(schedule.timeIn)} - ${time12(schedule.timeOut)}`
              : ''}
          </p>
          <table className="w-full text-sm border">
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-b">
                  <td className="px-3 py-1.5 text-gray-500">{label}</td>
                  <td className="px-3 py-1.5 font-medium text-gray-800">
                    {time12(value)}
                    {nextDay(value) ? <span className="ml-2 text-xs text-indigo-600">(next day)</span> : null}
                  </td>
                </tr>
              ))}
              <tr className="bg-gray-50">
                <td className="px-3 py-2 font-semibold text-gray-700">Total hours worked</td>
                <td className={`px-3 py-2 font-semibold ${check.error ? 'text-red-600' : 'text-gray-800'}`}>
                  {formatWorked(check.workedMinutes)}
                </td>
              </tr>
            </tbody>
          </table>
          {check.error ? (
            <AlertNotification alertType="error" notifMessage={check.error} dismissible={false} />
          ) : (
            <p className="text-center text-gray-700">
              {correctionId
                ? 'Save the changes to your time log correction?'
                : 'Are these your actual time logs? Submit this request?'}
            </p>
          )}
        </div>
      </Modal.Body>
      <Modal.Footer>
        <div className="flex justify-end gap-2 px-4">
          <div className="min-w-[6rem] max-w-auto flex gap-2">
            <Button
              variant={'primary'}
              size={'md'}
              loading={false}
              disabled={!!check.error}
              onClick={() => handleSubmit()}
            >
              Yes
            </Button>
            <Button variant={'danger'} size={'md'} loading={false} onClick={closeModalAction}>
              No
            </Button>
          </div>
        </div>
      </Modal.Footer>
    </Modal>
  );
};
