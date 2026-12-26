'use client';

/**
 * The questions after login (ADR 0054). Sheru asks what to call the student, then every guide in
 * the registry steps in, in their own colour, and asks what it will need: Bunty the trip home,
 * Gilli money and the gym, Gajju exams like GATE, Cheeku internships and skills, Mausi food,
 * Kachhu how to check in. Guides that ship later already know the student on day one.
 *
 * Everything is optional and saved as you go. Questions come from the registry (`Feature.intro`),
 * so a new feature brings its own step without touching this file.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  SHERU,
  SHERU_INTRO,
  introVisible,
  isAnswered,
  visibleFeatures,
  type Guide,
  type IntroAnswer,
  type IntroAnswers,
  type IntroQuestion,
} from '@kyakaru/core';
import { useAccount } from '@/lib/account';
import { DOWNLOAD } from '@/lib/edition';
import { GUIDE_COLORS, GUIDE_MEDIA } from '@/lib/mascots';
import { DEFAULT_BUNTY, updateData, useAppData, useHydrated, type AppData } from '@/lib/store';

interface Step {
  readonly guide: Guide;
  readonly color: string;
  readonly questions: readonly IntroQuestion[];
  /** The feature's phase, when it isn't out yet. */
  readonly comingIn?: number;
  readonly pitch?: string;
  readonly hello?: string;
}

function steps(): Step[] {
  return [
    { guide: SHERU, color: GUIDE_COLORS.sheru ?? '#c08a2e', questions: SHERU_INTRO },
    ...visibleFeatures()
      .filter((f) => (f.intro?.length ?? 0) > 0)
      .map((f) => ({
        guide: f.guide,
        color: GUIDE_COLORS[f.guide.id] ?? '#5b3df5',
        questions: f.intro!,
        comingIn: f.status === 'live' || f.status === 'beta' ? undefined : f.phase,
        pitch: f.pitch,
        hello: f.introHello,
      })),
  ];
}

/** Answers that live elsewhere in the plan too: one place each (ADR 0049), the intro only fills them. */
function save(d: AppData, guideId: string, a: IntroAnswers, finish?: boolean): AppData {
  const p = d.profile ?? {};
  let next: AppData = {
    ...d,
    profile: {
      ...p,
      ...(guideId === 'sheru' ? { name: typeof a.name === 'string' && a.name.trim() ? a.name.trim() : p.name } : {}),
      answers: { ...(p.answers ?? {}), [guideId]: a },
      ...(finish ? { introDone: new Date().toISOString() } : {}),
    },
  };
  if (guideId === 'sheru' && (a.lang === 'english' || a.lang === 'hinglish')) next = { ...next, bunty: { ...(next.bunty ?? DEFAULT_BUNTY), lang: a.lang } };
  if (guideId === 'bunty' && (a.travel === 'train' || a.travel === 'bus')) next = { ...next, travel: { ...(next.travel ?? {}), mode: a.travel } };
  return next;
}

