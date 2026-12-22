/* eslint-disable react/jsx-no-target-blank */
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { HiCheckCircle, HiEye, HiReply, HiTrash, HiUpload } from 'react-icons/hi';

type ApplicantDocument = {
  type: string;
  number?: number;
  label: string;
  required: boolean;
  mimeTypes?: string[];
  maxBytes?: number;
  file: { id: string; originalName: string; mimeType: string; fileSize: number; uploadedAt: string } | null;
};

export type InternalDocumentsChecklist = {
  generalManager: { name: string; position: string } | null;
  submitted: boolean;
  missingRequired: string[];
  documents: ApplicantDocument[];
};

const DEFAULT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const EXTENSIONS: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg,.jpeg',
  'image/png': '.png',
};
const typesOf = (doc: ApplicantDocument) => doc.mimeTypes ?? DEFAULT_TYPES;
const acceptOf = (doc: ApplicantDocument) =>
  typesOf(doc)
    .map((t) => `${EXTENSIONS[t] ?? ''},${t}`)
    .join(',');
const maxOf = (doc: ApplicantDocument) => doc.maxBytes ?? 5 * 1024 * 1024;
const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export const internalDocumentsUrl = (vppId: string, employeeId: string) =>
  `${process.env.NEXT_PUBLIC_HRIS_URL}/internal-applicants/${vppId}/${employeeId}/documents`;

const fetcher = (url: string) => axios.get(url, { withCredentials: true }).then((res) => res.data);

/** documents of this application (shared SWR key: the vacancy page enables Apply when the required ones are saved) */
export const useInternalDocuments = (vppId?: string, employeeId?: string) =>
  useSWR<InternalDocumentsChecklist>(vppId && employeeId ? internalDocumentsUrl(vppId, employeeId) : null, fetcher, {
    revalidateOnFocus: false,
  });

type Pending = { file: File } | 'remove';

/**
 * Job application, step 3: the same documents as the Job Portal (no passport photo: the employee's photo is on file).
 * Files are prepared here and saved together with "Save documents". One set per publication.
 */
