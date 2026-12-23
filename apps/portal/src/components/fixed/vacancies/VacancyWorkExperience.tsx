/* eslint-disable @nx/enforce-module-boundaries */
import 'react-toastify/dist/ReactToastify.css';
import { WorkExperiencePds } from '../../../../src/types/workexp.type';
import { NumericFormat } from 'react-number-format';
import { useEffect, useState } from 'react';
import { useWorkExpStore } from '../../../../src/store/workexperience.store';
import { splitListItems } from '../../../utils/helpers/list-items';

/** one text box for a list: every line is one item; pasted bullets and blank lines are removed when leaving the box */
const ListBox = ({
  label,
  hint,
  placeholder,
  required,
  initial,
  onChange,
}: {
  initial: string[];
  label: string;
  hint: string;
  placeholder: string;
  required?: boolean;
  onChange: (items: string[]) => void;
}) => {
  const [text, setText] = useState(initial.join('\n'));
  const count = splitListItems(text).length;
  return (
    <div className="flex flex-col w-full gap-1">
      <div className="flex items-end justify-between gap-2">
        <span className="font-semibold text-gray-700">
          {label}
          {required ? <span className="text-red-600"> *</span> : null}
        </span>
        <span className="text-xs text-gray-500 whitespace-nowrap">
          {count} item{count === 1 ? '' : 's'}
        </span>
      </div>
      <textarea
        className="w-full h-40 p-2 text-sm leading-6 bg-white border rounded-md resize-y border-slate-300"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(splitListItems(e.target.value));
        }}
        onBlur={() => setText(splitListItems(text).join('\n'))}
      />
      <span className="text-xs text-gray-500">{hint}</span>
    </div>
  );
};

/** Job application, step 2: the relevant work experiences (same as the Job Portal) */
export const VacancyWorkExperience = (props: { data: WorkExperiencePds }): JSX.Element => {
  const workExperienceArray = useWorkExpStore((state) => state.workExperience);
  // kept when going back from the Documents step
  const [selected, setSelected] = useState<string[]>(() => workExperienceArray.map((w) => w.basic.workExperienceId));
  const setWithRelevantExperience = useWorkExpStore((state) => state.setWithRelevantExperience);
  const addExperience = useWorkExpStore((state) => state.addWorkExperience);
  const removeExperience = useWorkExpStore((state) => state.removeWorkExperience);
  const inputSupervisor = useWorkExpStore((state) => state.inputSupervisor);
  const inputOffice = useWorkExpStore((state) => state.inputOffice);
  const setAccomplishments = useWorkExpStore((state) => state.setAccomplishments);
  const setDuties = useWorkExpStore((state) => state.setDuties);

  const toggle = (expId: string) => {
    if (selected.includes(expId)) {
      setSelected(selected.filter((id) => id !== expId));
      removeExperience(expId);
    } else {
      setSelected([...selected, expId]);
      addExperience({
        basic: { workExperienceId: expId, office: '', supervisor: '' },
        duties: [],
        accomplishments: [],
      });
    }
  };

  useEffect(() => {
    setWithRelevantExperience(workExperienceArray.length >= 1);
  }, [workExperienceArray, setWithRelevantExperience]);

  const entryOf = (expId: string) => workExperienceArray.find((w) => w.basic.workExperienceId === expId);
  const basicOf = (expId: string) => entryOf(expId)?.basic;

  if (!props.data || (props.data as unknown[]).length === 0)
    return (
      <div className="flex flex-col items-center justify-center w-full py-20 text-center text-gray-400">
        <span className="text-2xl">No work experience in your PDS</span>
        <span className="mt-2 text-sm">Add your work experience in your Personal Data Sheet first.</span>
      </div>
    );

  return (
    <div className="flex flex-col gap-3 px-1 sm:px-2">
      <div className="text-sm text-gray-600">
        Check the work experiences related to the position you are applying for, then fill in the details. Your Personal
        Data Sheet is used as it is; update it there if something changed.
      </div>

      {props.data.map((exp) => {
        const on = selected.includes(exp._id);
        return (
          <div
            key={exp._id}
            className={`rounded-xl border text-sm text-gray-800 ${
              on ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <label className="flex items-start gap-3 p-3 cursor-pointer sm:p-4">
              <input
                type="checkbox"
                className="w-5 h-5 mt-0.5 shrink-0"
                checked={on}
                onChange={() => toggle(exp._id)}
              />
              <span className="flex flex-col min-w-0">
                <span className="font-semibold break-words">{exp.positionTitle}</span>
                <span className="text-gray-600 break-words">{exp.companyName}</span>
                <span className="text-xs text-gray-500">
                  {exp.from} - {exp.to ? exp.to : 'PRESENT'}
                </span>
              </span>
            </label>

            {on ? (
              <div className="flex flex-col gap-4 px-3 pb-4 sm:px-4">
                <div className="grid grid-cols-1 text-xs text-gray-600 gap-x-6 gap-y-1 sm:grid-cols-2">
                  <span>
                    Monthly Salary:{' '}
                    <NumericFormat value={exp.monthlySalary} displayType="text" thousandSeparator prefix="₱" />
                  </span>
                  <span>Government Service: {exp.isGovernmentService ? 'Yes' : 'No'}</span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold text-gray-700">
                      Immediate Supervisor<span className="text-red-600"> *</span>
                    </span>
                    <input
                      className="w-full px-2 py-2 border rounded-md border-slate-300"
                      value={basicOf(exp._id)?.supervisor ?? ''}
                      onChange={(e) => inputSupervisor(e.target.value.trimStart(), exp._id)}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-semibold text-gray-700">
                      Name of Office / Unit<span className="text-red-600"> *</span>
                    </span>
                    <input
                      className="w-full px-2 py-2 border rounded-md border-slate-300"
                      value={basicOf(exp._id)?.office ?? ''}
                      onChange={(e) => inputOffice(e.target.value.trimStart(), exp._id)}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <ListBox
                    label="Accomplishments and Contributions (if any)"
                    hint="One per line. Each line is a bullet in the Work Experience Sheet."
                    placeholder={
                      'e.g.\nImproved the billing turnaround time\nTrained new staff on the collection system'
                    }
                    initial={(entryOf(exp._id)?.accomplishments ?? []).map((a) => a.accomplishment)}
                    onChange={(items) => setAccomplishments(exp._id, items)}
                  />
                  <ListBox
                    label="Summary of Actual Duties"
                    required
                    hint="One per line. Each line is a bullet in the Work Experience Sheet."
                    placeholder={'e.g.\nPrepares the monthly billing reports\nReviews customer account adjustments'}
                    initial={(entryOf(exp._id)?.duties ?? []).map((d) => d.duty)}
                    onChange={(items) => setDuties(exp._id, items)}
                  />
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};
