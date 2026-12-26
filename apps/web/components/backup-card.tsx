'use client';

/** Save the plan as a file, or bring one back (ADR 0062). */
import { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { makeBackup, readBackup } from '@/lib/backup';
import { localToday } from '@/lib/model';
import { readData, updateData, useAppData, useHydrated, type AppData } from '@/lib/store';

export function BackupCard() {
  const data = useAppData();
  const hydrated = useHydrated();
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<AppData | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const empty = hydrated && !data.semester && data.history.length === 0;

  const save = () => {
    const url = URL.createObjectURL(new Blob([makeBackup(readData(), localToday())], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `kya-karu-backup-${localToday()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote('Saved to your downloads. Keep it somewhere safe, like Drive. It has your attendance in it.');
  };
  const pick = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    const plan = file.size < 5_000_000 ? readBackup(await file.text(), localToday()) : null;
    setFound(plan);
    setNote(plan ? null : 'That isn’t a KYA KARU backup file. Nothing was changed.');
  };
  const restore = () => {
    if (!found) return;
    updateData((d) => ({ ...found, ...(d.telegram ? { telegram: d.telegram } : {}) }));
    setFound(null);
    setNote('Your plan is back ✅');
  };

  return (
    <section className="group rounded-[28px] bg-bone-2 p-5 shadow-[0_1px_0_var(--color-line)]">
      <div className="flex items-center gap-3">
        <span aria-hidden className="text-3xl transition-transform duration-300 group-hover:-rotate-12 group-hover:scale-110">🎒</span>
        <div>
          <h2 className="text-lg leading-tight font-black uppercase [font-stretch:115%]">Backup</h2>
          <p className="text-sm text-mute">Your plan lives only on this device. Save a copy before you change phones or clear your browser.</p>
        </div>
      </div>
      {found ? (
        <div className="mt-4 rounded-2xl bg-indigo/10 p-4 animate-rise">
          <p className="text-sm font-semibold">
            Found <b>{found.semester?.name ?? 'a plan'}</b>: {found.subjects.length} subjects, {Object.keys(found.marks).length} classes marked. It replaces the plan open now.
          </p>
          <div className="mt-3 flex gap-2">
            <Button variant="soft" className="flex-1" onClick={() => setFound(null)}>Cancel</Button>
            <Button variant="accent" className="flex-1" onClick={restore}>Replace my plan</Button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <Button variant="accent" className="flex-1" disabled={!hydrated || empty} onClick={save}>Save a copy</Button>
          <Button variant="soft" className="flex-1" onClick={() => input.current?.click()}>Bring one back</Button>
        </div>
      )}
      <input ref={input} type="file" accept="application/json,.json" aria-label="Backup file" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      <p role="status" className="mt-2 text-xs font-semibold text-mute empty:hidden">{note}</p>
    </section>
  );
}
