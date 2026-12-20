'use client';

/**
 * When to book tickets for a trip (ADR 0049; rules from ADR 0029): train booking opens 60 days
 * ahead at 8 AM, Tatkal the day before; buses about a month ahead. Shown in Leave analysis for
 * every trip. KYA KARU never books; it tells you when.
 */
import { BOOKING_RULES, WEEKDAY_NAMES, bookingPlan, weekdayOf, type IsoDate, type TravelMode } from '@kyakaru/core/calendar';
import { Segmented } from '@/components/ui';
import { updateData, type AppData } from '@/lib/store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (d: IsoDate) => `${WEEKDAY_NAMES[weekdayOf(d)]!.slice(0, 3)}, ${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const short = (d: IsoDate) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

export function TicketPlan({ go, back, data, today, en }: { go: IsoDate; back: IsoDate | null; data: AppData; today: IsoDate; en: boolean }) {
  const mode: TravelMode = data.travel?.mode ?? 'train';
  const rule = BOOKING_RULES[mode];
  const out = bookingPlan(go, rule, today);
  const ret = back ? bookingPlan(back, rule, today) : null;
  const setMode = (m: TravelMode) => updateData((d) => ({ ...d, travel: { ...(d.travel ?? {}), mode: m } }));
  return (
    <div className="space-y-3 rounded-[24px] bg-bone-2 p-4 shadow-[0_1px_0_var(--color-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">{en ? 'Tickets' : 'Ticket plan'}</p>
          <p className="text-sm font-semibold">{en ? 'When to book' : 'Kab book karna hai'}</p>
        </div>
        <div className="w-40">
          <Segmented size="sm" label="How you travel" value={mode} onChange={setMode} options={[{ value: 'train', label: '🚆 Train' }, { value: 'bus', label: '🚌 Bus' }]} />
        </div>
      </div>
      <div className="rounded-[18px] bg-white/70 p-3">
        <p className="text-sm">
          {en ? 'Going' : 'Jaana'} <b>{day(out.travel)}</b>
        </p>
        <BookingLine plan={out} en={en} mode={mode} />
      </div>
      {ret && (
        <div className="rounded-[18px] bg-white/70 p-3">
          <p className="text-sm">
            {en ? 'Coming back' : 'Wapas'} <b>{day(ret.travel)}</b>
          </p>
          <BookingLine plan={ret} en={en} mode={mode} />
        </div>
      )}
      <p className="text-[11px] text-mute">
        {mode === 'train'
          ? en
            ? `Train rule: booking opens ${rule.daysAhead} days ahead at 8 AM (checked ${short(rule.checked)}). Confirm on IRCTC.`
            : `Train ka rule: ${rule.daysAhead} din pehle subah 8 baje booking khulti hai (${short(rule.checked)} ko check kiya). IRCTC pe confirm kar le.`
          : en
            ? `Bus operators differ; about ${rule.daysAhead} days ahead is common.`
            : `Bus waale alag hote hain; aam taur pe ${rule.daysAhead} din pehle.`}
      </p>
    </div>
  );
}

function BookingLine({ plan, en, mode }: { plan: ReturnType<typeof bookingPlan>; en: boolean; mode: TravelMode }) {
  if (plan.status === 'gone') return <p className="mt-1 text-xs text-mute">{en ? 'That day has passed.' : 'Wo din nikal gaya.'}</p>;
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className={`grid size-14 shrink-0 place-items-center rounded-2xl ${plan.status === 'open' ? 'bg-skip text-white animate-pulse' : 'bg-ink text-white'}`}>
        {plan.status === 'open' ? (
          <span className="text-[11px] font-black uppercase">{en ? 'Open' : 'Khuli'}</span>
        ) : (
          <span className="text-center leading-none">
            <span key={plan.daysUntil} className="block text-xl font-black tabular-nums animate-pop">
              {plan.daysUntil}
            </span>
            <span className="text-[9px] font-bold uppercase">{en ? 'days' : 'din'}</span>
          </span>
        )}
      </div>
      <div className="text-sm">
        {plan.status === 'open' ? (
          <p>
            <b>{en ? 'Booking is open now.' : 'Booking abhi khuli hai.'}</b> {en ? 'Book soon, seats go fast.' : 'Jaldi kar, seats bhar jaati hain.'}
          </p>
        ) : (
          <p>
            {en ? 'Booking opens' : 'Booking khulegi'} <b>{day(plan.opensOn)}</b>
            {mode === 'train' && ', 8 AM'}
          </p>
        )}
        {plan.tatkalOn && (
          <p className="mt-0.5 text-xs text-mute">
            {en ? 'Missed it? Tatkal opens' : 'Chook gaya? Tatkal'} {day(plan.tatkalOn)} (10 AM AC, 11 AM non-AC)
          </p>
        )}
      </div>
    </div>
  );
}
