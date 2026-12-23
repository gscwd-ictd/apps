/* eslint-disable @nx/enforce-module-boundaries */
import { Modal } from '@gscwd-apps/oneui';
import { Storage } from 'appwrite';
import axios from 'axios';
import dayjs from 'dayjs';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HiCheckCircle, HiDocumentText, HiDownload, HiX, HiXCircle } from 'react-icons/hi';
import UseWindowDimensions from 'libs/utils/src/lib/functions/WindowDimensions';
import { useLnd } from '../../../utils/hooks/use-lnd';
import { TrainingDesignModal } from '../pdc-approvals/TrainingDesignModal';
import { EmployeeTraining, trainingStatusColor, trainingStatusLabel } from './types';

type Props = {
  training: EmployeeTraining | null;
  onClose: () => void;
};

type BucketFile = { id: string; name: string; href: string };

const dateRange = (from?: string | null, to?: string | null) =>
  from ? `${dayjs(from).format('MMM DD, YYYY hh:mmA')} - ${dayjs(to).format('MMM DD, YYYY hh:mmA')}` : '-';

const Row = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-1 py-2 sm:grid-cols-3">
    <span className="text-xs font-medium tracking-wide text-gray-500 uppercase">{label}</span>
    <span className="text-sm text-gray-800 sm:col-span-2">{value || '-'}</span>
  </div>
);

/**
 * Employee Portal > Trainings: details of an accepted training. Shows the course content, the training design
 * (internal: view / download, external: attached files) and the employee's own requirements; no manager
 * recommendation and no list of participants.
 */
