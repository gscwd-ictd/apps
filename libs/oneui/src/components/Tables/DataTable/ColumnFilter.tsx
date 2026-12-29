import { useMemo, useState } from 'react';
import { DebouncedInput } from './DebounceInput';
import { Column, Table } from '@tanstack/react-table';

export const ColumnFilter = ({
  column,
  model,
  placeholder,
}: {
  column: Column<any, unknown>;
  model: Table<any>;
  placeholder: unknown | undefined;
}) => {
  const firstValue = model.getPreFilteredRowModel().flatRows[0]?.getValue(column.id);

  const columnFilterValue = column.getFilterValue();

  // suggestions are built only while the input is focused and capped: a datalist with thousands of options
  // (e.g. one per leave application) froze typing after a while
  const [focused, setFocused] = useState(false);
  const facetedValues = column.getFacetedUniqueValues();
  const sortedUniqueValues = useMemo(() => {
    if (!focused || typeof firstValue === 'number') return [];
    const typed = String(columnFilterValue ?? '').toLowerCase();
    return Array.from(facetedValues.keys())
      .filter((v) => v !== null && v !== undefined && typeof v !== 'object')
      .map((v) => String(v))
      .filter((v) => !typed || v.toLowerCase().includes(typed))
      .sort()
      .slice(0, 50);
  }, [focused, facetedValues, columnFilterValue, firstValue]);

  return typeof firstValue === 'number' ? (
    <div>
      <div className="flex space-x-2">
        <DebouncedInput
          type="number"
          min={Number(column.getFacetedMinMaxValues()?.[0] ?? '')}
          max={Number(column.getFacetedMinMaxValues()?.[1] ?? '')}
          value={(columnFilterValue as [number, number])?.[0] ?? ''}
          onChange={(value) => column.setFilterValue((old: [number, number]) => [value, old?.[1]])}
          placeholder={`Min ${column.getFacetedMinMaxValues()?.[0] ? `(${column.getFacetedMinMaxValues()?.[0]})` : ''}`}
          className="w-24 border rounded shadow"
        />
        <DebouncedInput
          type="number"
          min={Number(column.getFacetedMinMaxValues()?.[0] ?? '')}
          max={Number(column.getFacetedMinMaxValues()?.[1] ?? '')}
          value={(columnFilterValue as [number, number])?.[1] ?? ''}
          onChange={(value) => column.setFilterValue((old: [number, number]) => [old?.[0], value])}
          placeholder={`Max ${column.getFacetedMinMaxValues()?.[1] ? `(${column.getFacetedMinMaxValues()?.[1]})` : ''}`}
          className="w-24 border rounded shadow"
        />
      </div>
      <div className="h-1" />
    </div>
  ) : (
    <>
      <datalist id={column.id + 'list'} className="capitalize">
        {sortedUniqueValues.map((value: string) => (
          <option value={value} key={value} />
        ))}
      </datalist>

      <DebouncedInput
        type="text"
        value={(columnFilterValue ?? '') as string}
        onChange={(value) => column.setFilterValue(value)}
        placeholder={`${placeholder}... (${facetedValues.size})`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="px-4 py-2 text-xs font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus-visible:outline-none w-60 column-filter-input"
        list={column.id + 'list'}
      />
      <div className="h-1" />
    </>
  );
};
