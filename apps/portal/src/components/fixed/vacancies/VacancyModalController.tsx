import { VacancyJobInformation } from './VacancyJobInformation';
import { JobOpeningDetails } from '../../../../src/types/vacancies.type';
import { VacancyWorkExperience } from './VacancyWorkExperience';
import { WorkExperiencePds } from '../../../../src/types/workexp.type';
import { VacancyDocuments } from './VacancyDocuments';

type VacancyModalControllerProps = {
  page: number;
  dataJobOpening: JobOpeningDetails;
  workExperience: WorkExperiencePds;
  vppId?: string;
  employeeId?: string;
};

export const VacancyModalController = ({
  page,
  dataJobOpening,
  workExperience,
  vppId,
  employeeId,
}: VacancyModalControllerProps) => {
  return (
    <div className="w-full max-h-[90%]">
      <>
        {/* display vacant job information on modal */}
        {page === 1 && <VacancyJobInformation data={dataJobOpening} />}
        {/* display employee work experience module */}
        {page === 2 && <VacancyWorkExperience data={workExperience} />}
        {/* the same application documents as the Job Portal */}
        {page === 3 && vppId && employeeId ? <VacancyDocuments vppId={vppId} employeeId={employeeId} /> : null}
      </>
    </div>
  );
};
