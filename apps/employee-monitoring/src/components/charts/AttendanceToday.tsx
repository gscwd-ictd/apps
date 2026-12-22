/* eslint-disable @nx/enforce-module-boundaries */
import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { useMemo, useState } from 'react';
import useSWR from 'swr';
import dayjs from 'dayjs';
import fetcherEMS from '../../utils/fetcher/FetcherEMS';

ChartJS.register(ArcElement, Tooltip, Legend);

type AttendanceGroup = { key: string; label: string; count: number };
type AttendanceEmployee = { name: string; assignment: string; group: string; detail: string };
type AttendanceToday = {
  date: string;
  holiday: string | null;
  total: number;
  groups: AttendanceGroup[];
  employees: AttendanceEmployee[];
};

const COLORS: Record<string, string> = {
  onTime: '#22c55e',
  late: '#f59e0b',
  leave: '#3b82f6',
  travel: '#8b5cf6',
  ob: '#06b6d4',
  restDay: '#94a3b8',
  holiday: '#ec4899',
  noTimeIn: '#ef4444',
};

/** EMS dashboard: who is in, late, on leave, out on official business, or not yet in, for one day */
export const AttendanceTodayChart = () => {
  const [date, setDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [selected, setSelected] = useState<string>('onTime');

  const {
    data: response,
    error,
    isLoading,
  } = useSWR(`/stats/hrmo/attendance-today?date=${date}`, fetcherEMS, {
    refreshInterval: 5 * 60 * 1000,
    shouldRetryOnError: false,
  });

  // the EMS fetcher returns the axios response
  const data = response?.data as AttendanceToday | undefined;

  // "no time-in yet" is not shown: the employee may be on a night shift, have no schedule, or have a leave not yet approved
  const shownGroups = (data?.groups ?? []).filter((g) => g.key !== 'noTimeIn');
  const groups = shownGroups.filter((g) => g.count > 0);
  const accounted = shownGroups.reduce((sum, g) => sum + g.count, 0);
  const chartData = useMemo(
    () => ({
      labels: groups.map((g) => g.label),
      datasets: [
        {
          data: groups.map((g) => g.count),
          backgroundColor: groups.map((g) => COLORS[g.key] ?? '#cbd5e1'),
          borderWidth: 2,
        },
      ],
    }),
    [data]
  );

  const selectedGroup = data?.groups.find((g) => g.key === selected);
  const people = (data?.employees ?? []).filter((e) => e.group === selected);

  return (
    <div className="w-full p-5 bg-white border rounded-lg shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <div className="text-lg font-medium text-gray-700">Attendance</div>
          <div className="text-sm text-gray-500">
            {data ? `${accounted} of ${data.total} employees accounted for` : ' '}
            {data?.holiday ? ` · ${data.holiday}` : ''}
          </div>
        </div>
        <input
          type="date"
          value={date}
          max={dayjs().format('YYYY-MM-DD')}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="px-2 py-1 text-sm border rounded border-slate-300"
        />
      </div>

      {error ? (
        <div className="py-10 text-sm text-center text-red-600">Could not load the attendance.</div>
      ) : isLoading || !data ? (
        <div className="py-10 text-sm text-center text-gray-500">Loading attendance...</div>
      ) : (
        <div className="flex flex-col items-center gap-6 lg:flex-row">
          <div className="flex items-center justify-center w-full lg:w-[38%]">
            <div className="w-[230px] h-[230px]">
              <Doughnut
                data={chartData}
                options={{
                  maintainAspectRatio: false,
                  cutout: '62%',
                  plugins: { legend: { display: false } },
                  onClick: (_e, elements) => {
                    if (elements.length) setSelected(groups[elements[0].index].key);
                  },
                }}
              />
            </div>
          </div>

          <div className="flex flex-col flex-1 w-full gap-3">
            {/* groups: click to list the employees */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {shownGroups.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelected(g.key)}
                  className={`flex items-center gap-2 px-2 py-1.5 text-left rounded border text-sm ${
                    selected === g.key ? 'border-slate-500 bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-block w-3 h-3 rounded-full" style={{ background: COLORS[g.key] }} />
                  <span className="flex-1 text-gray-600">{g.label}</span>
                  <span className="font-semibold text-gray-800">{g.count}</span>
                </button>
              ))}
            </div>

            <div className="border rounded border-slate-200">
              <div className="px-3 py-2 text-sm font-medium text-gray-700 border-b bg-slate-50">
                {selectedGroup?.label} ({people.length})
              </div>
              <ul className="max-h-[11rem] overflow-y-auto divide-y text-sm">
                {people.length ? (
                  people.map((p) => (
                    <li key={p.name + p.assignment} className="flex justify-between gap-3 px-3 py-1.5">
                      <span className="text-gray-800">
                        {p.name}
                        <span className="block text-xs text-gray-500">{p.assignment}</span>
                      </span>
                      <span className="text-xs text-right text-gray-500 whitespace-nowrap">{p.detail}</span>
                    </li>
                  ))
                ) : (
                  <li className="px-3 py-3 text-gray-500">None.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceTodayChart;
