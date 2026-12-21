'use client';

/**
 * Per-subject targets in Dates & target → Target (ADR 0050). Every subject follows the overall
 * target and the college minimum unless the student gives it its own. Saved with the page's Save.
 */
import Link from 'next/link';
import type { Subject } from '@/lib/store';

type Value = Record<string, { min: number | null; target: number | null; aim?: number }>;

export function SubjectTargets({ subjects, value, onChange, overall, college }: { subjects: readonly Subject[]; value: Value; onChange: (v: Value) => void; overall: number; college: number }) {
  const set = (id: string, k: 'min' | 'target', n: number | null) => onChange({ ...value, [id]: { ...(value[id] ?? { min: null, target: null }), [k]: n } });
  const own = Object.values(value).filter((v) => v.target !== null || v.min !== null).length;
  const strict = subjects.filter((s) => !s.relaxed);
  const lenient = subjects.filter((s) => s.relaxed);
  const setAim = (id: string, n: number) => onChange({ ...value, [id]: { ...(value[id] ?? { min: null, target: null }), aim: Math.max(0, Math.min(100, n)) } });
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-black">Per subject</p>
        <p className="text-xs text-mute">
          Every subject uses your overall target ({overall}%) and the college minimum ({college}%). Give one its own if it needs it, like a lab that needs 80%.
          {own > 0 ? ` ${own === 1 ? '1 subject has its own' : `${own} subjects have their own`} now.` : ''}
        </p>
      </div>
      {subjects.length === 0 ? (
        <Link href="/attendance/setup/subjects" className="block rounded-2xl border-2 border-dashed border-ink/15 p-3 text-xs text-mute transition-colors hover:border-indigo hover:text-ink">
          Add your subjects first, then set a target for any of them here →
        </Link>
      ) : (
        <>
        <ul className="divide-y divide-line rounded-[18px] bg-white/60 px-3">
          {strict.map((s) => {
            const v = value[s.id] ?? { min: null, target: null };
            return (
              <li key={s.id} className="space-y-2 py-3">
                <p className="flex items-center gap-2 text-sm font-black">
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Pick label="My target" value={v.target} fallback={overall} fallbackLabel="overall" onChange={(n) => set(s.id, 'target', n)} accent />
                  <Pick label="College min" value={v.min} fallback={college} fallbackLabel="college" onChange={(n) => set(s.id, 'min', n)} />
                </div>
              </li>
            );
          })}
        </ul>
        {lenient.length > 0 && (
          <div className="space-y-2 rounded-[18px] bg-skip/10 p-3">
            <p className="text-xs font-black">😎 Lenient profs · on their own</p>
            <p className="text-[11px] text-mute">Not in your overall %, no college minimum. Just how much of each you want to attend.</p>
            <ul className="space-y-2">
              {lenient.map((s) => {
                const aim = value[s.id]?.aim ?? s.relaxedTarget ?? 0;
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-2">
                    <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-black">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                      <span className="min-w-0 [overflow-wrap:anywhere]">{s.name}</span>
                    </span>
                    <span className="flex items-center gap-1 rounded-full bg-white px-1 py-1">
                      <button type="button" aria-label={`Lower ${s.name} aim`} onClick={() => setAim(s.id, aim - 5)} className="grid size-7 place-items-center rounded-full font-black transition-colors hover:bg-ink/5">−</button>
                      <span className="min-w-[5.5rem] text-center text-xs font-black tabular-nums">{aim === 0 ? 'Jab mann ho' : `${aim}%`}</span>
                      <button type="button" aria-label={`Raise ${s.name} aim`} onClick={() => setAim(s.id, aim + 5)} className="grid size-7 place-items-center rounded-full font-black transition-colors hover:bg-ink/5">+</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        </>
      )}
    </div>
  );
}

/** "Same as overall · 69%" until tapped; then a small − 80% + with a reset. */
function Pick({ label, value, fallback, fallbackLabel, onChange, accent }: { label: string; value: number | null; fallback: number; fallbackLabel: string; onChange: (n: number | null) => void; accent?: boolean }) {
  if (value === null) {
    return (
      <button
        type="button"
        onClick={() => onChange(fallback)}
        className="rounded-full bg-ink/5 px-3 py-1.5 text-[11px] font-bold text-mute transition-all duration-300 hover:bg-ink/10 hover:text-ink active:scale-95"
      >
        {label}: same as {fallbackLabel} · {fallback}%
      </button>
    );
  }
  const step = (d: number) => onChange(Math.max(1, Math.min(100, value + d)));
  return (
    <span className={`inline-flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-[11px] font-bold animate-rise ${accent ? 'bg-indigo text-white' : 'bg-ink text-white'}`}>
      {label}
      <button type="button" aria-label={`${label} lower`} onClick={() => step(-1)} className="grid size-6 place-items-center rounded-full bg-white/15 transition-transform hover:scale-110 active:scale-90">
        −
      </button>
      <span className="w-9 text-center text-sm font-black tabular-nums">{value}%</span>
      <button type="button" aria-label={`${label} higher`} onClick={() => step(1)} className="grid size-6 place-items-center rounded-full bg-white/15 transition-transform hover:scale-110 active:scale-90">
        +
      </button>
      <button type="button" aria-label={`${label}: back to ${fallbackLabel}`} onClick={() => onChange(null)} className="grid size-6 place-items-center rounded-full text-white/60 transition-colors hover:text-white">
        ×
      </button>
    </span>
  );
}
