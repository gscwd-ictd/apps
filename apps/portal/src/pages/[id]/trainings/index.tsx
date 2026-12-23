/* eslint-disable @nx/enforce-module-boundaries */
import Head from 'next/head';
import { useRouter } from 'next/router';
import { GetServerSideProps, GetServerSidePropsContext, InferGetServerSidePropsType } from 'next/types';
import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import dayjs from 'dayjs';
import { LoadingSpinner } from '@gscwd-apps/oneui';
import { getUserDetails, withCookieSession } from '../../../utils/helpers/session';
import SideNav from '../../../components/fixed/nav/SideNav';
import { ContentBody } from '../../../components/modular/custom/containers/ContentBody';
import { ContentHeader } from '../../../components/modular/custom/containers/ContentHeader';
import { MainContainer } from '../../../components/modular/custom/containers/MainContainer';
import { fetchWithToken } from '../../../utils/hoc/fetcher';
import { UserRole } from '../../../utils/enums/userRoles';
import { EmployeeTrainingDetailsModal } from '../../../components/fixed/trainings/EmployeeTrainingDetailsModal';
import { EmployeeTraining, trainingStatusColor, trainingStatusLabel } from '../../../components/fixed/trainings/types';

const date = (value?: string | null) => (value ? dayjs(value).format('MMM DD, YYYY') : '-');