export function IntroFlow() {
  const router = useRouter();
  const hydrated = useHydrated();
  const data = useAppData();
  const account = useAccount();
  const all = useMemo(steps, []);
  const [at, setAt] = useState(0);
  const [answers, setAnswers] = useState<Record<string, IntroAnswers>>({});
  const [edit, setEdit] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  // Coming in from the login light: a warm fade, only on arrival.
  const [arriving, setArriving] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setArriving(false), 1000);
    return () => window.clearTimeout(id);
  }, []);

  // Start from what's saved (editing from Me, or coming back half-way).
  useEffect(() => {
    if (!hydrated) return;
    const saved = { ...(data.profile?.answers ?? {}) };
    if (data.profile?.name && !saved.sheru?.name) saved.sheru = { ...(saved.sheru ?? {}), name: data.profile.name };
    if (!saved.sheru?.lang) saved.sheru = { ...(saved.sheru ?? {}), lang: data.bunty?.lang ?? 'hinglish' };
    if (!saved.bunty?.travel && data.travel?.mode) saved.bunty = { ...(saved.bunty ?? {}), travel: data.travel.mode };
    setAnswers(saved);
    setEdit(new URLSearchParams(window.location.search).has('edit'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const done = at >= all.length;
  const step = all[Math.min(at, all.length - 1)]!;
  const mine = answers[step.guide.id] ?? {};
  const en = (answers.sheru?.lang ?? data.bunty?.lang ?? 'hinglish') === 'english';
  const name = (typeof answers.sheru?.name === 'string' && answers.sheru.name.trim()) || data.profile?.name || '';

  const set = (q: string, v: IntroAnswer) => setAnswers((s) => ({ ...s, [step.guide.id]: { ...(s[step.guide.id] ?? {}), [q]: v } }));

  const go = (to: number) => {
    // Keep only answers to questions that are showing (a follow-up hides if its reason went).
    const shown: Record<string, IntroAnswer> = {};
    for (const q of step.questions) if (introVisible(q, mine) && isAnswered(mine[q.id])) shown[q.id] = mine[q.id]!;
    updateData((d) => save(d, step.guide.id, shown, to >= all.length));
    setDir(to > at ? 1 : -1);
    setAt(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!hydrated) return <main className="min-h-dvh bg-bone" />;
  if (done) return <Finish name={name} en={en} edit={edit} answered={all.filter((s) => Object.keys(answers[s.guide.id] ?? {}).length > 0)} setUp={!!data.semester} onBack={() => setAt(all.length - 1)} />;

  const media = GUIDE_MEDIA[step.guide.id];
  const line = bubble(step, name, en, at);

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-bone" style={{ '--guide': step.color } as React.CSSProperties}>
      <div aria-hidden className="pointer-events-none fixed inset-0 transition-[background] duration-700" style={{ background: `radial-gradient(80% 60% at 85% 10%, color-mix(in oklab, ${step.color} 22%, transparent), transparent 70%)` }} />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-10 lg:px-10">
        {/* Top: the squad as progress */}
        <header className="flex items-center justify-center gap-3 sm:justify-between">
          <Link href="/home" className="hidden text-lg font-black tracking-tight whitespace-nowrap sm:block [font-stretch:125%]">
            KYA KARU<span className="text-indigo">?</span>
          </Link>
          <ol className="flex items-center gap-1.5" aria-label="Guides">
            {all.map((s, i) => (
              <li key={s.guide.id}>
                <button
                  type="button"
                  onClick={() => go(i)}
                  aria-label={s.guide.name}
                  aria-current={i === at ? 'step' : undefined}
                  className={`grid place-items-center rounded-full transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)] ${i === at ? 'size-10 text-xl shadow-lg' : 'size-7 text-sm opacity-70 hover:opacity-100'}`}
                  style={{ background: i <= at ? `color-mix(in oklab, ${s.color} ${i === at ? 30 : 16}%, white)` : 'rgb(255 255 255 / 0.5)', boxShadow: i === at ? `0 0 0 2px ${s.color}` : undefined }}
                >
                  {i < at && Object.keys(answers[s.guide.id] ?? {}).length ? '✓' : s.guide.emoji}
                </button>
              </li>
            ))}
          </ol>
        </header>

        <div key={at} className="mt-6 grid flex-1 content-start items-start gap-6 lg:mt-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10" style={{ animation: `stepIn .55s var(--ease-out-expo) both`, ['--dx' as string]: `${dir * 40}px` }}>
          {/* The guide */}
          <section className="flex items-end gap-4 lg:flex-col lg:items-start">
            <GuideFace step={step} media={media} />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold tracking-[.3em] uppercase" style={{ color: `color-mix(in oklab, ${step.color} 75%, #0b0b0b)` }}>
                {step.guide.emoji} {step.guide.name}
                {step.comingIn ? <span className="ml-2 rounded-full bg-ink/80 px-2 py-0.5 text-[9px] tracking-[.2em] text-white">Phase {step.comingIn}</span> : null}
              </p>
              <Typed text={line} className="mt-2 block rounded-3xl rounded-tl-sm bg-white/80 px-4 py-3 text-[15px] leading-snug font-bold shadow-[0_10px_30px_rgb(11_11_11/0.08)] backdrop-blur lg:text-lg" />
            </div>
          </section>

          {/* The questions */}
          <section className="rounded-[28px] bg-white/70 p-5 shadow-[0_20px_60px_rgb(11_11_11/0.08)] backdrop-blur-xl md:p-7">
            <div className="space-y-6">
              {step.questions.map((q, qi) =>
                introVisible(q, mine) ? (
                  <QuestionField key={q.id} q={q} en={en} value={mine[q.id]} color={step.color} onChange={(v) => set(q.id, v)} delay={qi * 80} autoFocus={qi === 0 && q.kind === 'text'} />
                ) : null,
              )}
            </div>
            <p className="mt-5 text-[11px] text-mute">{en
                ? `All optional. ${DOWNLOAD ? 'Saved only on this laptop.' : 'Saved to your account on this device.'}`
                : `Sab optional hai. ${DOWNLOAD ? 'Sirf isi laptop pe' : 'Tere account mein, isi device pe'} save hota hai.`}</p>
            <div className="mt-5 flex items-center gap-2">
              {at > 0 && (
                <button type="button" onClick={() => go(at - 1)} aria-label="Back" className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-lg font-black shadow transition-transform hover:-translate-x-0.5">
                  ←
                </button>
              )}
              <button
                type="button"
                onClick={() => go(at + 1)}
                className="h-12 flex-1 rounded-full text-sm font-black tracking-[.18em] text-white uppercase transition-transform duration-300 hover:-translate-y-0.5 active:scale-[.98] [font-stretch:115%]"
                style={{ background: `color-mix(in oklab, ${step.color} 88%, #0b0b0b)`, boxShadow: `0 12px 30px color-mix(in oklab, ${step.color} 40%, transparent)` }}
              >
                {at === all.length - 1 ? (en ? 'Done ✓' : 'Ho gaya ✓') : en ? `Next: ${all[at + 1]!.guide.name} →` : `Aage: ${all[at + 1]!.guide.name} →`}
              </button>
              <button type="button" onClick={() => go(at + 1)} className="h-12 shrink-0 rounded-full px-4 text-xs font-bold tracking-[.15em] text-mute uppercase transition hover:bg-white hover:text-ink">
                Skip
              </button>
            </div>
          </section>
        </div>
        {account && <p className="mt-6 text-center text-[11px] text-mute">{account.email}</p>}
      </div>
      {/* coming in from the login light */}
      {arriving && <div aria-hidden className="pointer-events-none fixed inset-0 bg-bone" style={{ animation: 'fadeIn .9s ease-out reverse both' }} />}
    </main>
  );
}

function bubble(step: Step, name: string, en: boolean, at: number): string {
  if (at === 0) return en ? "I'm Sheru 🦁, I lead the squad. Let's get to know each other!" : 'Main Sheru 🦁, squad ka leader. Chal, thodi jaan-pehchaan kar lein!';
  const hi = name ? (en ? `Hey ${name}! ` : `Arre ${name}! `) : en ? 'Hey! ' : 'Arre! ';
  const what = en ? (step.pitch ? `I ${step.pitch}.` : '') : (step.hello ?? '');
  // Gender-neutral on purpose: Mausi and the rest share these lines.
  const later = step.comingIn ? (en ? ` I go live in Phase ${step.comingIn}, but I'll remember this.` : ` Phase ${step.comingIn} se live, par yeh sab abhi se yaad rahega.`) : '';
  return `${hi}${en ? `${step.guide.name} here.` : `Main ${step.guide.name} hoon.`} ${what}${later}`;
}

function GuideFace({ step, media }: { step: Step; media?: { image: string; loop?: string; poster?: string } }) {
  const ring = { boxShadow: `0 0 0 3px white, 0 0 0 6px ${step.color}, 0 18px 40px color-mix(in oklab, ${step.color} 35%, transparent)` };
  return (
    <div key={step.guide.id} className="shrink-0" style={{ animation: 'guideIn .7s var(--ease-out-expo) both' }}>
      {media?.loop ? (
        <video
          src={media.loop}
          poster={media.poster}
          muted
          loop
          autoPlay
          playsInline
          aria-hidden
          className="size-24 rounded-full object-cover object-top lg:h-[380px] lg:w-[280px] lg:rounded-[32px]"
          style={ring}
        />
      ) : (
        <div className="grid size-24 place-items-center rounded-full text-5xl lg:size-56 lg:rounded-[40px] lg:text-[120px]" style={{ ...ring, background: `color-mix(in oklab, ${step.color} 20%, white)` }}>
          <span className="inline-block animate-bob">{step.guide.emoji}</span>
        </div>
      )}
    </div>
  );
}

function Typed({ text, className }: { text: string; className?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setN(text.length);
      return;
    }
    setN(0);
    const chars = Array.from(text);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setN(chars.slice(0, i).join('').length);
      if (i >= chars.length) window.clearInterval(id);
    }, 18);
    return () => window.clearInterval(id);
  }, [text]);
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden>
        {text.slice(0, n)}
        {n < text.length && <span className="ml-0.5 inline-block h-[1em] w-0.5 translate-y-[2px] bg-current" style={{ animation: 'caret .8s steps(1) infinite' }} />}
      </span>
    </span>
  );
}

