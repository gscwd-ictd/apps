import { Dispatch, FunctionComponent, SetStateAction } from 'react';
import AddScheduleSheetModal from '../AddScheduleSheetModal';

type AddStationSsModalProps = {
  modalState: boolean;
  setModalState: Dispatch<SetStateAction<boolean>>;
  closeModalAction: () => void;
};

const AddStationSsModal: FunctionComponent<AddStationSsModalProps> = (props) => (
  <AddScheduleSheetModal scheduleBase="Pumping Station" {...props} />
);

export default AddStationSsModal;
