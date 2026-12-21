import { Accomplishment, useWorkExpSheetStore } from '../../../../store/work-experience-sheet.store';
import { BulletListInput } from './BulletListInput';

/** List of Accomplishments and Contributions: one text box, one accomplishment per line */
export const Accomplishments = () => {
  const selectedWorkExperience = useWorkExpSheetStore((state) => state.selectedWorkExperience);
  const setSelectedWorkExperience = useWorkExpSheetStore((state) => state.setSelectedWorkExperience);
  const setAccomplishments = useWorkExpSheetStore((state) => state.setAccomplishments);

  const items = (selectedWorkExperience.accomplishments ?? []).map((a) => a.accomplishment);

  return (
    <BulletListInput
      label="List of Accomplishments and Contributions (If any)"
      placeholder={'e.g.\nImproved the recruitment and selection process\nDrafted HR policies and guidelines'}
      items={items}
      experienceKey={`${selectedWorkExperience._id ?? ''}|${selectedWorkExperience.positionTitle ?? ''}|${
        selectedWorkExperience.from ?? ''
      }`}
      readOnly={!!selectedWorkExperience.isSelected}
      onChange={(lines) => {
        const accomplishments = lines.map((accomplishment) => ({ accomplishment } as Accomplishment)); // no _id: the API creates it
        setAccomplishments(accomplishments);
        setSelectedWorkExperience({ ...useWorkExpSheetStore.getState().selectedWorkExperience, accomplishments });
      }}
    />
  );
};