function QuestionField({ q, en, value, color, onChange, delay, autoFocus }: { q: IntroQuestion; en: boolean; value?: IntroAnswer; color: string; onChange: (v: IntroAnswer) => void; delay: number; autoFocus: boolean }) {
  const label = en ? q.askEn : q.ask;
  const chipOn = { background: `color-mix(in oklab, ${color} 88%, #0b0b0b)`, color: 'white', boxShadow: `0 8px 20px color-mix(in oklab, ${color} 35%, transparent)` };
  return (
    <fieldset style={{ animation: `rise .6s var(--ease-out-expo) ${delay}ms both` }}>
      <legend className="text-base leading-snug font-black [font-stretch:110%]">{label}</legend>
      {q.kind === 'text' ? (
        <input
          type="text"
          value={typeof value === 'string' ? value : ''}
          maxLength={q.maxLength}
          placeholder={q.placeholder}
          autoFocus={autoFocus}
          onChange={(e) => onChange(e.target.value)}
          className="mt-2.5 h-12 w-full rounded-2xl border border-line bg-white px-4 text-[15px] font-semibold outline-none transition placeholder:font-normal placeholder:text-ink/35 focus:border-transparent"
          style={{ boxShadow: undefined }}
          onFocus={(e) => (e.currentTarget.style.boxShadow = `0 0 0 3px ${color}`)}
          onBlur={(e) => (e.currentTarget.style.boxShadow = '')}
        />
      ) : (
        <div className="mt-2.5 flex flex-wrap gap-2" role={q.kind === 'one' ? 'radiogroup' : 'group'} aria-label={label}>
          {q.options.map((o) => {
            const on = q.kind === 'one' ? value === o.value : Array.isArray(value) && value.includes(o.value);
            const pick = () => {
              if (q.kind === 'one') onChange(on ? '' : o.value);
              else {
                const cur = Array.isArray(value) ? value : [];
                onChange(on ? cur.filter((v) => v !== o.value) : [...cur, o.value]);
              }
            };
            return (
              <button
                key={o.value}
                type="button"
                role={q.kind === 'one' ? 'radio' : 'checkbox'}
                aria-checked={on}
                onClick={pick}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition-all duration-300 ease-[cubic-bezier(.2,.8,.2,1)] active:scale-95 ${on ? 'scale-[1.03]' : 'bg-white text-ink shadow-[0_0_0_1px_var(--color-line)] hover:-translate-y-0.5 hover:shadow-[0_6px_16px_rgb(11_11_11/0.08)]'}`}
                style={on ? chipOn : undefined}
              >
                {o.emoji && <span className={on ? 'animate-pop' : ''}>{o.emoji}</span>}
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

function Finish({ name, en, edit, answered, setUp, onBack }: { name: string; en: boolean; edit: boolean; answered: Step[]; setUp: boolean; onBack: () => void }) {
  const router = useRouter();
  const next = edit ? '/me' : setUp ? '/home' : '/attendance/setup';
  const cta = edit ? (en ? 'Back to Me →' : 'Me pe wapas →') : setUp ? (en ? 'Open the app →' : 'App khol →') : en ? 'Set up attendance with Bunty →' : 'Bunty ke saath attendance setup →';
  const media = GUIDE_MEDIA.sheru;
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-bone px-5 py-10">
      <Confetti />
      <div className="relative w-full max-w-md text-center" style={{ animation: 'rise .8s var(--ease-out-expo) both' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {media && <img src={media.image} alt="Sheru" className="mx-auto size-36 rounded-full object-cover object-top shadow-[0_0_0_4px_white,0_0_0_8px_#c08a2e,0_20px_50px_rgb(192_138_46/0.35)]" style={{ animation: 'guideIn .8s var(--ease-out-expo) both' }} />}
        <h1 className="mt-6 text-[clamp(40px,11vw,64px)] leading-[.9] font-black tracking-[-.03em] uppercase [font-stretch:125%]">
          {en ? 'Done' : 'Ho gaya'}
          {name ? `, ${name}` : ''}!<span className="text-indigo"> 🎉</span>
        </h1>
        <p className="mt-4 text-[15px] text-mute">{en ? 'The squad knows you now. Change your answers any time from Me.' : 'Squad ab tujhe jaanti hai. Answers kabhi bhi Me se badal sakta hai.'}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {answered.map((s, i) => (
            <span key={s.guide.id} className="rounded-full px-3 py-1.5 text-xs font-bold" style={{ background: `color-mix(in oklab, ${s.color} 18%, white)`, animation: `pop .45s var(--ease-out-expo) ${300 + i * 90}ms both` }}>
              {s.guide.emoji} {s.guide.name} ✓
            </span>
          ))}
        </div>
        <button type="button" onClick={() => router.replace(next)} className="mt-8 h-14 w-full rounded-full bg-indigo text-sm font-black tracking-[.16em] text-white uppercase shadow-[0_14px_34px_rgb(91_61_245/0.4)] transition-transform hover:-translate-y-0.5 active:scale-[.98] [font-stretch:115%]">
          {cta}
        </button>
        <button type="button" onClick={onBack} className="mt-3 text-xs font-bold tracking-[.15em] text-mute uppercase hover:text-ink">
          ← {en ? 'Change something' : 'Kuch badalna hai'}
        </button>
      </div>
    </main>
  );
}

export function Confetti() {
  const bits = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        x: `${Math.round(Math.cos((i / 28) * Math.PI * 2) * (180 + (i % 5) * 40))}px`,
        y: `${Math.round(Math.sin((i / 28) * Math.PI * 2) * (160 + (i % 4) * 40) + 120)}px`,
        r: `${(i % 2 ? 1 : -1) * (180 + i * 20)}deg`,
        c: Object.values(GUIDE_COLORS)[i % Object.values(GUIDE_COLORS).length],
        d: `${(i % 7) * 40}ms`,
      })),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute top-[30%] left-1/2 motion-reduce:hidden">
      {bits.map((b, i) => (
        <span key={i} className="absolute block h-3 w-1.5 rounded-sm" style={{ background: b.c, ['--x' as string]: b.x, ['--y' as string]: b.y, ['--r' as string]: b.r, animation: `confetti 1.6s cubic-bezier(.2,.8,.3,1) ${b.d} both` }} />
      ))}
    </div>
  );
}