export const VacancyDocuments = ({ vppId, employeeId }: { vppId: string; employeeId: string }) => {
  const { data, error, mutate } = useInternalDocuments(vppId, employeeId);
  const [pending, setPending] = useState<Record<string, Pending>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const changes = Object.keys(pending).length;
  const locked = data?.submitted;
  const url = internalDocumentsUrl(vppId, employeeId);

  useEffect(() => {
    if (!changes) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changes]);

  const missingAfterSave = useMemo(
    () =>
      (data?.documents ?? [])
        .filter((d) => d.required && (pending[d.type] === 'remove' || (!pending[d.type] && !d.file)))
        .map((d) => d.label),
    [data, pending]
  );

  const setOne = (type: string, value: Pending | null) =>
    setPending((p) => {
      const next = { ...p };
      if (value) next[type] = value;
      else delete next[type];
      return next;
    });

  const pick = (doc: ApplicantDocument, files: FileList | null) => {
    setMessage(null);
    const input = inputs.current[doc.type];
    if (!files || files.length === 0) return;
    const file = files[0];
    if (input) input.value = '';
    if (!typesOf(doc).includes(file.type))
      return setMessage({ type: 'error', text: 'Only PDF, JPG or PNG files can be uploaded.' });
    if (file.size > maxOf(doc))
      return setMessage({ type: 'error', text: `The file is larger than ${maxOf(doc) / 1024 / 1024} MB.` });
    setOne(doc.type, { file });
  };

  const saveAll = async () => {
    setMessage(null);
    const form = new FormData();
    const remove: string[] = [];
    Object.entries(pending).forEach(([type, p]) => (p === 'remove' ? remove.push(type) : form.append(type, p.file)));
    form.append('remove', JSON.stringify(remove));
    setSaving(true);
    try {
      const { data: updated } = await axios.post(url, form, { withCredentials: true });
      await mutate(updated, false);
      setPending({});
      setMessage({ type: 'success', text: 'Documents saved.' });
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.response?.data?.message ?? 'Saving failed. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  const openFile = async (doc: ApplicantDocument) => {
    if (!doc.file) return;
    const { data: blob } = await axios.get(`${url}/file/${doc.file.id}`, {
      responseType: 'blob',
      withCredentials: true,
    });
    window.open(URL.createObjectURL(blob), '_blank');
  };

  if (error) return <div className="p-4 text-sm text-red-600">Could not load the documents. Please try again.</div>;
  if (!data) return <div className="p-4 text-sm text-gray-500">Loading documents...</div>;

  return (
    <div className="flex flex-col w-full gap-3 px-1 text-sm sm:px-2">
      <div className="text-gray-600">
        Choose <b>one file per document</b> (PDF, JPG or PNG, up to 5 MB), then click <b>Save documents</b>. If a
        document has several pages, combine them into one PDF. Your Personal Data Sheet and the work experience from the
        previous step are sent with the application.
      </div>

      <ul className="bg-white border divide-y rounded-lg">
        {data.documents.map((doc) => {
          const p = pending[doc.type];
          const newFile = p && p !== 'remove' ? p : null;
          const removing = p === 'remove';
          const has = (doc.file && !removing) || !!newFile;
          return (
            <li
              key={doc.type}
              className={`flex flex-col gap-2 p-3 md:flex-row md:items-center md:justify-between ${
                p ? 'bg-amber-50' : ''
              }`}
            >
              <div className="flex gap-3 min-w-0">
                <span className="pt-0.5 shrink-0">
                  {has ? (
                    <HiCheckCircle className={newFile ? 'text-amber-500' : 'text-green-600'} size={22} />
                  ) : (
                    <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border text-xs text-gray-500">
                      {doc.number}
                    </span>
                  )}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="text-gray-800">
                    {doc.label}{' '}
                    {doc.required ? (
                      <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">Required</span>
                    ) : null}
                  </span>
                  {doc.type === 'application_letter' && data.generalManager ? (
                    <span className="text-xs text-gray-500">
                      Address it to <b>{data.generalManager.name}</b>, {data.generalManager.position}
                    </span>
                  ) : null}
                  {newFile ? (
                    <span className="text-xs break-all text-amber-700">
                      {newFile.file.name} · {sizeLabel(newFile.file.size)} · <b>not saved yet</b>
                    </span>
                  ) : doc.file ? (
                    <span className={`text-xs break-all ${removing ? 'text-red-600 line-through' : 'text-gray-500'}`}>
                      {doc.file.originalName} · {sizeLabel(doc.file.fileSize)}
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                {doc.file && !p ? (
                  <button
                    type="button"
                    onClick={() => openFile(doc)}
                    className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                  >
                    <HiEye /> View
                  </button>
                ) : null}
                {!locked ? (
                  <>
                    <input
                      ref={(el) => (inputs.current[doc.type] = el)}
                      type="file"
                      accept={acceptOf(doc)}
                      className="hidden"
                      onChange={(e) => pick(doc, e.target.files)}
                    />
                    {p ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setOne(doc.type, null)}
                        className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-slate-700 hover:bg-slate-50"
                      >
                        <HiReply /> Undo
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => inputs.current[doc.type]?.click()}
                      className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <HiUpload /> {has ? 'Replace' : 'Choose file'}
                    </button>
                    {doc.file && !p ? (
                      <button
                        type="button"
                        title="Remove"
                        disabled={saving}
                        onClick={() => setOne(doc.type, 'remove')}
                        className="inline-flex items-center rounded border px-2 py-1.5 text-red-600 hover:bg-red-50"
                      >
                        <HiTrash />
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      {message ? (
        <div
          className={`rounded px-3 py-2 ${
            message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {!locked ? (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            {changes ? (
              <span className="text-amber-700">
                {changes} change{changes > 1 ? 's' : ''} not saved yet.{' '}
              </span>
            ) : null}
            {missingAfterSave.length ? (
              <span className="text-red-600">Required before applying: {missingAfterSave.join('; ')}.</span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={!changes || saving}
            onClick={saveAll}
            className="inline-flex items-center justify-center gap-2 px-5 py-2 font-medium text-white bg-green-600 rounded hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : `Save documents${changes ? ` (${changes})` : ''}`}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default VacancyDocuments;
