import { useEffect, useState } from 'react';
import { splitListItems } from '../../../work-experience-sheet/listItems';

type Props = {
  label: string;
  placeholder: string;
  /** the saved items of the selected work experience */
  items: string[];
  /** identifies the selected work experience (the text is reloaded when it changes) */
  experienceKey: string;
  readOnly?: boolean;
  /** cleaned items, one per non-empty line */
  onChange: (items: string[]) => void;
};

/**
 * One text box for the whole list: every line becomes a bullet in the Work Experience Sheet.
 * Bullets pasted from Word ("•", Symbol-font boxes, "-", "1.") and blank lines are removed.
 */
export const BulletListInput = ({ label, placeholder, items, experienceKey, readOnly, onChange }: Props) => {
  const [text, setText] = useState(items.join('\n'));

  // another work experience selected: show its list
  useEffect(() => {
    setText(items.join('\n'));
  }, [experienceKey]);

  const count = splitListItems(text).length;

  return (
    <div className="w-full">
      <div className="flex items-end justify-between w-full gap-2">
        <div className="font-medium text-gray-700">{label}</div>
        <div className="text-xs text-gray-500 whitespace-nowrap">
          {count} item{count === 1 ? '' : 's'}
        </div>
      </div>
      <textarea
        className="mt-2 h-[16rem] w-full rounded border border-slate-200 bg-slate-50 p-3 text-left text-sm leading-6 disabled:text-gray-500"
        placeholder={placeholder}
        value={text}
        disabled={readOnly}
        onChange={(e) => {
          setText(e.target.value);
          onChange(splitListItems(e.target.value));
        }}
        // tidy the text once the applicant leaves the box (bullets and blank lines removed)
        onBlur={() => setText(splitListItems(text).join('\n'))}
      />
      <div className="text-xs text-gray-500">
        One per line. Each line is shown as a bullet in the Work Experience Sheet.
      </div>
    </div>
  );
};

export default BulletListInput;
