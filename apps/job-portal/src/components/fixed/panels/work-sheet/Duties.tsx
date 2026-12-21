import { Duty, useWorkExpSheetStore } from '../../../../store/work-experience-sheet.store';
import { BulletListInput } from './BulletListInput';

/** Summary of Actual Duties: one text box, one duty per line */
export const Duties = () => {
  const selectedWorkExperience = useWorkExpSheetStore((state) => state.selectedWorkExperience);
  const setSelectedWorkExperience = useWorkExpSheetStore((state) => state.setSelectedWorkExperience);
  const setDuties = useWorkExpSheetStore((state) => state.setDuties);

  const items = (selectedWorkExperience.duties ?? []).map((d) => d.duty);

  return (
    <BulletListInput
      label="Summary of Actual Duties"
      placeholder={'e.g.\nPrepares the monthly payroll\nReviews leave applications'}
      items={items}
      experienceKey={`${selectedWorkExperience._id ?? ''}|${selectedWorkExperience.positionTitle ?? ''}|${
        selectedWorkExperience.from ?? ''
      }`}
      readOnly={!!selectedWorkExperience.isSelected}
      onChange={(lines) => {
        const duties = lines.map((duty) => ({ duty } as Duty)); // no _id: the API creates it
        setDuties(duties);
        setSelectedWorkExperience({ ...useWorkExpSheetStore.getState().selectedWorkExperience, duties });
      }}
    />
  );
};
