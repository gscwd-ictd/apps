/* eslint-disable react/jsx-no-target-blank */
import axios from 'axios';
import { useRef, useState } from 'react';
import useSWR from 'swr';
import { HiCheckCircle, HiEye, HiTrash, HiUpload } from 'react-icons/hi';
import { axiosFetcher } from '../../modular/fetcher/Fetcher';

export type ApplicantDocument = {
  type: string;
  label: string;
  required: boolean;
  file: { id: string; originalName: string; mimeType: string; fileSize: number; uploadedAt: string } | null;
};

export type ApplicantDocumentsChecklist = {
  generalManager: { name: string; position: string } | null;
  submitted: boolean;
  missingRequired: string[];
  documents: ApplicantDocument[];
};

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
const documentsUrl = `${process.env.NEXT_PUBLIC_HRIS_DOMAIN}/external-applicants/documents`;

/** documents checklist of the applicant (shared SWR key, so the checklist page sees the same data) */
export const useApplicantDocuments = () =>
  useSWR<ApplicantDocumentsChecklist>(documentsUrl, axiosFetcher, { revalidateOnFocus: false });

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

type Props = { disabled?: boolean };

/**
 * Step 4 of the application: upload the documents (one file per document; PDF, JPG or PNG up to 5 MB).
 * Several pages of one document go in one PDF.
 */
export const ApplicantDocuments = ({ disabled }: Props) => {
  const { data, mutate, error } = useApplicantDocuments();
  const [busyType, setBusyType] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const locked = disabled || data?.submitted;

  const upload = async (documentType: string, files: FileList | null) => {
    setMessage(null);
    if (!files || files.length === 0) return;
    if (files.length > 1) return setMessage({ type: 'error', text: 'Upload only one file per document.' });
    const file = files[0];
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type))
      return setMessage({ type: 'error', text: 'Only PDF, JPG or PNG files can be uploaded.' });
    if (file.size > MAX_BYTES) return setMessage({ type: 'error', text: 'The file is larger than 5 MB.' });

    const form = new FormData();
    form.append('file', file);
    setBusyType(documentType);
    try {
      const { data: updated } = await axios.post(`${documentsUrl}/${documentType}`, form, { withCredentials: true });
      await mutate(updated, false);
      setMessage({ type: 'success', text: `${file.name} uploaded.` });
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.response?.data?.message ?? 'Upload failed. Please try again.' });
    } finally {
      setBusyType(null);
      const input = inputs.current[documentType];
      if (input) input.value = '';
    }
  };

  const remove = async (documentType: string) => {
    setMessage(null);
    setBusyType(documentType);
    try {
      const { data: updated } = await axios.delete(`${documentsUrl}/${documentType}`, { withCredentials: true });
      await mutate(updated, false);
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.response?.data?.message ?? 'Could not remove the file.' });
    } finally {
      setBusyType(null);
    }
  };

  if (error)
    return <div className="p-5 text-sm text-red-600">Could not load the documents. Please reload the page.</div>;
  if (!data) return <div className="p-5 text-sm text-gray-500">Loading documents...</div>;

  return (
    <div className="flex flex-col w-full gap-3">
      <div className="text-sm text-gray-600">
        Upload <b>one file per document</b> (PDF, JPG or PNG, up to 5 MB). If a document has several pages, combine them
        into one PDF. Uploading again replaces the file.
      </div>

      {message ? (
        <div
          className={`rounded px-3 py-2 text-sm ${
            message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <ul className="divide-y border rounded-lg bg-white">
        {data.documents.map((doc, i) => (
          <li key={doc.type} className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between">
            <div className="flex gap-3">
              <span className="pt-0.5">
                {doc.file ? (
                  <HiCheckCircle className="text-green-600" size={22} />
                ) : (
                  <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border text-xs text-gray-500">
                    {i + 1}
                  </span>
                )}
              </span>
              <div className="flex flex-col">
                <span className="text-gray-800">
                  {doc.label}{' '}
                  {doc.required ? (
                    <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">Required</span>
                  ) : (
                    <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">If applicable</span>
                  )}
                </span>
                {doc.type === 'application_letter' && data.generalManager ? (
                  <span className="text-xs text-gray-500">
                    Address it to <b>{data.generalManager.name}</b>, {data.generalManager.position}, General Santos City
                    Water District
                  </span>
                ) : null}
                {doc.file ? (
                  <span className="text-xs text-gray-500">
                    {doc.file.originalName} · {sizeLabel(doc.file.fileSize)}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2 md:justify-end">
              {doc.file ? (
                <a
                  href={`${documentsUrl}/file/${doc.file.id}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <HiEye /> View
                </a>
              ) : null}
              {!locked ? (
                <>
                  <input
                    ref={(el) => (inputs.current[doc.type] = el)}
                    type="file"
                    accept={ACCEPT}
                    className="hidden"
                    onChange={(e) => upload(doc.type, e.target.files)}
                  />
                  <button
                    type="button"
                    disabled={busyType !== null}
                    onClick={() => inputs.current[doc.type]?.click()}
                    className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <HiUpload /> {busyType === doc.type ? 'Uploading...' : doc.file ? 'Replace' : 'Upload'}
                  </button>
                  {doc.file ? (
                    <button
                      type="button"
                      title="Remove"
                      disabled={busyType !== null}
                      onClick={() => remove(doc.type)}
                      className="inline-flex items-center rounded border px-2 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <HiTrash />
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ul>

      {!locked && data.missingRequired.length > 0 ? (
        <div className="text-sm text-red-600">Required before submitting: {data.missingRequired.join('; ')}.</div>
      ) : null}
    </div>
  );
};

export default ApplicantDocuments;
