import {
  SortingState,
  RowSelectionState,
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getGroupedRowModel,
  ColumnFiltersState,
  sortingFns,
  SortingFn,
  FilterFn,
  getFacetedRowModel,
  getFacetedUniqueValues,
  getFacetedMinMaxValues,
} from '@tanstack/react-table';
import { useState, useMemo } from 'react';
import { DataTableOptions } from '../types/data-table-options';
import { RankingInfo, rankItem, compareItems } from '@tanstack/match-sorter-utils';

declare module '@tanstack/table-core' {
  interface FilterFns {
    fuzzy: FilterFn<unknown>;
    arrIncludesSomeCstm: FilterFn<unknown>;
    smartText: FilterFn<unknown>;
  }

  interface FilterMeta {
    itemRank: RankingInfo;
  }
}

const fuzzyFilter: FilterFn<any> = (row, columnId, value, addMeta) => {
  // Rank the item
  const itemRank = rankItem(row.getValue(columnId), value);

  // Store the itemRank info
  addMeta({
    itemRank,
  });

  // Return if the item should be filtered in/out
  return itemRank.passed;
};

export const fuzzySort: SortingFn<unknown> = (rowA, rowB, columnId) => {
  let dir = 0;

  // Only sort by rank if the column has ranking information
  if (rowA.columnFiltersMeta[columnId]) {
    dir = compareItems(rowA.columnFiltersMeta[columnId]?.itemRank, rowB.columnFiltersMeta[columnId]?.itemRank);
  }

  // Provide an alphanumeric fallback for when the item ranks are equal
  return dir === 0 ? sortingFns.alphanumeric(rowA, rowB, columnId) : dir;
};

const arrIncludesSomeCstmFilter: FilterFn<any> = (row, columnId: string, filterValue: unknown[]) => {
  if (Array.isArray(row.getValue<unknown>)) {
    return filterValue.some((val) => row.getValue<unknown[]>(columnId)?.includes(val));
  }
  return filterValue.some((val) => val === row.getValue<unknown>(columnId));
};

/**
 * Default column filter: text contains (case-insensitive) on strings, numbers, dates and arrays (e.g. leave dates);
 * a [min, max] filter value keeps the number range filter.
 */
export const smartTextFilter: FilterFn<any> = (row, columnId, filterValue) => {
  const value = row.getValue<unknown>(columnId);
  if (Array.isArray(filterValue)) {
    const [min, max] = filterValue as [number | string | undefined, number | string | undefined];
    const n = Number(value);
    if (min !== undefined && min !== '' && n < Number(min)) return false;
    if (max !== undefined && max !== '' && n > Number(max)) return false;
    return true;
  }
  const search = String(filterValue ?? '')
    .trim()
    .toLowerCase();
  if (!search) return true;
  const text = Array.isArray(value) ? value.join(' ') : value === null || value === undefined ? '' : String(value);
  return text.toLowerCase().includes(search);
};
smartTextFilter.autoRemove = (val) => val === undefined || val === null || val === '';

export const useDataTable = <T>(options: DataTableOptions<T>) => {
  const { columns, data, enableRowSelection, columnVisibility } = options;

  const [sorting, setSorting] = useState<SortingState>([]);

  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  const [globalFilter, setGlobalFilter] = useState('');

  const tableColumns = useMemo(() => columns, [columns]);

  const tableData = useMemo(() => data, [data]);

  const table = useReactTable({
    autoResetPageIndex: false, // prevent page index from resetting to 0 when data changes
    data: tableData,
    columns: tableColumns,
    filterFns: {
      fuzzy: fuzzyFilter,
      arrIncludesSomeCstm: arrIncludesSomeCstmFilter,
      smartText: smartTextFilter,
    },
    defaultColumn: { filterFn: 'smartText' },
    initialState: {
      pagination: {
        pageSize: 15,
      },
    },
    state: {
      sorting,
      columnFilters,
      globalFilter,
      rowSelection,
      columnVisibility,
    },
    enableRowSelection: enableRowSelection,
    getCoreRowModel: getCoreRowModel(),
    onSortingChange: setSorting,
    onRowSelectionChange: setRowSelection,
    onColumnFiltersChange: setColumnFilters,
    onGlobalFilterChange: setGlobalFilter,
    globalFilterFn: fuzzyFilter,
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getFacetedRowModel: getFacetedRowModel(),
    getFacetedUniqueValues: getFacetedUniqueValues(),
    getFacetedMinMaxValues: getFacetedMinMaxValues(),
  });

  return { table };
};
