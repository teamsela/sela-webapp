'use client';

import { useEffect, useRef, useState } from 'react';
import { IconShare } from '@tabler/icons-react';

import { fetchStudySharing, updateStudySharing } from '@/lib/classroomActions';
import { ShareTarget, StudyData, StudySharingResult } from '@/lib/data';

type Flags = { public: boolean; model: boolean; scriptura: boolean; sample: boolean };

const ShareStudyModal = ({ studyItem }: { studyItem: StudyData }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [targets, setTargets] = useState<ShareTarget[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [flags, setFlags] = useState<Flags>({ public: false, model: false, scriptura: false, sample: false });
  const [isSysAdmin, setIsSysAdmin] = useState(false);
  // Already the Guest Study: it stays so until another study takes its place.
  const [isSample, setIsSample] = useState(false);
  const [sampleName, setSampleName] = useState<string>();
  const [toReplace, setToReplace] = useState<StudySharingResult['sampleToReplace']>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const modal = useRef<HTMLDivElement>(null);

  const open = async () => {
    setModalOpen(true);
    setTargets(null);
    setError(null);
    setToReplace(undefined);
    try {
      const result = await fetchStudySharing(studyItem.id);
      if (!result) {
        setTargets([]);
        setError('You can only share your own studies.');
        return;
      }
      setIsSysAdmin(result.isSysAdmin);
      setFlags({ public: result.public, model: result.model, scriptura: result.scriptura, sample: result.sample });
      setIsSample(result.sample);
      setSampleName(result.sampleName);
      setTargets(result.classrooms);
      setSelected(new Set(result.classrooms.filter((t) => t.shared).map((t) => t.id)));
    } catch (e) {
      setTargets([]);
      setError('Failed to load sharing settings.');
    }
  };

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async (replacesSample?: string) => {
    setSaving(true);
    setError(null);
    try {
      const result = await updateStudySharing(studyItem.id, {
        public: flags.public,
        ...(isSysAdmin ? { model: flags.model, scriptura: flags.scriptura, sample: flags.sample, replacesSample } : {}),
        classroomIds: Array.from(selected),
      });
      setToReplace(result.sampleToReplace);
      if (result.sampleToReplace) return;
      if (result.message) {
        setError(result.message);
        return;
      }
      setModalOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // close if the esc key is pressed
  useEffect(() => {
    const keyHandler = (e: KeyboardEvent) => {
      if (modalOpen && e.key === 'Escape') setModalOpen(false);
    };
    document.addEventListener('keydown', keyHandler);
    return () => document.removeEventListener('keydown', keyHandler);
  }, [modalOpen]);

  const allSelected = !!targets && targets.length > 0 && targets.every((t) => selected.has(t.id));

  return (
    <>
      <button className="hover:text-primary" title="Share" onClick={open}>
        <IconShare />
      </button>

      {modalOpen && (
        <div
          className="fixed left-0 top-0 z-999999 flex h-full min-h-screen w-full items-center justify-center bg-black/90 px-4 py-5"
          onClick={(e) => {
            if (modal.current && !modal.current.contains(e.target as Node)) setModalOpen(false);
          }}
        >
          <div
            ref={modal}
            className="max-h-full w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 text-left dark:bg-boxdark"
          >
            {toReplace ? (
              <div role="alertdialog" aria-labelledby="replace-guest-study">
                <h3 id="replace-guest-study" className="pb-2 text-lg font-bold text-black dark:text-white">
                  Replace the Guest Study?
                </h3>
                <p>
                  Visitors now see &ldquo;{toReplace.name}&rdquo;. They will see &ldquo;{studyItem.name}&rdquo; instead.
                </p>
                <p className="mt-2">The current one isn&rsquo;t deleted or changed.</p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setToReplace(undefined)}
                    className="rounded border border-stroke bg-gray py-1.5 px-4 text-sm text-center font-medium text-black transition hover:border-meta-1 hover:bg-meta-1 hover:text-white dark:border-strokedark dark:bg-meta-4 dark:text-white dark:hover:border-meta-1 dark:hover:bg-meta-1"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => save(toReplace.id)}
                    disabled={saving}
                    className="rounded border border-primary bg-primary py-1.5 px-4 text-sm text-center font-medium text-white transition hover:bg-opacity-90 disabled:opacity-60"
                  >
                    {saving ? 'Saving…' : 'Replace'}
                  </button>
                </div>
              </div>
            ) : (
            <>
            <h3 className="pb-3 text-lg font-bold text-black dark:text-white">
              Share &ldquo;{studyItem.name}&rdquo;
            </h3>

            <div className="mb-3 rounded-sm border border-stroke dark:border-strokedark">
              <div className="bg-gray-2 py-1.5 px-3 text-sm font-medium text-black dark:bg-meta-4 dark:text-white">Share as</div>
              {targets === null ? (
                <div className="py-2 px-3 text-sm">Loading…</div>
              ) : (
                <>
                  <FlagRow
                    label="Public"
                    hint="Anyone with the link can view this study."
                    checked={flags.public}
                    onChange={(v) => setFlags((f) => ({ ...f, public: v }))}
                  />
                  {isSysAdmin && (
                    <>
                      <FlagRow
                        label="Pre-Marked Study"
                        hint="Listed on the Pre-Marked Studies page."
                        checked={flags.model}
                        onChange={(v) => setFlags((f) => ({ ...f, model: v }))}
                      />
                      <FlagRow
                        label="Scriptura Study"
                        hint="Listed on the Scriptura Studies page."
                        checked={flags.scriptura}
                        onChange={(v) => setFlags((f) => ({ ...f, scriptura: v }))}
                      />
                    </>
                  )}
                </>
              )}
            </div>

            {/* Only a sys_admin ever gets this; the server refuses the choice from anyone else. */}
            {targets !== null && isSysAdmin && (
              <section aria-label="Systems Admin" className="mb-3 rounded-sm border border-stroke dark:border-strokedark">
                <h4 className="bg-gray-2 py-1.5 px-3 text-sm font-medium text-black dark:bg-meta-4 dark:text-white">Systems Admin</h4>
                <FlagRow
                  label="Guest Study"
                  current={sampleName}
                  hint={isSample
                    ? "To change it, open Share on another study."
                    : "Opens from Sample Study on the login page. Anyone can read all its layers and notes."}
                  checked={flags.sample}
                  disabled={isSample}
                  onChange={(v) => setFlags((f) => ({ ...f, sample: v }))}
                />
              </section>
            )}

            <div className="max-h-[40vh] overflow-y-auto rounded-sm border border-stroke dark:border-strokedark">
              <table className="w-full table-auto text-sm">
                <thead>
                  <tr className="bg-gray-2 text-left dark:bg-meta-4">
                    <th className="w-10 py-1.5 px-3">
                      <input
                        type="checkbox"
                        aria-label="Select all classrooms"
                        className="block h-4 w-4 cursor-pointer accent-primary"
                        checked={allSelected}
                        disabled={!targets || targets.length === 0}
                        onChange={() =>
                          setSelected(allSelected ? new Set() : new Set((targets ?? []).map((t) => t.id)))
                        }
                      />
                    </th>
                    <th className="py-1.5 font-medium text-black dark:text-white">Classroom</th>
                  </tr>
                </thead>
                <tbody>
                  {targets === null && (
                    <tr><td colSpan={2} className="py-2 px-3">Loading…</td></tr>
                  )}
                  {targets?.length === 0 && (
                    <tr>
                      <td colSpan={2} className="py-2 px-3">
                        You are not a member of any classroom yet.
                      </td>
                    </tr>
                  )}
                  {targets?.map((t) => (
                    <tr key={t.id} className="cursor-pointer hover:bg-gray-2 dark:hover:bg-meta-4" onClick={() => toggle(t.id)}>
                      <td className="border-t border-[#eee] py-1.5 px-3 dark:border-strokedark">
                        <input
                          type="checkbox"
                          aria-label={`Share to ${t.name}`}
                          className="block h-4 w-4 cursor-pointer accent-primary"
                          checked={selected.has(t.id)}
                          onChange={() => toggle(t.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td className="border-t border-[#eee] py-1.5 dark:border-strokedark">
                        <h5 className="font-medium text-black dark:text-white">{t.name}</h5>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded border border-stroke bg-gray py-1.5 px-4 text-sm text-center font-medium text-black transition hover:border-meta-1 hover:bg-meta-1 hover:text-white dark:border-strokedark dark:bg-meta-4 dark:text-white dark:hover:border-meta-1 dark:hover:bg-meta-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => save()}
                disabled={saving || !targets}
                className="rounded border border-primary bg-primary py-1.5 px-4 text-sm text-center font-medium text-white transition hover:bg-opacity-90 disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Confirm'}
              </button>
            </div>
            </>
            )}
            {error && (
              <div className="mt-3 rounded border border-red-400 bg-red-100 px-3 py-2 text-sm text-red-700">{error}</div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

const FlagRow = ({
  label,
  hint,
  current,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  hint: string;
  /** The study that has this role now. */
  current?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className={`flex items-start gap-3 border-t border-[#eee] py-1.5 px-3 dark:border-strokedark ${disabled ? "" : "cursor-pointer hover:bg-gray-2 dark:hover:bg-meta-4"}`}>
    <input
      type="checkbox"
      aria-label={`Share as ${label}`}
      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary disabled:cursor-default"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
    <span>
      <span className="block text-sm font-medium text-black dark:text-white">{label}</span>
      {current && <span className="block text-xs font-medium text-black dark:text-white">Current: &ldquo;{current}&rdquo;</span>}
      <span className="block text-xs">{hint}</span>
    </span>
  </label>
);

export default ShareStudyModal;
