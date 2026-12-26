import { Dispatch, FunctionComponent, SetStateAction } from 'react';
import AddScheduleSheetModal from '../AddScheduleSheetModal';

type AddOfficeSsModalProps = {
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

const AddOfficeSsModal: FunctionComponent<AddOfficeSsModalProps> = (props) => (
  <AddScheduleSheetModal scheduleBase="Office" {...props} />
);

export default AddOfficeSsModal;