export const EmployeeTrainingDetailsModal = ({ training, onClose }: Props) => {
  const { windowWidth } = UseWindowDimensions();
  const client = useLnd();
  const [designOpen, setDesignOpen] = useState(false);
  const [files, setFiles] = useState<Array<BucketFile> | null>(null);

  // external training: the training design files uploaded in L&D
  useEffect(() => {
    setFiles(null);
    if (!training || training.source !== 'External' || !client) return;
    let cancelled = false;
    (async () => {
      try {
        const storage = new Storage(client);
        const { data } = await axios.get(
          `${process.env.NEXT_PUBLIC_LND_FE_URL}/api/bucket/lnd?id=${training.trainingId}`,
          {
            withCredentials: true,
          }
        );
        const list: Array<BucketFile> = await Promise.all(
          (data?.files ?? []).map(async (file: { $id: string }) => {
            const details = await storage.getFile(training.trainingId, file.$id);
            return { id: file.$id, name: details.name, href: storage.getFileView(training.trainingId, file.$id).href };
          })
        );
        if (!cancelled) setFiles(list);
      } catch {
        if (!cancelled) setFiles([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [training?.trainingId, training?.source, client]);

  if (!training) return null;

  const submitted = training.requirements.filter((r) => r.submitted).length;

  return (
    <>
      <Modal size={windowWidth > 1024 ? 'lg' : 'full'} open={!!training} setOpen={() => onClose()}>
        <Modal.Header>
          <div className="flex items-start justify-between gap-3 px-2">
            <div className="flex flex-col min-w-0">
              <span className="text-lg font-semibold text-gray-700 break-words md:text-2xl">
                {training.courseTitle}
              </span>
              <span className="text-sm text-gray-500">
                {training.source} · <span className="capitalize">{training.type}</span>
              </span>
            </div>
            <button className="p-1 rounded-full hover:bg-slate-100 shrink-0" onClick={onClose} aria-label="Close">
              <HiX className="w-6 h-6" />
            </button>
          </div>
        </Modal.Header>

        <Modal.Body>
          <div className="flex flex-col gap-5 px-2 pb-2">
            <div className="divide-y">
              <Row
                label="Status"
                value={
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-medium ${
                      trainingStatusColor[training.trainingStatus] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {trainingStatusLabel[training.trainingStatus] ?? training.trainingStatus}
                  </span>
                }
              />
              <Row label="Training date" value={dateRange(training.trainingStart, training.trainingEnd)} />
              <Row
                label="Your batch"
                value={
                  training.batchNumber
                    ? `Batch ${training.batchNumber}: ${dateRange(training.batchStart, training.batchEnd)}`
                    : 'Not batched yet'
                }
              />
              <Row label="Location" value={training.location} />
              <Row label="Number of hours" value={training.numberOfHours} />
              <Row
                label="Requirements deadline"
                value={
                  training.deadlineForSubmission ? dayjs(training.deadlineForSubmission).format('MMM DD, YYYY') : null
                }
              />
            </div>

            {/* course content */}
            <section>
              <h4 className="mb-2 font-semibold text-gray-700">Course Content</h4>
              {training.courseContent?.length ? (
                <ul className="flex flex-col gap-1 pl-1">
                  {training.courseContent.map((c, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-700">
                      <HiCheckCircle className="w-4 h-4 mt-0.5 text-indigo-500 shrink-0" />
                      <span>{c.title}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-400">No course content.</p>
              )}
            </section>

            {/* training design */}
            <section>
              <h4 className="mb-2 font-semibold text-gray-700">Training Design</h4>
              {training.source === 'Internal' && training.trainingDesignId ? (
                <button
                  type="button"
                  onClick={() => setDesignOpen(true)}
                  className="inline-flex items-center gap-2 px-3 py-2 text-sm text-white bg-indigo-600 rounded hover:bg-indigo-700"
                >
                  <HiDocumentText className="w-5 h-5" /> View / Download Training Design
                </button>
              ) : training.source === 'External' ? (
                files === null ? (
                  <p className="text-sm text-gray-400">Loading files...</p>
                ) : files.length ? (
                  <ul className="flex flex-col gap-1">
                    {files.map((f) => (
                      <li key={f.id}>
                        <Link
                          href={f.href}
                          target="_blank"
                          className="inline-flex items-center gap-2 text-sm text-indigo-600 break-all hover:underline"
                        >
                          <HiDownload className="w-4 h-4 shrink-0" /> {f.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-gray-400">No training design file attached.</p>
                )
              ) : (
                <p className="text-sm text-gray-400">No training design.</p>
              )}
            </section>

            {/* the employee's requirements (like the L&D batch requirements, own row only) */}
            <section>
              <div className="flex items-end justify-between mb-2">
                <h4 className="font-semibold text-gray-700">
                  {training.batchNumber ? `Batch ${training.batchNumber} ` : ''}Requirements
                </h4>
                {training.requirements.length ? (
                  <span className="text-xs text-gray-500">
                    {submitted} of {training.requirements.length} submitted
                  </span>
                ) : null}
              </div>
              {training.requirements.length ? (
                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-3 py-2 font-medium text-left text-gray-500">Requirement</th>
                        <th className="px-3 py-2 font-medium text-center text-gray-500">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {training.requirements.map((r) => (
                        <tr key={r.document}>
                          <td className="px-3 py-2 text-gray-800">{r.document}</td>
                          <td className="px-3 py-2">
                            <span className="flex justify-center">
                              {r.submitted ? (
                                <HiCheckCircle className="w-6 h-6 text-green-600" title="Submitted" />
                              ) : (
                                <HiXCircle className="w-6 h-6 text-gray-300" title="Not yet submitted" />
                              )}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-gray-400">No requirements.</p>
              )}
            </section>
          </div>
        </Modal.Body>
      </Modal>

      {training.trainingDesignId ? (
        <TrainingDesignModal
          id={designOpen ? training.trainingDesignId : ''}
          modalState={designOpen}
          setModalState={setDesignOpen}
          closeModalAction={() => setDesignOpen(false)}
          downloadable
        />
      ) : null}
    </>
  );
};

export default EmployeeTrainingDetailsModal;
