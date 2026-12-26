import { Dispatch, FunctionComponent, SetStateAction } from 'react';
import AddScheduleSheetModal from '../AddScheduleSheetModal';

type AddFieldSsModalProps = {
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

const AddFieldSsModal: FunctionComponent<AddFieldSsModalProps> = (props) => (
  <AddScheduleSheetModal scheduleBase="Field" {...props} />
);

export default AddFieldSsModal;
