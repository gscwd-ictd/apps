/* eslint-disable react/jsx-no-target-blank */
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { HiCheckCircle, HiEye, HiReply, HiTrash, HiUpload } from 'react-icons/hi';
import { axiosFetcher } from '../../modular/fetcher/Fetcher';

export type ApplicantDocument = {
  type: string;
  /** requirement number in the publication (2 = the PDS, where the photo goes) */
  number?: number;
  label: string;
  required: boolean;
  /** accepted file types and size (from the API) */
  mimeTypes?: string[];
  maxBytes?: number;
  file: { id: string; originalName: string; mimeType: string; fileSize: number; uploadedAt: string } | null;
};

export type ApplicantDocumentsChecklist = {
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
const isPhoto = (doc: ApplicantDocument) => doc.type === 'passport_photo';
const documentsUrl = `${process.env.NEXT_PUBLIC_HRIS_DOMAIN}/external-applicants/documents`;

/** documents checklist of the applicant (shared SWR key, so the checklist page sees the same data) */
export const useApplicantDocuments = () =>
  useSWR<ApplicantDocumentsChecklist>(documentsUrl, axiosFetcher, { revalidateOnFocus: false });

const sizeLabel = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

/** a change prepared in the browser: a new file, or removing the saved one */
type Pending = { file: File; previewUrl?: string } | 'remove';

type Props = { disabled?: boolean };

/**
 * Step 4 of the application: the applicant picks the documents in the browser (one file per document, checked
 * here), then saves them all to the server in one request with "Save documents".
 */
export const ApplicantDocuments = ({ disabled }: Props) => {
  const { data, mutate, error } = useApplicantDocuments();
  const [pending, setPending] = useState<Record<string, Pending>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});

  const locked = disabled || data?.submitted;
  const changes = Object.keys(pending).length;

  // unsaved documents: ask before leaving the page
  useEffect(() => {
    if (!changes) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changes]);

  // required documents still missing once the prepared changes are saved
  const missingAfterSave = useMemo(
    () =>
      (data?.documents ?? [])
        .filter((d) => d.required)
        .filter((d) => {
          const p = pending[d.type];
          return p === 'remove' || (!p && !d.file);
        })
        .map((d) => d.label),
    [data, pending]
  );

  const setOne = (type: string, value: Pending | null) =>
    setPending((p) => {
      const old = p[type];
      if (old && old !== 'remove' && old.previewUrl) URL.revokeObjectURL(old.previewUrl);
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
    if (files.length > 1) return setMessage({ type: 'error', text: 'Choose only one file per document.' });
    if (!typesOf(doc).includes(file.type))
      return setMessage({
        type: 'error',
        text: typesOf(doc).includes('application/pdf')
          ? 'Only PDF, JPG or PNG files can be uploaded.'
          : 'Only a JPG or PNG picture can be uploaded.',
      });
    if (file.size > maxOf(doc))
      return setMessage({ type: 'error', text: `The file is larger than ${maxOf(doc) / 1024 / 1024} MB.` });
    setOne(doc.type, { file, previewUrl: isPhoto(doc) ? URL.createObjectURL(file) : undefined });
  };

  const saveAll = async () => {
    setMessage(null);
    const form = new FormData();
    const remove: string[] = [];
    Object.entries(pending).forEach(([type, p]) => (p === 'remove' ? remove.push(type) : form.append(type, p.file)));
    form.append('remove', JSON.stringify(remove));
    setSaving(true);
    try {
      const { data: updated } = await axios.post(documentsUrl, form, { withCredentials: true });
      await mutate(updated, false);
      Object.values(pending).forEach((p) => p !== 'remove' && p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      setPending({});
      setMessage({ type: 'success', text: 'Documents saved.' });
    } catch (e: any) {
      setMessage({ type: 'error', text: e?.response?.data?.message ?? 'Saving failed. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  if (error)
    return <div className="p-5 text-sm text-red-600">Could not load the documents. Please reload the page.</div>;
  if (!data) return <div className="p-5 text-sm text-gray-500">Loading documents...</div>;

  return (
    <div className="flex flex-col w-full gap-3">
      <div className="text-sm text-gray-600">
        Choose <b>one file per document</b> (PDF, JPG or PNG, up to 5 MB), then click <b>Save documents</b>. If a
        document has several pages, combine them into one PDF. Your <b>Personal Data Sheet (2)</b> and{' '}
        <b>Work Experience Sheet (3)</b> are the ones you filled in online; the passport size photo is printed on page 4
        of your PDS.
      </div>

      <ul className="divide-y border rounded-lg bg-white">
        {data.documents.map((doc) => {
          const p = pending[doc.type];
          const newFile = p && p !== 'remove' ? p : null;
          const removing = p === 'remove';
          const has = (doc.file && !removing) || !!newFile;
          return (
            <li
              key={doc.type}
              className={`flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:justify-between ${
                p ? 'bg-amber-50' : ''
              }`}
            >
              <div className="flex gap-3">
                <span className="pt-0.5">
                  {has ? (
                    <HiCheckCircle className={newFile ? 'text-amber-500' : 'text-green-600'} size={22} />
                  ) : (
                    <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border text-xs text-gray-500">
                      {doc.number}
                    </span>
                  )}
                </span>
                <div className="flex flex-col">
                  <span className="text-gray-800">
                    {doc.label}{' '}
                    {doc.required ? (
                      <span className="ml-1 rounded bg-red-100 px-1.5 py-0.5 text-xs text-red-700">Required</span>
                    ) : (
                      <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
                        If applicable
                      </span>
                    )}
                  </span>
                  {doc.type === 'application_letter' && data.generalManager ? (
                    <span className="text-xs text-gray-500">
                      Address it to <b>{data.generalManager.name}</b>, {data.generalManager.position}, General Santos
                      City Water District
                    </span>
                  ) : null}
                  {isPhoto(doc) && !has ? (
                    <span className="text-xs text-gray-500">JPG or PNG picture, up to 2 MB</span>
                  ) : null}
                  {newFile ? (
                    <span className="text-xs text-amber-700">
                      {newFile.file.name} · {sizeLabel(newFile.file.size)} · <b>not saved yet</b>
                    </span>
                  ) : doc.file ? (
                    <span className={`text-xs ${removing ? 'text-red-600 line-through' : 'text-gray-500'}`}>
                      {doc.file.originalName} · {sizeLabel(doc.file.fileSize)}
                    </span>
                  ) : null}
                  {removing ? <span className="text-xs text-red-600">Will be removed when you save</span> : null}
                  {isPhoto(doc) && has ? (
                    <img
                      src={
                        newFile?.previewUrl ??
                        `${documentsUrl}/file/${doc.file?.id}?v=${encodeURIComponent(doc.file?.uploadedAt ?? '')}`
                      }
                      alt="Passport size photo"
                      className="mt-1 h-[90px] w-[70px] rounded border object-cover"
                    />
                  ) : null}
                </div>
              </div>

              <div className="flex items-center gap-2 md:justify-end">
                {doc.file && !p ? (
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
                      accept={acceptOf(doc)}
                      className="hidden"
                      onChange={(e) => pick(doc, e.target.files)}
                    />
                    {p ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setOne(doc.type, null)}
                        className="inline-flex items-center gap-1 rounded border px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <HiReply /> Undo
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => inputs.current[doc.type]?.click()}
                      className="inline-flex items-center gap-1 rounded bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <HiUpload /> {has ? 'Replace' : 'Choose file'}
                    </button>
                    {doc.file && !p ? (
                      <button
                        type="button"
                        title="Remove"
                        disabled={saving}
                        onClick={() => setOne(doc.type, 'remove')}
                        className="inline-flex items-center rounded border px-2 py-1.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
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
          className={`rounded px-3 py-2 text-sm ${
            message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {!locked ? (
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div className="text-sm">
            {changes ? (
              <span className="text-amber-700">
                {changes} change{changes > 1 ? 's' : ''} not saved yet.{' '}
              </span>
            ) : null}
            {missingAfterSave.length ? (
              <span className="text-red-600">Required before submitting: {missingAfterSave.join('; ')}.</span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={!changes || saving}
            onClick={saveAll}
            className="inline-flex items-center justify-center gap-2 rounded bg-green-600 px-5 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
          >
            {saving ? 'Saving...' : `Save documents${changes ? ` (${changes})` : ''}`}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export default ApplicantDocuments;