/** Employee Portal > Trainings: the trainings the employee accepted, with their own requirements */
export default function Trainings({ employeeDetails }: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const router = useRouter();
  const employeeId = employeeDetails.employmentDetails.userId;
  const [selected, setSelected] = useState<EmployeeTraining | null>(null);
  const [search, setSearch] = useState('');
  const [year, setYear] = useState<string>('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const { data, error, isLoading } = useSWR<Array<EmployeeTraining>>(
    employeeId ? `${process.env.NEXT_PUBLIC_LMS}/api/lms/v1/training/employees/${employeeId}/accepted` : null,
    fetchWithToken,
    { revalidateOnFocus: false }
  );

  // years that have trainings (newest first)
  const years = useMemo(
    () =>
      Array.from(new Set((data ?? []).map((t) => dayjs(t.trainingStart).format('YYYY')))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [data]
  );

  const filtered = useMemo(
    () =>
      (data ?? []).filter(
        (t) =>
          (year === 'all' || dayjs(t.trainingStart).format('YYYY') === year) &&
          (!search.trim() || t.courseTitle?.toLowerCase().includes(search.trim().toLowerCase()))
      ),
    [data, search, year]
  );

  // back to page 1 when the filters change
  useEffect(() => setPage(1), [search, year]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <Head>
        <title>Trainings</title>
      </Head>

      <SideNav employeeDetails={employeeDetails} />

      <MainContainer>
        <div className="w-full pl-4 pr-4 lg:pl-32 lg:pr-32">
          <ContentHeader
            title="Trainings"
            subtitle="Your accepted trainings and requirements"
            backUrl={`/${router.query.id}`}
          />
          <ContentBody>
            <div className="flex flex-col w-full gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <input
                  className="w-full px-3 py-2 text-sm border rounded-md sm:w-80 border-slate-300"
                  placeholder="Search training"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  Year
                  <select
                    className="px-3 py-2 text-sm bg-white border rounded-md border-slate-300 min-w-[7rem]"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  >
                    <option value="all">All years</option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {isLoading ? (
                <div className="flex justify-center py-10">
                  <LoadingSpinner size="lg" />
                </div>
              ) : error ? (
                <div className="p-4 text-sm text-red-600 rounded bg-red-50">Could not load your trainings.</div>
              ) : filtered.length === 0 ? (
                <div className="py-16 text-center text-gray-400">No accepted trainings yet.</div>
              ) : (
                <>
                  {/* desktop: table */}
                  <div className="hidden overflow-x-auto bg-white border rounded-lg md:block">
                    <table className="w-full text-sm">
                      <thead className="text-left bg-slate-50">
                        <tr className="text-gray-500">
                          <th className="px-4 py-3 font-medium">Training</th>
                          <th className="px-4 py-3 font-medium">Date</th>
                          <th className="px-4 py-3 font-medium">Batch</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 font-medium text-center">Requirements</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {rows.map((t) => {
                          const done = t.requirements.filter((r) => r.submitted).length;
                          const total = t.requirements.length;
                          return (
                            <tr
                              key={t.nomineeId}
                              className="cursor-pointer hover:bg-indigo-50/50"
                              onClick={() => setSelected(t)}
                            >
                              <td className="px-4 py-3">
                                <div className="font-medium text-gray-800">{t.courseTitle}</div>
                                <div className="text-xs text-gray-500">
                                  {t.source} · <span className="capitalize">{t.type}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                                {date(t.trainingStart)} - {date(t.trainingEnd)}
                              </td>
                              <td className="px-4 py-3 text-gray-700">
                                {t.batchNumber ? `Batch ${t.batchNumber}` : '-'}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                                    trainingStatusColor[t.trainingStatus] ?? 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {trainingStatusLabel[t.trainingStatus] ?? t.trainingStatus}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center">
                                {total ? (
                                  <span className={done === total ? 'text-green-700 font-medium' : 'text-gray-700'}>
                                    {done}/{total}
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* mobile: cards */}
                  <div className="flex flex-col gap-3 md:hidden">
                    {rows.map((t) => {
                      const done = t.requirements.filter((r) => r.submitted).length;
                      const total = t.requirements.length;
                      return (
                        <button
                          key={t.nomineeId}
                          type="button"
                          onClick={() => setSelected(t)}
                          className="flex flex-col gap-1 p-4 text-left bg-white border rounded-lg"
                        >
                          <span className="font-medium text-gray-800">{t.courseTitle}</span>
                          <span className="text-xs text-gray-500">
                            {date(t.trainingStart)} - {date(t.trainingEnd)}
                            {t.batchNumber ? ` · Batch ${t.batchNumber}` : ''}
                          </span>
                          <span className="flex items-center justify-between mt-1">
                            <span
                              className={`px-2 py-0.5 rounded text-xs font-medium ${
                                trainingStatusColor[t.trainingStatus] ?? 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {trainingStatusLabel[t.trainingStatus] ?? t.trainingStatus}
                            </span>
                            {total ? (
                              <span className="text-xs text-gray-600">
                                Requirements {done}/{total}
                              </span>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* pagination */}
                  <div className="flex flex-col items-center justify-between gap-2 mt-1 mb-10 text-sm text-gray-600 sm:flex-row">
                    <span>
                      Showing {(page - 1) * pageSize + 1}-{Math.min(page * pageSize, filtered.length)} of{' '}
                      {filtered.length}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                        className="px-3 py-1.5 border rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
                      >
                        Previous
                      </button>
                      {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setPage(n)}
                          className={`w-9 py-1.5 border rounded-md ${
                            n === page ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={page === pageCount}
                        onClick={() => setPage(page + 1)}
                        className="px-3 py-1.5 border rounded-md bg-white hover:bg-slate-50 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </ContentBody>
        </div>
      </MainContainer>

      <EmployeeTrainingDetailsModal training={selected} onClose={() => setSelected(null)} />
    </>
  );
}

export const getServerSideProps: GetServerSideProps = withCookieSession(async (context: GetServerSidePropsContext) => {
  const employeeDetails = getUserDetails();

  // same access as the Personal Data Sheet
  if (
    employeeDetails.employmentDetails.userRole === UserRole.JOB_ORDER ||
    employeeDetails.employmentDetails.userRole === UserRole.COS ||
    employeeDetails.employmentDetails.userRole === UserRole.COS_JO
  ) {
    return { redirect: { permanent: false, destination: `/${employeeDetails.user._id}` } };
  }
  return { props: { employeeDetails, userId: context.query.id } };
});
