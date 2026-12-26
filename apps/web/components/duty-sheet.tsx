'use client';

/**
 * Attendance given (ADR 0061): a seminar, workshop, cultural program, sports, anything the HOD gives
 * attendance for. Pick the reason and the days; those classes count as attended, each on its own day.
 */
import { useMemo, useState } from 'react';
import { sessionKey } from '@kyakaru/core/attendance';
import { addDays, type IsoDate } from '@kyakaru/core/calendar';
import { Button, Field, Segmented, Sheet, inputClass } from '@/components/ui';
import { buntyPrefs } from '@/lib/bunty';
import { buntySay } from '@/lib/bunty-bus';
import { buildModel, localToday } from '@/lib/model';
import { newId, updateData, useAppData, type DutyDays } from '@/lib/store';
import { addDuty, removeDuty } from '@/lib/time-away';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const REASONS = [
  { name: 'Seminar', emoji: '🎤' },
  { name: 'Workshop', emoji: '🛠️' },
  { name: 'Cultural program', emoji: '🎭' },
  { name: 'Fest', emoji: '🎉' },
  { name: 'Sports', emoji: '🏆' },
  { name: 'Hackathon', emoji: '💻' },
  { name: 'NCC / NSS', emoji: '🪖' },
  { name: 'College visit', emoji: '🚌' },
] as const;

export const dutyEmoji = (name: string) => REASONS.find((r) => r.name === name)?.emoji ?? '🎓';

export interface DutyDraft {
  readonly id?: string;
  readonly from?: IsoDate;
}

export function DutySheet({ initial, onClose }: { initial: DutyDraft; onClose: () => void }) {
  const data = useAppData();
  const today = localToday();
  const en = buntyPrefs(data).lang === 'english';
  const saved = initial.id ? (data.duties ?? []).find((d) => d.id === initial.id) : undefined;
  const [name, setName] = useState(saved?.name ?? '');
  const [from, setFrom] = useState<string>(saved?.from ?? initial.from ?? today);
  const [to, setTo] = useState<string>(saved?.to ?? initial.from ?? today);
  const [credit, setCredit] = useState<DutyDays['credit']>(saved?.credit ?? 'attended');
  const ok = ISO.test(from) && ISO.test(to) && to >= from && Date.parse(to) - Date.parse(from) <= 180 * 86400000;

  const classes = useMemo(() => {
    if (!ok) return 0;
    const without = saved ? removeDuty(data, saved.id) : data;
    return buildModel(without, today).sessions.filter((s) => s.date >= from && s.date <= to && without.marks[sessionKey(s.date, s.slotId)] !== 'cancelled').length;
  }, [ok, data, saved, today, from, to]);

  const save = () => {
    const duty = { id: saved?.id ?? newId('duty'), name: name.trim() || (en ? 'Attendance given' : 'Attendance mili'), from, to, credit };
    updateData((d) => addDuty(d, duty, today));
    buntySay({
      tone: 'cheer',
      title: `${dutyEmoji(duty.name)} ${duty.name}`,
      text: en ? `${classes} class${classes === 1 ? '' : 'es'} ${credit === 'attended' ? 'count as attended, each on its day' : 'go in as leave'}.` : `${classes} class${classes === 1 ? '' : 'es'} ${credit === 'attended' ? 'attended ginegi, apne apne din pe' : 'leave mein jayengi'}.`,
    });
    onClose();
  };
  const remove = () => {
    if (saved) updateData((d) => removeDuty(d, saved.id));
    onClose();
  };
  const chip = 'rounded-full px-3 py-2 text-xs font-bold transition-all duration-300 active:scale-95';

  return (
    <Sheet
      open
      onClose={onClose}
      title={en ? 'Attendance given 🎓' : 'Attendance milegi 🎓'}
      footer={
        <>
          {saved && (
            <Button variant="danger" onClick={remove}>
              Delete
            </Button>
          )}
          <Button variant="accent" className="flex-1" disabled={!ok} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <p className="text-sm text-mute">
        {en ? 'Your HOD or college gives attendance for these days, whatever the reason. You won’t be in class, but the classes count.' : 'HOD ya college in dino ki attendance de raha hai, wajah koi bhi ho. Tu class mein nahi hoga, par attendance lagegi.'}
      </p>
      <div className="space-y-2">
        <p className="text-[10px] font-bold tracking-[.25em] text-mute uppercase">{en ? 'What is it for?' : 'Kis liye?'}</p>
        <div className="flex flex-wrap gap-1.5">
          {REASONS.map((r) => {
            const on = name === r.name;
            return (
              <button key={r.name} type="button" aria-pressed={on} onClick={() => setName(on ? '' : r.name)} className={`group ${chip} ${on ? 'bg-ink text-white shadow-[0_8px_18px_rgb(11_11_11/0.2)]' : 'bg-white text-ink/70 hover:text-ink'}`}>
                <span className="inline-block transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-125">{r.emoji}</span> {r.name}
              </button>
            );
          })}
        </div>
        <input
          className={inputClass}
          aria-label={en ? 'Any other reason' : 'Koi aur wajah'}
          placeholder={en ? 'Or type any reason' : 'Ya kuch bhi likh'}
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={en ? 'From' : 'Kab se'}>
          {(id) => (
            <input
              id={id}
              type="date"
              className={inputClass}
              value={from}
              onChange={(e) => {
                // Keep the length when the start moves.
                const next = e.target.value;
                if (ISO.test(next) && ok) setTo(addDays(next, Math.round((Date.parse(to) - Date.parse(from)) / 86400000)));
                setFrom(next);
              }}
            />
          )}
        </Field>
        <Field label={en ? 'To' : 'Kab tak'} error={ISO.test(from) && ISO.test(to) && !ok ? (to < from ? (en ? 'After the start' : 'Shuru ke baad ka din') : en ? 'Too long' : 'Bahut lamba hai') : null}>
          {(id) => <input id={id} type="date" className={inputClass} value={to} onChange={(e) => setTo(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3, 5, 7, 15].map((n) => {
          const on = ok && to === addDays(from, n - 1);
          return (
            <button key={n} type="button" aria-pressed={on} onClick={() => ISO.test(from) && setTo(addDays(from, n - 1))} className={`${chip} ${on ? 'bg-indigo text-white' : 'bg-white text-mute hover:text-ink'}`}>
              {n} {en ? (n === 1 ? 'day' : 'days') : 'din'}
            </button>
          );
        })}
      </div>
      <Segmented<DutyDays['credit']>
        label={en ? 'How it counts' : 'Kaise ginega'}
        size="sm"
        value={credit}
        onChange={setCredit}
        options={[
          { value: 'attended', label: en ? '✓ Attendance given' : '✓ Attendance milegi' },
          { value: 'excused', label: en ? '✚ Just leave' : '✚ Sirf leave' },
        ]}
      />
      {ok && (
        <p key={`${classes}${credit}`} className={`rounded-2xl px-4 py-3 text-sm animate-rise ${credit === 'attended' ? 'bg-skip/12' : 'bg-white'}`}>
          <b>{classes} class{classes === 1 ? '' : 'es'}</b>{' '}
          {credit === 'attended'
            ? en ? 'will count as attended, each on its day. Not given for one of them? Change it on Today.' : 'attended ginegi, apne apne din pe. Kisi ek ki nahi mili? Today pe badal dena.'
            : en ? 'go in as leave, counted by your college’s rule in Dates & target.' : 'leave mein jayengi, Dates & target wale college rule se.'}
        </p>
      )}
    </Sheet>
  );
}
